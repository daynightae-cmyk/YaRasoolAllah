# Content Database P02d — the substring search layer stops scanning the tables

Date: 2026-12-15
Branch: `perf/content-mirror-substring-index-20261215` (from `origin/main` `35c67d66`)
Follows: `CONTENT_DATABASE_P02C_2026-12-15.md`

## What was actually wrong

Every search surface in the mirror has a fallback that runs when the token layer
finds nothing: `ILIKE '%' || query || '%'` over the folded, diacritic-free copy.
That fallback is not a corner case — it is what a mistyped or partial query lands
on, and it had **no index of any kind**, so PostgreSQL read every row.

Measured on production (`vlecleuquyblgyjzspqj`) with `EXPLAIN ANALYZE`, before this
migration:

| Query (the shape the route actually issues) | Plan | Time |
|---|---|---|
| hadith fallback that matches nothing, joined to its books, `ORDER BY collection_id, hadith_number LIMIT 10` | `Limit → Incremental Sort → Nested Loop → Index Only Scan + filter` | **6412.5 ms** |
| hadith substring count over 34,153 rows (`%فقال%`) | `Seq Scan`, 24,069 rows removed by filter | **7660.5 ms** (12935.6 ms on a colder run) |
| library substring count over 9,129 works (`%كتاب%`) | `Seq Scan` | **1291.9 ms** |
| quran fallback page (`%فقا%`) | `Seq Scan`, 6,184 rows removed by filter | **23.9 ms** |
| quran substring count (`%السم%`) | `Seq Scan` | **188.5 – 446.2 ms** |

The same queries measured against the same production tables with trigram indexes
created **inside a transaction that was rolled back** (so nothing was changed):

| Query | Plan | Time |
|---|---|---|
| the worst case above | `Limit → Sort → Nested Loop → Bitmap Heap Scan → Bitmap Index Scan` | **4.3 ms** |
| quran substring count | `Bitmap Heap Scan → Bitmap Index Scan` | **0.98 ms** |
| quran fallback page | same, exact=46 heap blocks | **0.41 ms** |
| library substring count | `Bitmap Heap Scan → Bitmap Index Scan` | **2.35 ms** |

1480× on the query users actually hit when they mistype.

The route's own latency confirmed it from outside the database:
`GET /api/content/mirror/hadith/search?q=لم يوجد قط مثل هذا` answered in
**2.1 s**, and a token-layer hit for `فقال` (9,472 matching records) took
1.2–3.7 s, of which the `count(*)` half is 15 ms and the `ORDER BY ts_rank` half
is ~890 ms.

## What changed

`migrations/0016_trigram_substring_indexes.sql` — three gin trigram indexes:

```
hadith_corpus_records_text_plain_trgm_idx   18 MB   (table total 207 MB)
library_works_search_plain_trgm_idx        3040 kB  (table total 30 MB)
quran_ayahs_text_plain_trgm_idx            1488 kB  (table total 9856 kB)
```

Sizes were measured in the rolled-back probe, not estimated.

`pg_trgm` is available on this instance (`pg_available_extensions`) but was **not
installed**, and the connection is not superuser (`current_user = postgres`,
`rolsuper = false`) yet `CREATE EXTENSION` succeeded — Supabase allows it. Because
migrations also replay through `server/schema-bootstrap.ts` during a serverless
deploy, where the extension set is not guaranteed to be identical, the DDL is
guarded in two stages: skip with a `RAISE NOTICE` if `pg_trgm` is unavailable, and
skip again if the install did not land. A deploy never fails over an optional
index.

Nothing here changes what any query **returns**. `ILIKE '%' || $1 || '%'` is the
same predicate the index supports (`text ~~* pattern`); only the plan changes. No
text was rewritten, no row was touched, and the served `text_ar` is untouched.

`scripts/verify-content-mirror.ts` now asserts the plan, not just the results: it
checks the three indexes exist, runs the no-match fallback and both substring
counts through `EXPLAIN (ANALYZE, FORMAT JSON)`, and **fails** if a probe uses a
`Seq Scan` or does not use its trigram index. An index that silently disappears is
therefore caught by `npm run db:mirror:verify` rather than felt by users.

`scripts/schema-bootstrap-contract.test.ts` gained a test that pins the 0016 DDL:
each index name present, each actually declared `gin_trgm_ops`, and the guarded
`DO $$` + `pg_available_extensions` + `RAISE NOTICE` shape preserved.

## One honest trade

For a substring query that matches early and wants rows in
`collection_id, hadith_number` order, PostgreSQL already had a reasonable plan
(walk the ordering index, filter as it goes). With a trigram index available it
sometimes prefers index + sort instead, and on the hadith page query that measured
**1.808 ms before / 3.580 ms after**. That case is bounded by `LIMIT`; the cases
this migration fixes are not, and a query that matches nothing is exactly what a
mistyped search produces. This is recorded because it is a real, if small,
regression in one shape, not smoothed over.

## Applied to production, and what the verifier then measured

`npm run db:migrate` → `applied 0016_trigram_substring_indexes.sql (2 statements)`,
`All migrations applied`, 0 pending.

`npm run db:mirror:verify` → exit 0, and the new plan assertions printed:

```
[trigram indexes] {"found":["hadith_corpus_records_text_plain_trgm_idx",
  "library_works_search_plain_trgm_idx","quran_ayahs_text_plain_trgm_idx"],
  "expected":[ …same three… ]}
[plan hadith no-match fallback] trigram=true seqScan=false execMs=65.3
[plan quran substring count]    trigram=true  seqScan=false execMs=14.3
[plan library substring count]  trigram=true  seqScan=false execMs=15.6
[mirror-verify] OK
```

