# FINAL ACCEPTANCE REPORT — Mihrab Al-Noor B01–B19

Date: 2026-12-25 · Branch: `main` · Remote: `origin/main` (verified equal after each push)

## 1. Branch status (real state)

| Branch | Route | Status | Tests | Audit | Commit |
|---|---|---|---|---|---|
| Hub | `/mihrab` | VERIFIED | `mihrab-hub-facade.test.ts` 10/10 | PASS 1440/390 | `a8981401` |
| B01 | `/mihrab/hifz` | VERIFIED | audit + ledger tests | PASS 5 viewports | `392d1d7c` |
| B02 | `/mihrab/fortress` | VERIFIED | audit | PASS 5 viewports | `b2b69226` |
| B03 | `/mihrab/hifz/river` | VERIFIED | audit | PASS 5 viewports | `b2b69226` |
| B04 | `/mihrab/hifz/atlas` | VERIFIED | `mihrab-atlas.test.ts` 8/8 + `quran-mutashabihat.test.ts` 9/9 | PASS 5 viewports | `44e3f8ef` `48b1c287` `392d1d7c` |
| B05 | `/mihrab/hifz/tajweed` | VERIFIED | `tajweed.test.ts` 10/10 + `mihrab-tajweed.test.ts` 9/9 | PASS 5 viewports | `1f7e1b08` |
| B06 | `/mihrab/hifz/meaning` | VERIFIED | `mihrab-meaning.test.ts` 9/9 | PASS 5 viewports | `d06d2d20` |
| B07 | `/mihrab/hifz/khatma` | VERIFIED | `quran-juz.test.ts` 5/5 + `mihrab-khatma.test.ts` 8/8 | PASS 5 viewports | `3245f365` |
| B08 | `/mihrab/hifz/circle` | VERIFIED | `family-circle.test.ts` 3/3 (server) + `mihrab-circle.test.ts` 7/7 | PASS 5 viewports | `36fbfccf` |
| B09 | `/mihrab/fortress/shield` | VERIFIED | `mihrab-shield.test.ts` 8/8 | PASS 5 viewports | `e8053652` |
| B10 | `/mihrab/fortress/ruqyah` | VERIFIED | `mihrab-ruqyah.test.ts` 7/7 | PASS 5 viewports | `fc9fcc4b` |
| B11 | `/mihrab/service/times` | VERIFIED | `mihrab-times.test.ts` 8/8 | PASS 5 viewports | `fa7a2c6f` |
| B12 | `/mihrab/service/prayer` | VERIFIED | `mihrab-prayer.test.ts` 8/8 | PASS 5 viewports | `f9e7bfe5` |
| B13 | `/mihrab/service/calendar` | VERIFIED | `hijri.test.ts` 6/6 + `mihrab-calendar.test.ts` 7/7 | PASS 5 viewports | `1bfd3a68` |
| B14 | `/mihrab/service/zakat` | VERIFIED | `zakat.test.ts` 8/8 + `mihrab-zakat.test.ts` 7/7 | PASS 5 viewports | `8c3cca55` |
| B15 | `/mihrab/service/library` | VERIFIED | `mihrab-library.test.ts` 7/7 | PASS 5 viewports | `2d2c8a2f` |
| B16 | `/mihrab/fortress/night` | VERIFIED | `mihrab-night.test.ts` 7/7 | PASS 5 viewports | `4b32fcd3` |
| B17 | `/mihrab/service/accessibility` | VERIFIED | `mihrab-access.test.ts` 6/6 | PASS 5 viewports | `2d1253e8` |
| B18 | `/mihrab/service/begin` | VERIFIED | `mihrab-begin.test.ts` 8/8 | PASS 5 viewports | `888af7e0` |
| B19 | `/mihrab/service/cards` | VERIFIED | `mihrab-cards.test.ts` 7/7 | PASS 5 viewports | `7e882ee0` |
| Audio | `/mihrab/audio` | VERIFIED (audit only) | — | PASS 5 viewports | existing |

## 2. Test & build results

