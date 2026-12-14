# Content Database P02c — the stored Quran becomes searchable on the server

Date: 2026-12-15
Branch: `feat/content-mirror-quran-search-20261215` (from `origin/main` `2117dfae`)
Follows: `CONTENT_DATABASE_P02_2026-12-14.md`, `CONTENT_DATABASE_P02B_2026-12-15.md`

## The gap

`quran_ayahs` already holds all 6,236 Tanzil verses in production (verified live:
6,235 rows carry harakat, `text_ar` contains no Latin characters). Nothing over
them was searchable server-side: the platform's only Quran search runs in the
browser over text it already loaded (`client/src/services/quranService.ts`,
`client/src/visual-golden/services/quran-search.ts`), so:

- there was no governed server-side Quran search to test against the store,
- the Quran was the one corpus in the database with no `tsvector` surface, while
  the hadith corpus and the library catalog both had one.

## What changed

`migrations/0015_quran_search_surface.sql`:

- `quran_ayahs.text_plain text NOT NULL DEFAULT ''` — the folded, diacritic-free copy
- `search_tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple', text_plain)) STORED`
- gin index `quran_ayahs_search_tokens_idx`

`0013` stays deliberately unused: it is reserved for the CR-14 RLS decision the
owner has not made.

**`text_ar` is never modified.** The product serves the Uthmani text verbatim and
Tanzil's terms forbid modification; live verification confirms the split:

```
rows where text_ar = text_plain : 1     (out of 6,236)
rows whose text_plain contains harakat : 0
```

That single identical row is `112:1`, which Tanzil prints without harakat.

The folded copy is written by the **same** `normalizeArabicSearchText()` that
produced the hadith corpus copy — deliberately not by a SQL `translate()`,
because two foldings written two ways would diverge, and the two indexes must
fold identically.

`scripts/load-content-mirror.ts` / `server/content-mirror/mirror-load.ts` gained
`mirrorQuranSearchSurface()`, which:

1. re-reads the staged Tanzil artifact and **refuses** to index it unless its
   SHA-256 equals the recorded `2f531f9b…fdad6ac`,
2. applies the same gates `scripts/ingest-tanzil-quran.ts` applies (114 surahs,
   sequential ayahs, no duplicate key, 6,236 verses),
3. updates only `text_plain`, in 200-row `UPDATE ... FROM (VALUES ...)` batches,
4. reconciles inside the same transaction: row count must equal the artifact,
   no stored ayah may fall outside surah 1..114, none may keep an empty folded
   copy, and **no stored `text_ar` may differ from its artifact line** — a drift
   is reported and rolls the load back rather than silently replacing the served
   Quran.

New read path: `searchMirroredQuran()` and
`GET /api/content/mirror/quran/search`. Results carry `text_ar`, never
`text_plain`, plus the surah name and a `totalMatches` count. It reports its
surface (`full_text_simple` / `substring`) and refuses to pretend in memory mode:
if `quranAyahsSearchable` is 0 the route answers 503 with a stated reason.

## Verified against production (project `vlecleuquyblgyjzspqj`)

| Query | Result |
|---|---|
| `بسم الله` | `full_text_simple`, **total 115** — 113 at surah openings plus `27:30` and `48:14`, which are the two verses that quote the basmala inside the text. Top hits `58:1, 33:1, 16:1` |
| `الحمد` | `full_text_simple`, total 25 (`34:1`, `1:2`, `6:1`) |
| `رحم` | `full_text_simple`, total 4 |
| `المصراب` (no match) | `substring`, total 0 — reported as no hits, not as a match |

Live catalog queries after the load: `quran_ayahs` columns `text_plain`
(`is_generated = NEVER`) and `search_tokens` (`is_generated = ALWAYS`),
6,236 rows, 0 with an empty folded copy.

Mirror load: `WRITTEN … "quranAyahsSearchable":6236 …` and the same
`VERIFIED_IN_DATABASE` reconciliation as before (34,153 records / 336 books /
9,129 works / 9,106 editions / 19,169 graded, `empty_books=0`).

## Checks actually run