Counts are unchanged by the migration (34,153 records / 336 books / 9,129 works /
9,106 editions / 6,236 searchable verses / 19,169 graded), which is the point: an
index changed how the database reaches the rows, not the rows.

The first run after a fresh index is not the warm number — 65.3 ms against the
4.3 ms measured in the probe, because the index had just been built and the cache
was cold. Even cold it is 6,412 ms → 65 ms on the exact query the route issues.

## Route-level latency measured on production (warm, 6 samples each)

Taken against `https://www.yarasoolallah.it.com` after the migration. A round trip
to this deployed function has a floor - `GET /api/content/mirror/status`, which
does almost no search work, measures 375 ms min / 594 ms median - so end-to-end
numbers cannot be compared directly against raw `EXPLAIN` times. That floor is why
these figures are reported separately from the plan measurements above.

| Route probe | min | median | max |
|---|---|---|---|
| `mirror/status` (floor, no search) | 375 | 594 | 835 |
| hadith search, no match -> substring layer | 677 | **699** | 1841 |
| library search, no match -> substring layer | 889 | 1001 | 1041 |
| quran search, no match -> substring layer | 1040 | 1123 | 1565 |
| quran search, basmala token hit (115 matches) | 696 | 1068 | 1452 |
| hadith search, "faqala" token hit (9,472 matches) | 977 | 1277 | 8507 |

The hadith no-match probe now sits about 105 ms above the floor (699 vs 594),
where that same query's plan cost 6,412 ms before this migration. A single earlier
observation of the same route before 0016 answered in 2,109 ms - recorded as one
sample, not a statistic.

One real thing this migration does **not** fix, and one it left to a follow-up that
is now addressed, visible in the same table:

1. **`ORDER BY ts_rank` over a large match set.** "faqala" matches 9,472 records;
   the page query sorts all of them (`Sort Method: top-N heapsort`, ~890 ms in the
   plan) because relevance ranking cannot use an index. That is most of the
   difference between 699 ms and 1,277 ms, and the 8,507 ms maximum is a cold
   instance.
2. **Round trips (followed up, contract unchanged).** `searchMirroredQuran` used to
   issue four statements per search (page + total for the token layer, then page +
   total for the substring layer) while `searchMirroredHadith` issues two. That is
   why the 6,236-row Quran probe measured *slower* end-to-end than the 34,153-row
   hadith probe even though its plan was faster. The count no longer needs a
   contract change: it now rides along as a window aggregate inside the page query,
   so a search costs one statement on the token layer and two only when the
   substring fallback is needed. The page and its total also come from one
   snapshot. Verified against the production database with
   `npm run db:mirror:verify` (totals unchanged: 115 / 25 / 4 / 0) and pinned by
   `scripts/quran-search-roundtrip.test.ts`.

   Measured after deployment to `www.yarasoolallah.it.com` on `1cb07110`
   (6 samples per query, each batch run after two warm-up calls, same probes as
   the baseline above):

   | probe | before (`2c521ec5`) | after (`1cb07110`) | delta |
   | --- | --- | --- | --- |
   | basmala page (`full_text_simple`, total 115, top `58:1`) | 781 ms median | **627 ms** median | -154 ms |
   | no-match (`substring`, total 0) | 1147 ms median | **677 ms** median | -470 ms |

   Totals, method labels and the top result were unchanged. This is a
   network-level observation of six samples, not a benchmark: the deployed
   function floor measured 555 ms on the second warm-up call, and the first call
   after deploy was a cold start (14.7 s), so only warm calls are counted above.

## Not claimed

No claim about the ranking quality of the token layer, and no claim that
`ORDER BY ts_rank` over a 9,472-row match set is fast - that is a separate,
measured cost (~890 ms) that this migration does not address.

## Index usage after deploy

`pg_stat_user_indexes` on production:

```
hadith_corpus_records_text_plain_trgm_idx   idx_scan 14   18 MB
library_works_search_plain_trgm_idx         idx_scan  8   3040 kB
quran_ayahs_text_plain_trgm_idx             idx_scan 17   1488 kB
```

The counters are non-zero, so the indexes are being chosen by the live planner,
not merely present.

## A data fact this migration made easier to see

This mismatch is already recorded in `CONTENT_DATABASE_P02_2026-12-14.md` ("Known
data-quality findings recorded, not hidden", finding 1). It is repeated here only
with the graded split added, because reconciling the counts was part of this pass
and the graded column changes how the gap reads.

| collection | `hadith_collections.total_hadith_count` | mirrored rows | of which graded |
|---|---|---|---|
| bukhari | 7563 | 7580 | 0 |
| muslim | 3033 | 7360 | 0 |
| abu-dawud | 5274 | 5272 | 5272 |
| tirmidhi | 3956 | 3924 | 3889 |
| nasai | 5758 | 5679 | 5672 |
| ibn-majah | 4341 | 4338 | 4336 |
| **total** | | **34153** | **19169** (14,984 carry `grades = '[]'`) |

`total_hadith_count` is metadata inherited from `client/src/data/hadithData.ts`
(the recorded `source` column value), and for bukhari and muslim it disagrees with
the mirrored corpus - muslim by 4,327 rows. Nothing here was corrected:
`hadith_records` still holds only the 4 development samples, and which number is
authoritative for display is an editorial decision (OD-6). It is listed because a
performance pass that reads every table should report the mismatch rather than
leave it buried.