- `npm run check` (tsc) → exit 0
- `npm run test:p0` → **1483 / 1483 pass**, 0 fail
- Mihrab contract + engine suite (25 files) → **208 / 208 pass**, 0 fail
- `npm run build` (vite + esbuild) → exit 0
- `node scripts/mihrab-audit.mjs <route> <id>` → PASS on all 22 routes × 5 viewports (1672×941, 1280×720, 1200×800, 768×1024, 390×844): 0 horizontal overflow, 0 targets < 48 px, 0 text < 14 px, 0 console errors, single `h1`.

## 3. Real data sources used (no fabricated content)

- Quran text: local Tanzil Uthmani-min v1.1 corpus via `getQuranVerse` / `getQuranChapterVerses` (never hard-coded).
- Tafsir: governed QuranEnc `arabic_moyassar` endpoint (`getQuranTafsir`).
- Translations: governed QuranEnc endpoint (`getQuranTranslation`, en/fr/ur).
- Recitations: governed MP3Quran catalog (`getQuranRecitations`), user-started, no autoplay.
- Prayer times: AlAdhan via `loadPrayerTimes` + local cache; qibla via `qiblaBearing`.
- Library: real `library-catalog.v1.json` (9,129 works).
- Hijri calendar: runtime `Intl` Umm al-Qura.
- Zakat: `shared/zakat.ts` (unit-tested) — not a fatwa.
- Family circle: `server/family-circle.ts` with `authenticateToken`, parent-consent gating, JSON store in `data/` (outside git).
- Tajweed: `shared/tajweed.ts` deterministic orthography reader (disclosed).
- All local progress stores are device-only (`localStorage`), never uploaded.

## 4. Known gaps / blockers (honest)

1. **Generated desktop/mobile reference images — BLOCKED**: OpenRouter image API → "Insufficient credits"; NVIDIA FLUX helper → HTTP 200 but a blank ~6 KB frame (deleted). Original owner references were used for the visual audit instead.
2. **Visual parity is measured, not claimed**: `scripts/mihrab-visual-compare.mjs` reports pixel similarity 79.5–90 % and SSIM 6.6–14.5 % against the 1672×941 owner references. The gap is the owner's painted scene artwork vs SVG/CSS artwork inside the real shell — not a 98 % match.
3. **B12 prayer steps** are the legacy baseline dataset with review pending — disclosed on the page.
4. **B14 metal prices** are entered and dated by the visitor (no price feed integrated) — disclosed.
5. No CI/deployment verification was performed beyond local checks/tests/build.
6. **PostgreSQL runtime not exercised here**: `DATABASE_URL`/`SUPABASE_DATABASE_URL` are not set in this environment, so `PgFamilyCircleStore` + migration `0020` compile and pass `tsc`/contract tests but were not run against a live database.

## 5. Post-acceptance remediation (2026-12-25, main = 1f1b5085)

| Limitation | Resolution | Evidence | Commit |
|---|---|---|---|
| B18 Turkish translation missing | Wired the governed AlQuran Cloud edition `tr.diyanet` through `server/quran-translations.ts` (schema + edition map + declaration + B18 chips) | live API 200 (`edition=tr.diyanet`, 4 ayahs), browser probe shows Turkish text + attribution, `quran-translations.test.ts` 2/2 + `multilingual-closure` 39/39 | `c1935623` |
| B06 lexical meanings missing | Added `scripts/build-lexicon.mjs` → `client/public/data/quran-lexicon.v1.json` from the pinned OpenITI edition of «المفردات في غريب القرآن» للراغب (1,622 entries, full provenance+checksum); `client/src/visual-golden/services/quran-lexicon.ts` (normalisation, prefix/suffix candidates, الله→إله) | `quran-lexicon.test.ts` 5/5; browser: selecting «الصّٰبِرينَ» in 2:153 shows root «صبر» + gloss + source | `302a5001` |
| B08 JSON-file persistence | `FamilyCircleStore` contract + `PgFamilyCircleStore` (0020 migration: mh_family_circles cols, mh_circle_members, mh_circle_submissions, RLS deny-all) selected in postgres mode, JSON kept for dev/CI; routes async | `family-circle.test.ts` 5/5 incl. **two-family isolation** (foreign teacher 404, foreign parent sees own circle only, stranger view null) | `79f6e0b6` |
| Visual similarity not measured | `scripts/mihrab-visual-compare.mjs` (pixel sim + windowed SSIM + palette + side-by-side/overlay) across 18 routes; B17 layout re-aligned (settings right, wide reader left, larger mushaf) 71.6 % → 79.5 % | `artifacts/mihrab/compare/visual-compare-report.json`, `E:/yra-compare/*.png` | `c1935623` `1f1b5085` |

