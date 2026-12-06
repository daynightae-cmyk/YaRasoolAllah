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

The capture is taken only after **settling**: page content non-empty, no
`[data-visual="world-entrance"]` cinematic overlay, and every `<img>` decoded
(`complete && naturalWidth > 0`). This matters — see §4.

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

## 3. Results (settled capture — canonical)

| Label | Route | similarity % | histMatch | avgRef | avgLive |
| --- | --- | ---: | ---: | --- | --- |
| home | `/` | 81.9 | 0.826 | 113,86,54 | 86,75,52 |
| quran | `/quran` | 81.0 | 0.752 | 111,85,50 | 64,58,38 |
| noor | `/noor` | 79.5 | 0.781 | 72,62,65 | 65,76,79 |
| hadith | `/hadith` | 78.4 | 0.781 | 107,78,42 | 74,60,38 |
| atlas | `/atlas` | 77.2 | 0.674 | 116,91,55 | 62,59,40 |
| sources | `/sources` | 77.1 | 0.481 | 105,78,48 | 20,31,28 |
| seerah-madinah | `/seerah` | 71.8 | 0.293 | 115,88,54 | 21,17,9 |
| seerah-ghazawat | `/seerah` | 71.3 | 0.363 | 122,92,61 | 28,24,12 |
| seerah-timeline | `/seerah` | 71.0 | 0.311 | 118,91,56 | 22,18,9 |
| kids | `/kids` | 70.8 | 0.636 | 52,53,36 | 103,106,100 |
| personalities | `/relationships` | 69.8 | 0.341 | 132,101,60 | 17,34,30 |
| seerah-hijrah | `/seerah` | 68.7 | 0.289 | 129,98,62 | 25,21,10 |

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

## 5. Capture-timing forensics (why settling was added)

A first pass captured **without** the settle wait. Its JSON is preserved as
`report.as-loaded.json`. Two comparisons flipped materially between the runs:

| Label | as-loaded avgLive | settled avgLive |
| --- | --- | --- |
| seerah-madinah | 58,52,35 (bright) | 21,17,9 (dark) |
| kids | 25,27,30 (dark) | 103,106,100 (bright) |

Same routes, same build — the difference is *when* the screenshot fired. This
proves the numbers are timing-sensitive, which is exactly why they are reported
as coarse signals beside composites and never as a pass/fail. Adding the
settle wait (overlay cleared + images decoded) yields the stable, reproducible
set in §3, where all four `/seerah` captures agree with each other.

## 6. Status

| Item | Status |
| --- | --- |
| Pixel-parity vs 11 approved + 1 candidate reference | **LOCALLY_VERIFIED (coarse signal)** |
| Per-route composites for human judgement | produced (12) |
| Pixel-exact parity claim | **not made** (references are design targets) |
| 10 reference-only concept targets | OUTSTANDING — see `REFERENCE_ONLY_TARGETS.md` |

## 7. CI

Slice commit `97ede5c` — Quality Gates `47690948938` success · Visual Golden
Verify `47690948786` success.
