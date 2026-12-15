# Hadith corpus P02e — Muwatta Malik joins the served edition

Date: 2026-12-15
Branch: `feat/hadith-muwatta-malik-20261215` (from `main` `ef907f6a`)
Decision: OD-19 (executed row in `docs/reports/OWNER_DECISION_REGISTER.md`)

## Source

| Field | Value |
|---|---|
| Repository | `fawazahmed0/hadith-api` |
| Commit (pinned by constant) | `df57907be35291c91ad6a6691180e22ca9920784` |
| Edition | `editions/ara-malik.json` |
| Licence | The Unlicense (public domain) |
| Raw file size | 2,150,337 bytes |
| Raw file SHA-256 | `088b1f354e110211da006d47e37dd8f8837368f318ed683271f0fdb0f09a3ab5` |

The builder no longer asks GitHub for the default branch's current commit. The
same SHA is now a source constant, and the shipped index, every edition URL and
this document agree on it. A build artifact can therefore be compared across
months instead of silently drifting.

## Counts: source versus served

| Measure | Value |
|---|---|
| Records in the edition | 1,858 |
| Edition sections | 62 |
| Blank cards (no Arabic body in the edition) | 29 |
| Served records | 1,829 |
| Served books | 61 |
| Duplicate hadith numbers | 0 |

Section `0` holds 18 cards and none of them carries text, so no `0.json` is
written; the 18 cards are part of the 29 disclosed blanks. Section names are
served in the edition's own language (English) next to the Arabic book number;
none was translated by guesswork.

Corpus totals after the batch: **7 collections, 35,982 served, 36,390 source
records, 408 blank cards**. The landing copy quotes the served total only.

## Grades: a correction to the OD-19 register

OD-19 originally recorded `ara-malik` as "0 graded". That was wrong. In the
pinned file **all 1,858 records** carry a non-empty published grade, for example
`Sahih`, `Mauquf Sahih`, `Maqtu Sahih`, `Mauquf Daif`, attributed to
Salim al-Hilali. They are mirrored verbatim in the per-book artifacts and shown
in the reader as `grade — scholar`.

This is a transcription of the edition's labels, not an independent
authenticity ruling, and it does not clear the editorial gate: `fullCorpusAvailable`
stays `false` with `fullCorpusBlocker: "editorial_review"` (OD-6).

## Source bytes that are damaged: U+FFFD

