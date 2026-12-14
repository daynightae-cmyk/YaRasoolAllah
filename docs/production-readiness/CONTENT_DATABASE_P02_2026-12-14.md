# Content Database P02 — the governed corpora become production data

Date: 2026-12-14
Branch: `feat/content-database-p02` (from `cf17c7df`, which is `origin/main`)
Production database: Supabase project `vlecleuquyblgyjzspqj`

## What P02 is, and what it is not

P02 **mirrors** the corpora that already ship in this repository into PostgreSQL.
It does not add a renderer, does not replace any existing read path, and does
not make the corpus "available" to the app: the editorial gate is unchanged.

Mirrored, from artifacts already in this repository:

| Content | Artifact | Rows mirrored |
|---|---|---|
| Hadith corpus (six collections, pinned) | `client/public/data/hadith/index.json` + 336 book files | 1 edition / 336 books / **34,153 records** |
| OpenITI runtime library catalog | `client/public/data/library-catalog.v1.json` | **9,129 works** / **9,106 editions** |
| Acquisition provenance + rights | the licence each artifact publishes | 3 sources / 7 provenance rows / 7 rights rows |

Everything was written inside one transaction whose reconciliation assertions
run against the artifacts before `COMMIT`. A mismatch rolls the whole load back.

## Migrations applied to production

| Migration | What it does |
|---|---|
| `0009_content_mirror.sql` | the mirror tables, `tsvector` generated columns on a diacritic-free copy, RLS enabled, anon/authenticated revoked, and the unique index `content_rights_provenance_unique_idx` that 0008 left missing (without it `ON CONFLICT (provenance_id)` has no arbiter) |
| `0010_corpus_numbering.sql` | `hadith_number`, `arabic_number`, `first_hadith_number`, `last_hadith_number` become `numeric` |
| `0011_library_titles.sql` | `library_works.title_ar` becomes nullable, with `CHECK (title_ar IS NOT NULL OR title_en IS NOT NULL)` |
| `0012_library_death_years.sql` | `death_hijri integer` is replaced by `death_hijri_recorded text` + `death_hijri_ah integer` |

Each of 0010–0012 exists because the **data disagreed with the schema P02 first
proposed**, and in every case the load failed and rolled back before any row was
written. The fix states what the data actually is; nothing was coerced to make a
constraint pass.

1. **Fractional hadith numbers.** The pinned Bukhari edition prints
   sub-numbered cards (`690.2`, `1390.2`, `1390.3`); 6,255 such values exist
   across the shipped corpus. `integer` rejected them. They are stored exactly
   as printed (`numeric`), verified live: `bukhari` book 23 rows `1390.2`,
   `1390.3`; book 10 row `690.2`.
2. **531 works have no Arabic title.** OpenITI publishes those titles only in
   its transliteration (`openiti_work_0204Shafici.Risala` → "Risala"). Verified
   live: 531 rows with `title_ar IS NULL`, 9,129 with a recorded title, zero
   rows with no title at all. No Arabic title was invented to satisfy the
   constraint.
3. **Death years are text in the catalog.** 9,096 values are JSON strings
   (`"11"`, `"1450"`), 33 are null, and `seed_W029` records
   `"NULL (modern - d. circa 2006 CE)"`. Verified live: that row keeps its prose
   and `death_hijri_ah IS NULL`; the derived year spans 11–1450 for the 9,095
   plain integers.

## Search

`to_tsvector('simple', text_plain)` over a diacritic-free, variant-folded copy
(`shared/content-search-normalization.ts`). The transmitted text is untouched in
`text_ar`; the stripped copy exists only so a search for `العلم` matches
vocalised text. PostgreSQL's built-in configurations were rejected (they stem for
languages this corpus is not written in) and `pg_trgm` was rejected (not a
provisioned extension in this database).

Verified against production through the same read paths the API uses:

- `العلم` → 3 hits, `method=full_text_simple`
- `العِلْم` (vocalised) → the same 3 records, same order
- `إِنّما` → 3 hits across `abu-dawud`, `bukhari`
- scoped search `collection=bukhari` → 5 hits, 0 outside scope
- catalog `الكتاب` → `full_text_simple`; `الطبري` → `full_text_simple`;
  `الشفعي` → `substring` fallback with 0 hits (recorded as what happened, not
  dressed up as a match)

## What the mirror holds, honestly