Verification after remediation: `npm run check` exit 0; `npm run test:p0` **1483/1483**; mihrab suite 208+; `npm run build` exit 0; `mihrab-audit.mjs` on B17 PASS 5 viewports.

## 6. Milestones B–F executed in the final acceptance pass (2026-12-25, main = c869deb1)

### Milestone C — B08 on a real PostgreSQL 16.16 instance (TLS verified)
- Started an **isolated** PostgreSQL 16.16 cluster on `127.0.0.1:55433` (data
  under `E:/yra-pgtest`, self-signed test CA, `sslmode=verify-full`,
  `password_encryption=scram-sha-256`). Never the production database, no
  production secret used or printed. Credentials live outside git.
- Applied the repo's own migration path (`scripts/migrate.mjs`, 19 migrations
  `0001`→`0020`, 12 statements for `0020`) on a fresh database, then a second run
  reported "Nothing to apply — the database is already up to date."
- Applied (`server/schema-bootstrap.ts`) from an empty database: 19 migrations
  in order, replay is a no-op, 52/52 tables with RLS enabled.
- `server/pg-family-circle.integration.test.ts` — **9/9 pass** on the real
  database: bootstrap+replay, 0020 columns/indexes present, 401 on all 8
  endpoints anonymously, two-family isolation end-to-end (cross-family review
  404, foreign report counts 0, stranger view null, teacher cannot consent, child
  cannot review), cold start via a fresh `PgFamilyCircleStore`, DB constraints
  (CHECK invalid role/range, UNIQUE circle+role, FK cascade), concurrent join
  race (exactly one teacher wins, other 409), fail-closed 5xx on store error
  (never a 200 empty state), RLS enabled + zero policies on the 0020 tables and
  anon/authenticated table privilege denial.
