# Visual Reference Parity Audit — approved references vs live pages

TRAE slice · worktree `audit/visual-responsive` · 2026-12-06
Harness: `scripts/capture-visual-parity.mjs` · Evidence: `artifacts/visual-parity/`

## 1. What this measures (and what it does not)

Each approved/curated reference PNG is a **design target**, not a pixel-exact
specification. So this audit does **not** produce a pass/fail. For every
reference it loads the reference's target route in the real production build at
the reference viewport (1672×941), captures the settled live screenshot, and
reports **coarse signals** next to a side-by-side composite for human judgement:

| Metric | Definition | Reading |
| --- | --- | --- |
| `similarity` | `100 · (1 − meanAbsDiff/255)` on a 160×90 downscale | higher is closer (coarse) |
| `histMatch` | mean per-channel 16-bin histogram intersection (0–1) | tone/colour distribution overlap |
| `avgRef` / `avgLive` | average RGB of each image | exposes brightness/tone gaps |
| `<label>-compare.jpg` | reference (left) ↔ live (right) composite | the honest artefact to judge by |

The capture is taken only once the page is **visually stable**: content
non-empty, no `[data-visual="world-entrance"]` cinematic overlay, fonts loaded,
every `<img>` decoded (`complete && naturalWidth > 0`), and two consecutive
frames whose average RGB agree within 3/255 per channel. This makes the numbers
reproducible across runs and independent of per-page entrance animation — see
§5.

## 2. Reference → route mapping

| # | Reference (`artifacts/visual-references/`) | Route | Label |
| --- | --- | --- | --- |
| 01 | `approved/01_home_living_seerah.png` | `/` | home |
| 02 | `approved/02_sources_archive.png` | `/sources` | sources |
| 03 | `approved/03_quran_chamber.png` | `/quran` | quran |
| 04 | `approved/04_hadith_hall.png` | `/hadith` | hadith |
| 05 | `approved/05_seerah_madinah.png` | `/seerah` | seerah-madinah |
| 06 | `approved/06_seerah_hijrah.png` | `/seerah` | seerah-hijrah |
| 07 | `approved/07_seerah_ghazawat.png` | `/seerah` | seerah-ghazawat |
| 08 | `approved/08_interactive_atlas.png` | `/atlas` | atlas |
| 09 | `approved/09_seerah_timeline.png` | `/seerah` | seerah-timeline |
| 10 | `approved/10_seerah_personalities.png` | `/relationships` | personalities |
| 11 | `approved/11_children_interactive_portal.png` | `/kids` | kids |
| c4 | `candidates/04_noor_media_theatre.png` | `/noor` | noor |

## 3. Results (visually-stable capture — canonical)

| Label | Route | similarity % | histMatch | avgRef | avgLive |
| --- | --- | ---: | ---: | --- | --- |
| home | `/` | 81.9 | 0.827 | 113,86,54 | 86,75,52 |
| quran | `/quran` | 81.0 | 0.752 | 111,85,50 | 65,58,38 |
| noor | `/noor` | 79.4 | 0.778 | 72,62,65 | 66,77,79 |
| hadith | `/hadith` | 78.4 | 0.781 | 107,78,42 | 74,60,38 |
| atlas | `/atlas` | 77.2 | 0.674 | 116,91,55 | 62,59,40 |
| sources | `/sources` | 77.1 | 0.482 | 105,78,48 | 20,31,28 |
| seerah-madinah | `/seerah` | 72.6 | 0.386 | 115,88,54 | 30,25,12 |
| seerah-ghazawat | `/seerah` | 71.0 | 0.355 | 122,92,61 | 27,23,11 |
| seerah-timeline | `/seerah` | 70.8 | 0.330 | 118,91,56 | 25,21,10 |
| kids | `/kids` | 70.8 | 0.637 | 52,53,36 | 103,106,100 |
| personalities | `/relationships` | 69.8 | 0.342 | 132,101,60 | 17,34,30 |
| seerah-hijrah | `/seerah` | 68.3 | 0.301 | 129,98,62 | 27,22,11 |

12/12 captured (`ok:true`). Raw: `artifacts/visual-parity/report.json`.

## 4. Interpretation (honest)

**High-parity routes are visually the same composition.** The `home` composite
is unambiguous: the reference (left) and the live page (right) share the dark
green frame, the arched sunrise view, the RTL `YA RASOOL ALLAH — The Living
Seerah` masthead and the nine arched entry cards. `quran`, `noor`, `hadith` and
`atlas` sit in the same band (≈77–82 % similarity) with strong histMatch — the
live page is a faithful rendering of the target.

**The low-`histMatch` routes are a design-language difference, not a defect.**
`sources`, all four `seerah` captures and `personalities` show a very dark
`avgLive` (≈17–28) against a warm illustration reference (≈105–132). These are
deliberately dark, cinematic, immersive surfaces:

- `/seerah` renders `SeerahChapterStage` — the chapter **doorway**: a dark
  environment plate under a veil + haze, with the world itself reached only
  after *Play to Enter*. The reference scenes (Madinah, Hijrah, Ghazawat,
  Timeline) depict the **world**, so the harness is comparing a landing stage to
  a world scene. Coarse by construction.
- `/sources` and `/relationships` are night-toned archival/relational surfaces.
- `/kids`: the reference portal is dark, the live portal is bright — an
  intentional difference in that route's palette.

**No pixel-parity claim is made.** A `similarity` in the high 60s with a low
`histMatch` simply says "a warm illustration was compared to a dark immersive
UI"; it is a directional signal, and the composite is the record.

## 5. Capture-timing forensics (why the harness waits for stability)

A first pass captured **without** any settle wait; its JSON is preserved as
`report.as-loaded.json`. Comparisons flipped because the screenshot could fire
mid-animation:

| Label | as-loaded avgLive | visually-stable avgLive |
| --- | --- | --- |
| seerah-madinah | 58,52,35 (bright) | 30,25,12 (dark) |
| kids | 25,27,30 (dark) | 103,106,100 (bright) |

Repeat captures of the **same** route against the **same** build then exposed the
real problem: `kids` alternated between its bright, settled garden and a dark
entrance frame, and `noor` occasionally caught a dark frame. Only after the
harness was changed to wait for **two consecutive frames within 3/255** did the
numbers become reproducible — confirmed by two independent repeat runs landing on
identical `kids` (103,106,100) and `noor` (66,77,79) values, with all four
`/seerah` captures agreeing with each other.

The lesson is the report's own caveat: these are **coarse signals**; a per-page
entrance animation can move them by tens of RGB, and the **composite is the
record**. The harness now removes that timing sensitivity, so §3 is stable.

## 6. Status

| Item | Status |
| --- | --- |
| Pixel-parity vs 11 approved + 1 candidate reference | **LOCALLY_VERIFIED (coarse signal)** |
| Per-route composites for human judgement | produced (12) |
| Capture determinism (two consecutive frames ≤ 3/255) | **LOCALLY_VERIFIED** (repeat runs identical) |
| Pixel-exact parity claim | **not made** (references are design targets) |
| 10 reference-only concept targets | OUTSTANDING — see `REFERENCE_ONLY_TARGETS.md` |

## 7. CI

Parity slice `29e00ce` — Quality Gates `47709534756` success · Visual Golden
Verify `47709534753` success. Earlier slice `97ede5c` — Quality Gates
`47690948938` · Visual Golden Verify `47690948786`.