- `tsc --noEmit` → exit 0 (run through `node_modules/.bin/tsc` with a bounded
  `--max-old-space-size`; the host has ~1.4 GB free RAM at the time of writing,
  which is why the plain `npx tsc` invocation died in GC rather than reporting an error)
- `eslint` on every changed file → 0 errors
- targeted tests → **24 pass / 0 fail**, then **5 pass / 0 fail** for the public
  route contract + hadith status mount
- `npm run db:migrate` (production) → 0015 applied (3 statements), 0 pending
- `npm run db:mirror` (production) → exit 0, reconciled
- `npm run db:mirror:verify` (production) → exit 0, including the four Quran
  queries above and a check that the returned verse text still carries harakat

A defect this process caught in itself: the first `db:mirror:verify` run failed
with `searchMirroredQuran is not defined` — the verification script called the
new function without importing it. Fixed before shipping, and it is why the
script is run rather than trusted.

`npm run build` on this host **did not complete**: it aborted with
`FATAL ERROR: Zone Allocation failed - process out of memory` (exit 134) while
free physical memory was between 420 MB and 1.5 GB. That is the host, not the
diff — the same `build` script completes on CI, and `tsc --noEmit` (the type
half of the same guarantee) passes locally. The build result is therefore taken
from CI, not asserted here. `git fetch` also failed three times with
`Out of memory, malloc failed (tried to allocate 524288000 bytes)` before
succeeding, which is the same memory pressure.

## Not claimed

Production runtime of `/api/content/mirror/quran/search` is verified only
against the database through the same functions the route uses. The route itself
is verified in production after merge + deploy (see the follow-up section added
to the P02 report).

## Production runtime after merge (PR #155, merge commit `227d80eb`)

`main` CI at `227d80eb`: `Quality Gates` SUCCESS, `Visual Golden Verify`
SUCCESS. Probes were taken against `https://www.yarasoolallah.it.com` (the
production alias), not against a preview URL — the preview is behind Vercel SSO
and answers 302.

| Probe | Result |
|---|---|
| `GET /api/content/mirror/status` | 200 `{"corpusRecords":34153,"corpusBooks":336,"libraryWorks":9129,"libraryEditions":9106,"quranAyahsSearchable":6236,"gradedRecords":19169}` |
| `?q=بسم الله` | 200 `method=full_text_simple` `totalMatches=115`, top hits `58:1 المجادلة`, `33:1 الأحزاب`, `16:1 النحل` |
| `?q=بُسم اللّه` (vocalised, different hamza/ta-shape) | 200, **the same 115 and the same ordering** — folding works on the live route, not only against the DB |
| `?q=الحمد` | 200 `full_text_simple` `total=25` (`34:1`, `1:2`, `6:1`) |
| `?q=رحم` | 200 `full_text_simple` `total=4` (`11:43`, `11:119`, `12:53`) |
| `?q=المصراب` (not a Quran word) | 200 `method=substring` `total=0` — reported as no hits, not dressed up |
| `?q=الله` | 200 `full_text_simple` `total=1663` |
| `?q=a` | 400 (validation) |
| `?limit=999` | 400 (validation) |

Every returned record carries `textAr` with harakat (`hasTextAr = true` across
all probes). Example of what production actually returns for `58:1`:

```
بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ قَد سَمِعَ اللَّهُ قَولَ الَّتى تُجٰدِلُكَ فى زَوجِها و
```

**A limit worth stating.** `?q=لا دين` returns 2 verses (`4:11`, `9:29`) with
`method=full_text_simple`, but a direct catalog query shows why:

```
contiguous substring "لا دين" in text_plain : 0
phraseto_tsquery('simple', 'لا دين')        : 0
search_tokens @@ plainto_tsquery(...)       : 2
```

So that hit is a **word set**, not a phrase — the two words occur in the verse
without being adjacent. This is how `tsvector` matching works and the endpoint
does not claim otherwise, but anyone reading a hit count should know a
multi-word query is an AND of stemmed words rather than a quoted search. The
substring layer only answers when the full-text layer returns nothing, so a
phrase that exists verbatim but loses a token would not be reported as a phrase
match.

`?q=الله` at 1,663 matches out of 6,236 verses is also a reminder that the most
useful queries are specific ones; the route does not rank by anything
editorial, only `ts_rank` then surah/ayah order.