- **Real bug found & fixed**: `PgIdentityStore` read snake_case keys from
  Drizzle rows (which use the schema's camelCase property names) so 7/8
  integration tests failed before the fix; after it `pg-identity-store.integration.test.ts`
  **8/8 pass** on the same database. `PgFamilyCircleStore` also gained JSON
  parity for `childName` at creation (stored in `mh_family_circles.name`).
- `scripts/verify-rls.mjs` / `verify-rls-fresh.mjs` table lists extended with
  `mh_circle_members`, `mh_circle_submissions`. Local verifier result:
  27/27 tables RLS enabled, anon/authenticated read/write denied (42501),
  **but** the global "zero permissive policies" check reports 8 policies that
  come from the pre-existing `0018_kids_core_schema.sql` (Supabase `auth.uid()`
  kids-world policies, already tracked as OD-16/CR-14, outside mihrab scope).
  The 0020 tables themselves carry zero policies.

### Milestone B — measurement integrity
- Metrics extracted to `scripts/lib/mihrab-metrics.mjs`; `node --test scripts/mihrab-metrics.test.mjs`
  **12/12 pass** (identity, lossless round-trip, noise tolerance, 1px shift +
  bestShift recovery, colour-only change, moved content, mirrored/phase-shifted
  stripes, window-size guard, alpha contract, heatmap, palette).
- Two tooling bugs found & fixed: `data:` URL length limit on the 2.4 MB owner
  PNGs; `createImageBitmap` resampling differing from `<img>` (12.7/255).
  Object-URL `<img>` is byte-identical to the legacy path (Δ = 0). Tool now also
  emits edge agreement, chroma shift, best-shift, diagnosis and diff heatmap.
- 18-branch comparison re-measured (table in `VISUAL_PARITY_REPORT.md`).

### Milestone D — content & language
- **B06 lexicon**: parser now also reads no-colon entries (`# كفر الكفر في…`,
  +6 entries → 1,628), tiered derivation (article → patterns → clitics → suffixes),
  Uthmani folds (`الصلوٰة→صلا`, `الزكوٰة→زكا`, `الربوٰا→ربو`, `الحياة→حيي`),
  plural `الملائكة→ملك`, `الشيطان→شطن` (prefers real exposition over
  cross-reference), explicit refusals for function words and proper names.
  `quran-lexicon.test.ts` **10/10** incl. false-positive regressions and
  corpus-derived cases. Corpus audit (14,522 distinct Uthmani forms): 33.7–38.4 %
  word coverage — declared as a limitation (classical lexicon, not a Quran concordance).
- **B18 Turkish**: `alignTranslationAyahs()` now rejects shifted / short / extra
  / empty ayah lists against the canonical `QURAN_CHAPTERS` counts before the
  proxy answers; tests assert 6236 total ayahs and rejection of off-by-one
  numbering. Live: `surah=112&language=tr` → 200, `edition=tr.diyanet`, 4 ayahs
  (`1:De ki: O Allah bir tektir.`).

### Milestone F — QA / lint / audit
- `npx eslint` on all **tracked** source files: **0 errors**. Repo-wide lint has
  227 errors only in 9 **untracked** scratch scripts left by another session
  (not authored here, preserved untouched); fixed pre-existing tracked issues:
  two Playwright verify scripts missing browser globals enrollment, a stale
  `react-hooks/exhaustive-deps` disable in B14 (rule not installed).
- `scripts/mihrab-audit.mjs` on all **22 mihrab routes** (incl. `/mihrab/audio`):
  every route PASS on all 5 viewports (1672×941, 1280×720, 1200×800, 768×1024,
  390×844): 0 overflow, 0 targets < 48px, 0 text < 14px, 0 console errors, 1 h1.
- `mihrab-night.test.ts` passes (timer stop contract asserted statically). A
  Playwright clock fast-forward probe was written but the execution environment
  restarted repeatedly while it ran; it remains unproven at runtime here (OPEN,
  not PASS).
- `pg-family-circle.integration.test.ts` + `pg-identity-store.integration.test.ts`
  re-run after a host restart: **17/17 pass**.

### Final gate summary (this pass, HEAD = e3db25a1 → final SHA below)

| Gate | Result |
|---|---|
| `npm run check` | exit 0 |
| `npm run build` | exit 0 (dist/index.js 3.7 mb) |
| `npm run test:p0` | **1485 / 1485 pass** |
| Mihrab + engines suite (31 files) | **252 / 252 pass** |
| tracked-file `eslint` | 0 errors (8 warnings, pre-existing) |
| `mihrab-metrics.test.mjs` | 12/12 |
| `quran-lexicon.test.ts` | 10/10 |
| `quran-translations.test.ts` + `multilingual-closure.test.ts` + `mihrab-begin.test.ts` | 41/41 |
| `pg-family-circle.integration.test.ts` (real PG 16.16, TLS) | 9/9 |
| `pg-identity-store.integration.test.ts` (real PG 16.16, TLS) | 8/8 |
| `mihrab-audit.mjs` × 22 routes × 5 viewports | all PASS |
| `mihrab-visual-compare.mjs` (18 branches) | report re-generated with validated metrics |

### Remaining external blockers (unchanged / honest)
1. **Painted reference artwork** - the owner has now supplied 21 PNG masters
   (see Milestone G). Two hero plates are still missing (B02, B17) and the HUB
   verse leaf has no plate; no working image generator to fill them.
2. **Wider repo RLS divergence OD-16** - 0018 kids-world permissive policies.
3. **Live production Supabase** - not touched; this pass used a local isolated
   PostgreSQL. Production deployment/CI still unverified here.
4. **Untracked scratch scripts** (9 files, 227 lint errors) - not mine, left as-is.

## 7. Milestone G - owner artwork set integrated (2026-12-25, main = baf32b81 + this commit)

The owner supplied `ya rasoollallah.zip` (21 PNG masters ~2.4 MB each). Each
master was inspected at full resolution before use.

- **Guardrails applied:** every accepted master was checked for generated
  Arabic script, human figures, logos and UI chrome. Two findings were acted on:
  - the closed-mushaf portrait `a9903dc7` carries AI-generated calligraphy in
    its cover medallion -> **not shipped** (recorded in `ARTWORK_MANIFEST.json`
    under `rejected`);
  - the library master `97659545` has an open book with generated script
    lines -> the plate is **cropped to the top 48 %** (1600x430), so no script
    is rendered anywhere.
- **Build pipeline:** `scripts/mihrab-artwork-build.mjs` (ffmpeg -> WebP q82,
  hero max 1600 px, cards max 1080 px) writes 15 hero plates + 5 card
  backgrounds and records source/output SHA-256, dimensions and byte size in
  `docs/mihrab-delivery/ARTWORK_MANIFEST.json`. No master PNG is committed.
- **Runtime layer:** `client/src/visual-golden/components/mihrab/MihrabPlate.tsx`
  + `styles/mihrab-artwork.css` (imported from `App.tsx`). The plate is
  decorative (`aria-hidden`, `alt=""`, `pointer-events: none`, `z-index: 0`),
  with three scrim strengths; all titles/verses/numbers stay DOM at z-index 1.
  On image error the plate removes itself, so the flat SVG scene underneath
  returns (verified in-browser: plate removed, SVG still present, 0 errors).
- **Wired (17 hero routes):** HUB, B01, B03, B04, B05, B06*, B07, B08, B09,
  B10, B11, B12, B13*, B14, B15, B16, B18 (*B06/B13 borrow a band of the
  portrait card plates: `card-lotus` at 50% 40%, `card-crescent` at 50% 22% to
  show the crescent). Still flat SVG: B02 (no art supplied), B17 (no suitable
  art; a lantern plate destroyed the title contrast over the cream mushaf).
- **B19:** five painted backgrounds appended after the five gradients (ids
  5..9) so cards saved earlier keep their background id; preview DOM and the
  canvas export (`drawCover` + vertical scrim) both render the plate, the verse
  stays verifiable text from the local corpus.
- **Tests:** new `scripts/mihrab-artwork.test.ts` **14/14** (manifest/files/
  checksums, no orphan WebP, rejected master recorded, library crop 1600x430,
  component contract, 17 page wirings, the two remaining branches untouched,
  B19 art entries + cover/scrim). `mihrab-cards.test.ts` updated for the typed
  BACKGROUNDS (10 entries). Mihrab suite (20 files) **166/166**.
- **Audit:** all 21 mihrab routes x 5 viewports PASS after the change
  (B06 was re-run once after a single transient third-party 503 in the console
  log; the retry passed cleanly with 0 errors).
- **Re-measured visual similarity** (`mihrab-visual-compare.mjs`, 18 branches):
  edge agreement rose where a plate landed - up to **+19.7 pts** (B09 42.0 ->
  61.7), +11.0 (B04), +10.6 (B08), +9.5 (B07), +5.0 (B10), +4.4 (B13), +4.3
  (B16), +3.2 (B05); B17 (no plate) 54.4 -> 54.3. Pixel similarity and SSIM
  stayed nearly flat (e.g. HUB 82.0/11.9 -> 82.0/11.2, B01 88.9/13.6 ->
  88.9/14.9). **Not 98 %**, and the report says why: the hero band is 8-18 % of
  a 1672x941 page and the owner references are full-bleed painted mockups,
  while the app keeps the real platform shell with real data. Remaining gap =
  page composition + two missing plates, not missing hero art.
- **Gates after Milestone G:** `npm run check` exit 0; `npm run build` exit 0;
  `npm run test:p0` **1485/1485**; mihrab suite **166/166**; artwork tests
  **14/14**; `eslint` on all 23 changed/new source files 0 errors.