`/api/content/mirror/status` and `npm run db:mirror:status` report:

- 1 edition, pinned commit `df57907be35291c91ad6a6691180e22ca9920784`,
  licence "The Unlicense (public domain)"
- 34,153 corpus records, **19,169 of them graded**
- per collection: `bukhari` 7,580 records with **0** grades, `muslim` 7,360 with
  **0** grades, `abu-dawud` 5,272 all graded, `tirmidhi` 3,924 (35 ungraded),
  `nasai` 5,679 (7 ungraded), `ibn-majah` 4,338 (2 ungraded)

An empty grades array is a recorded value ("this edition publishes no grade"),
never upgraded to sahih.

`/api/content/hadith/status` keeps `fullCorpusAvailable: false` with
`fullCorpusBlocker: "editorial_review"`, and now also reports `mirror.persistence`
plus counts. Clearing those 14,984 ungraded records, and writing Arabic section
names for the 336 books, is a human editorial pass — OD-6 stays open.

## Known data-quality findings recorded, not hidden

1. **`hadith_collections.total_hadith_count` disagrees with the mirrored
   corpus** and is not corrected by this branch:
   `bukhari` 7563 declared / 7580 mirrored, `muslim` 3033 / 7360,
   `abu-dawud` 5274 / 5272, `ibn-majah` 4341 / 4338, `nasai` 5758 / 5679,
   `tirmidhi` 3956 / 3924. The declared numbers are an older source figure from
   migration 0002's seed; the mirrored numbers are what the pinned edition
   actually contains. Which one a reader should see is an editorial decision.
2. **Edition checksums in `index.json` are 16 hex characters**, produced by
   `.slice(0, 16)` in `scripts/build-hadith-corpus.mjs`. They are stored as
   recorded. They must not be presented as full SHA-256 values. The per-book
   `artifact_sha256` values the mirror computes are full 64-character SHA-256.
3. **`bukhari/0.json` is a composite book** (306 records, numbering 299–7495).
   The mirror keys records by `(edition, collection, book, number)`; 34,153
   distinct ids were written and 34,153 distinct `hadith_number` values exist per
   collection, so no collision occurred.
4. **Production RLS divergence — see CR-14 below.** This is open and needs an
   owner decision.

## CR-14 — production carries 3 permissive policies that no migration creates

`scripts/verify-rls.mjs` (live, read-only, `npm run db:verify-rls`) reports:

```
ok   all public tables have RLS enabled - 11/11
FAIL no permissive policies exist (explicit deny-all) - policies=3
ok   anon/authenticated cannot read identity or personal state
ok   anon cannot write public content
```

The three policies, read live from `pg_policies`:

| Table | Policy | Roles | Qualifier |
|---|---|---|---|
| `quran_surahs` | "Public read Quran surahs" | anon, authenticated | `true` |
| `quran_ayahs` | "Public read Quran ayahs" | anon, authenticated | `true` |
| `knowledge_entries` | "Public read verified knowledge" | anon, authenticated | `review_status = 'verified'` |

No migration, seed script or source file in this repository creates them: the
strings appear nowhere in the tree. `0006_rls_lockdown.sql` states an explicit
deny-all posture ("This migration deliberately creates no permissive policies"),
`0009` repeats that posture for the mirror tables, and the earlier passing
report (2026-12-10, `artifacts/rls-verification/report.json` at `HEAD`, saved as
`D:\Temp\opencode\rls-report-head-20261210.json`) measured `policies=0` on the
same project. The policies were created outside the repository, most likely in
the Supabase dashboard, between 2026-12-10 and 2026-12-14.

Consequence: PostgREST-style anonymous reads are permitted on the Quran and
knowledge tables in production, which is not what the repository declares. The
application never connects as `anon`/`authenticated` and does not use PostgREST,
so no product behaviour depends on them — but a fresh environment built from
migrations would not match production.

**Owner decision required** (not executed here — dropping production policies is
a security-posture write):

- **Option A — enforce the repository's posture**: a `0013` migration that
  drops these three policies, making production match 0006/0009.
- **Option B — declare public read as intended**: state it in a migration, and
  change the verifier's expectation from `policies = 0` to the exact declared
  policy set, so the check tests the posture instead of assuming one.

Until then the divergence is recorded and `npm run db:verify-rls` exits 1 on
production. `artifacts/rls-verification/report.json` now holds the failing live
run of 2026-12-14; it is evidence, not a regression introduced by this branch.

