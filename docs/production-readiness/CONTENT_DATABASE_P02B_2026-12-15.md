# Content Database P02b — the mirrored catalog becomes searchable by author

Date: 2026-12-15
Branch: `feat/content-mirror-library-search-20261215` (from `origin/main` `a74347ad`)
Follows: `CONTENT_DATABASE_P02_2026-12-14.md` (merged as PR #152 / #153)

## The defect this fixes

Migration 0009 indexed only the folded **title** of each catalog work. `author_ar`
and `author_en` were stored but never indexed, and the reader queried
`title_tokens` only. The result: a search for `الشفعي` returned **0 results**
from a catalog that records 139 works whose own author string contains it, and a
search for `حنبل` returned 0 from a catalog holding 91.

That was found by running the mirror's own verification script, not by reading
the code.

## What changed

`migrations/0014_library_search_surface.sql` (named 0014 so it cannot collide
with the `0013` number reserved for the CR-14 RLS decision the owner has not
made yet):

- `author_plain text NOT NULL DEFAULT ''` — the folded recorded author names
- `search_plain text NOT NULL DEFAULT ''` — the folded title + author document
- `search_tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple', search_plain)) STORED`
- gin index on `search_tokens`, btree index on `author_plain`

`title_plain` / `title_tokens` are untouched, so a title-weighted query still
exists and no already-written value changes meaning. The transmitted
`title_ar`, `title_en`, `author_ar`, `author_en` columns are never modified: the
new columns exist only so a query can match text the catalog already records.
Nothing was invented to make a search succeed.

`searchMirroredLibrary` now tries, in order, and **reports which surface
answered**:

1. `full_text_title` — title tokens (an exact title still ranks first)
2. `full_text_author_title` — the folded title+author document
3. `substring` — ILIKE fallback over the folded copy

The `method` union is now those three literals. A substring answer is no longer
labelled a phrase match, and the query sent to PostgreSQL is the folded form
(the previous code folded the query but passed the raw text to `plainto_tsquery`
for the library path — a latent mismatch that happened to work only for queries
without harakat).

## Verified against production (project `vlecleuquyblgyjzspqj`)

| Probe | Before | After |
|---|---|---|
| `الشافعي` | 0 hits | `full_text_title` 3 + **159** matches via title+author, 34 of them title-only |
| `حنبل` | 0 hits | `full_text_title` 3 (`…IbnHanbal.*` works) |
| `الزهري` | 0 hits | 2 hits |
| `Tabari` (romanised) | fallback | `full_text_title` 3 |
| `الكتاب`, `الطبري` | hits | unchanged behaviour |

Live catalog queries after `npm run db:migrate` + `npm run db:mirror`:

- `author_plain` and `search_plain` populated for 9,129 / 9,129 rows (0 empty)
- `search_tokens` is a generated (`ALWAYS`) `tsvector` column
- indexes present: `library_works_search_tokens_idx`, `library_works_author_plain_idx`
- author-only rows are genuinely author-matched, e.g. `seed_W043` "ديوان" by
  "محمد علي الشافعي", `openiti_work_0204Shafici.AhkamQuran` "أحكام القرآن"

Mirror load re-run idempotently: same `VERIFIED_IN_DATABASE` counts
(34,153 records / 336 books / 9,129 works / 9,106 editions / 19,169 graded,
`empty_books=0`, `digital_without_edition=0`).

## Checks actually run

- `npx tsc --noEmit` → 0
- targeted tests (`content-mirror-reconciliation`, `content-mirror-routes`,
  `content-search-normalization`, `schema-bootstrap-contract`) → **23 pass / 0 fail**
- `npm run db:migrate` (production) → 10 migrations, 0 pending, 0014 applied (5 statements)
- `npm run db:mirror` (production) → exit 0, reconciled
- `npm run db:mirror:verify` (production) → exit 0, including the six catalog queries above

## Test added

`scripts/content-mirror-reconciliation.test.ts` now asserts that the catalog
records Arabic author names for ≥8,000 works, that al-Shafici's author set is
large (≥100), and that folding those author strings never collapses them to
nothing — which is the property the new index depends on.
