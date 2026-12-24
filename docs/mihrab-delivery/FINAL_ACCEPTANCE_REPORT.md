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
2. **Visual parity is composition-level** (regions, hierarchy, palette, controls present) — no automated pixel-diff percentage is claimed; artwork is SVG/CSS drawn, not raster.
3. **Lexical word meanings** (B06) await a verified lexicon — the page discloses this and shows the governed tafsir instead.
4. **B12 prayer steps** are the legacy baseline dataset with review pending — disclosed on the page.
5. **B14 metal prices** are entered and dated by the visitor (no price feed integrated) — disclosed.
6. **B18 Türkçe translation** is offered by the reference but not provided by the QuranEnc source — disclosed on the page.
7. No CI/deployment verification was performed beyond local checks/tests/build.