## Verification actually run

| Check | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (1 pre-existing warning in `scripts/capture-library-parity.mjs`) |
| `npm run test:p0` | **1197 tests, 1197 pass, 0 fail** |
| `npm run build` | exit 0 |
| `npm run db:migrate` (production) | 9 migrations, 0 pending; `0009` applied (20 statements), `0010` (3), `0011` (2), `0012` (4) |
| `npm run db:mirror` (production) | exit 0, 394 s; `WRITTEN 34153/336/9129/9106` then `VERIFIED_IN_DATABASE` with `empty_books=0`, `digital_without_edition=0`, `edition_without_work_claim=0` |
| `npm run db:mirror:verify` (production) | exit 0 — search, scoped search, all six collections' book reads, fractional numbering, catalog search, work reads, prose death year |
| Supabase catalog queries | counts, column types (`numeric` / `text` / `integer`), preserved nulls, policies, grants — as quoted above |
| Idempotency | the load is keyed by artifact identity; re-running converges rather than duplicating |

Not claimed at the time of writing: the `/api/content/mirror/*` routes were not yet reachable in
production. They are now — see the next section.

## Production runtime after merge (PR #152, merge commit `a17c2ed0`)

`main` CI at `a17c2ed0`: `quality` SUCCESS, `verify` SUCCESS, `Supabase Preview` success, Vercel commit
status `success`. Vercel deployed `main` to the production aliases, and the production API answers:

| Probe on `https://www.yarasoolallah.it.com` | Result |
|---|---|
| `GET /api/content/status` | `hadith.scope: "mirrored_corpus_plus_development_samples"`, `fullCorpusAvailable: false`, `fullCorpusBlocker: "editorial_review"`, `mirror.mirrored: true`, `servedRecordCount: 34153`, `bookCount: 336`, `ungradedRecordCount: 14984` |
| `GET /api/content/mirror/status` | 200 `application/json`: 34,153 records / 336 books / 9,129 works / 9,106 editions / 19,169 graded, `sourceRecordCount: 34532`, `blankRecordCount: 379`, pinned commit and licence |
| `GET /api/content/mirror/hadith/search?q=العلم` | 200, `method=full_text_simple` |
| `GET /api/content/mirror/hadith/search?q=العِلْم` (vocalised) | 200, same top records — the diacritic-free index answers both spellings |
| `GET /api/content/mirror/hadith/bukhari/books/1` | 200, `artifactSha256 = 6444a0e7061c…e08de`, which equals `sha256(client/public/data/hadith/bukhari/1.json)` computed locally, and the returned `textAr` is byte-identical to the artifact including harakat |
| `GET /api/content/mirror/library/search?q=الكتاب` | 200, `full_text_simple` |
| `GET /api/content/mirror/library/work/openiti_work_0204Shafici.Risala` | 200 with `titleAr: null`, `titleEn: "Risala"`, `deathHijriRecorded: "204"`, `deathHijriAh: 204` |
| `?q=a` / `books/99999` / `collection=muatta` / `limit=999` | 400 (validation) |
| `library/work/not-a-work` | 404 `not_found` |

The preview deployment URL is protected by Vercel SSO (302 to `vercel.com/sso-api`), so it is not a
usable probe; the production aliases are.

## Tests added

- `shared/content-search-normalization.test.ts` — harakat/tatweel/Quran-mark
  removal, hamza and ya foldings, degenerate input, idempotence, and a pass over
  real corpus records asserting normalisation never invents characters.
- `scripts/content-mirror-reconciliation.test.ts` — reads the real artifacts
  with no database and pins the counts the mirror must write (34,153 / 336 /
  9,129 / 9,106), the collection-id mapping used exactly once, per-book
  agreement with the index, 531 transliterated-only titles, 9,096 textual death
  years, the prose death year, and the pinned commit.
- `server/content-mirror-routes.test.ts` — memory mode: the routes are mounted,
  validation runs first, and an unanswered search is `503 mirror_unavailable`
  with a stated reason, never an empty `200` and never a fallback corpus.
- `server/public-route-contract.test.ts` — the six mirror routes are now part of
  the public route contract, so they cannot exist on one app factory and 404 on
  the other.
- `scripts/schema-bootstrap-contract.test.ts` covers 0009–0012 automatically
  because it compares `BOOTSTRAP_MIGRATIONS` against the real migration files.