The six older collections already ship **75 records** whose Arabic text contains
U+FFFD replacement characters in the pinned edition (11 Abu Dawud, 15 Bukhari,
8 Ibn Majah, 16 Muslim, 12 Nasa'i, 13 Tirmidhi). Muwatta adds **one** more:
book 20, hadith 835, in the narrator name (`أَبِي النَّضْر��`). The characters
are kept exactly as the source stores them and are not guessed, replaced or
deleted. The corpus index now discloses this in `source.note`; the count in the
note (76 records across seven collections) matches a direct scan of the shipped
files.

## The six existing collections did not move

Every book file was hashed before and after the build. Aggregate SHA-256 over
`name:sha256` lines per directory:

| Collection | Files | Aggregate SHA-256 (before = after) |
|---|---|---|
| bukhari | 98 | `755420e331f6a6fab0278a5c2e740d2739855c82abe30aa27bb2dc738ecfac30` |
| muslim | 57 | `b211df3c04dbbd6e7bf59fdf6b7f19844112de40b12f8fee8f33e36f4bf51e58` |
| abudawud | 43 | `776a799ee993071952e194dd29e661aa9b8a9138444760cbddde32a5b4d1e3dc` |
| tirmidhi | 49 | `33d85363bf98f1e03131225ce33fb9776ec5f72f9299ebb539c06074c0a1e9f6` |
| nasai | 51 | `b07b7510c04ead0fc0bf740d2e1416e6280141bf5cf28d0cab0f6cd8d784356f` |
| ibnmajah | 38 | `e29aa7fafb89e3e04010cee0b588e1b5c9fd5f59f14fecb91bf1775f34c23820` |
| **malik (new)** | **61** | `28b5f54d11705f741a60a97dc9a4c7f45d2c33e478bbbe1429302906b40abe45` |

`git status` after the build showed only `index.json` modified and `malik/`
added.

## What changed in the product

- `scripts/build-hadith-corpus.mjs`: `PINNED_COMMIT` constant (no
  `api.github.com`), `--only=<ids>` to rebuild one edition while preserving the
  rest, full raw SHA-256 recorded per edition (`sha256Full`), and the U+FFFD
  disclosure in `source.note`.
- `client/public/data/hadith/index.json`: seventh collection; totals above.
- `client/src/data/hadithData.ts`: Muwatta registry entry (1,829, death 179 AH).
- `HadithPage`: gallery now renders seven cards; collections without local
  samples route into the governed corpus shelf instead of a dead hall; the
  WingStart copy quotes the served total.
- `CircularShelf`: a corpus-backed collection is openable and says
  `متن الطبعة في الرف`; the chip wording no longer calls the count
  "bibliographic" for every collection.
- `HadithCorpusShelf`: listens for the gallery's open-collection event; no
  second reader was created; counts render in Arabic-Indic digits.
- `hadith-corpus.ts`: explicit `abu-dawud → abudawud` and
  `ibn-majah → ibnmajah` bridge (the gallery was silently treating those two as
  unavailable before this was found in the live preview).
- Mirror: `CORPUS_TO_COLLECTION_ID` gained `malik`; the route's collection enum
  accepts `malik`; the loader's collection-count guard is derived from the map
  instead of the literal 6.
- `InstitutionShell` facts and the seed verification now say seven collections.

## Verification

| Check | Command | Result |
|---|---|---|
| Build | `node scripts/build-hadith-corpus.mjs --only=malik` | 1,829 served · 61 books · 29 blanks; totals 35,982 / 36,390 / 408 |
| Six unchanged | per-directory aggregate hashes, before vs after | identical (table above) |
| Source identity | `sha256Full` in index vs raw file | `088b1f…3ab5` (matches the independently downloaded file) |
| Corpus + mirror tests | `npx tsx --test scripts/hadith-corpus-integrity.test.ts scripts/content-mirror-reconciliation.test.ts scripts/hadith-archive-composition.test.ts server/hadith-status-mount.test.ts` | 20/20 pass |
| Neighbouring suites | mirror routes, public routes, archive, share, study tools, encoding, shell, source truth, schema bootstrap | 85/85 pass |
| Types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| Lint | `npm run lint` | 0 errors (1 pre-existing warning in `scripts/capture-library-parity.mjs`) |
| Production build | `npm run build` | succeeded (only pre-existing chunk-size and zod comment warnings) |
| Live preview | `PORT=3200 npx tsx server/index.ts` | 7 cards; Malik opens book 1; grade `Sahih — Salim al-Hilali` visible |

## Not done, on purpose

- **No production database load.** `hadith_collections` still has 6 rows in
  production; the mirror mapping and reconciliation are ready, but OD-17's
  backup rule is unanswered, so no migration or load was run.
- **No new migration and no RLS change** (CR-14 / OD-16 untouched).
- **`fullCorpusAvailable` stays `false`** (OD-6 editorial gate).
- `ara-nawawi` (42), `ara-qudsi` (40) and `ara-dehlawi` (40) remain unmirrored;
  they are recorded as a future opportunity, not silently ingested.
- The 76 U+FFFD records are not repaired; repairing them requires a trustworthy
  source or scholarly confirmation (same policy as OD-7).

## Reproduction

```
node scripts/build-hadith-corpus.mjs --only=malik
npx tsx --test scripts/hadith-corpus-integrity.test.ts scripts/content-mirror-reconciliation.test.ts
npx tsc --noEmit -p tsconfig.json
npm run build
PORT=3200 npx tsx server/index.ts
```
