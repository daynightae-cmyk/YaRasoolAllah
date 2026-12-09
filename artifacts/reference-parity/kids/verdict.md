# REF-05 — Kids world reference parity verdict

**Date:** 2026-12-09 · **Route:** `/kids` · **Surface:** `data-kids-reference="REF-05"`

## Reference pin

| Field | Value |
|---|---|
| Approved reference | `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png` |
| Size | 1672 × 941 |
| SHA-256 | `db6a92410c285efe37b1e65e5ba6510eb75e5b084556d4bece741af967ad8dc2` |
| Checked in test | `scripts/kids-page-composition.test.ts` recomputes the hash from the committed file |

The reference is **not** used as a page background. The live surface is DOM + CSS over
clean art tiles (hero band, sky column, sidebar medallions, eight icon panels, four
feature illustrations, carpet). Every navigation item, arcade portal, feature card,
dock medallion and progress value is a live element.

## Captures (real browser, Playwright, dev server)

| Viewport / locale | File |
|---|---|
| 1672×941 · AR | `12-ar-1672x941.png` |
| 1672×941 · EN | `12-en-1672x941.png` |
| 1440×1000 · AR | `12-ar-1440x1000.png` |
| 390×844 · AR | `12-ar-390x844.png` |
| 390×844 · EN | `12-en-390x844.png` |
| Full scroll · AR | `12-ar-1672x941-full.png` |
| Browser metrics | `12-metrics.json` |
| Interaction audit | `interactions.json` |

Comparison artifacts: `12-diff/side-by-side.png`, `12-diff/overlay.png`,
`12-diff/diff.png`, plus matched slot crops in `12-diff/crops/`.
Raw pixel delta at luma > 24: **47.0%** of the frame. That figure is dominated by the
photographic hero and by intentional content differences (live 0% progress instead of
the painted 72%, real feature copy, real metadata). It is a diff measurement, **not** a
parity percentage.

## Measured geometry — reference vs build

| Slot | Reference (px) | Build (px) | Delta |
|---|---|---|---|
| Top bar | 0, 0, 1672 × 66 | 0, 0, 1672 × 66 | exact |
| Kids sidebar | 0, 66, 175 × 875 | 0, 66, 175 × 875 | exact |
| Journey card | 1314, 95, 334 × 146 | 1309, 95, 345 × 140 | x −5 (0.3%), h −6 |
| Arcade row | 266, 504, 1245 × 122 | 258, 502, 1246 × 128 | x −8 (0.5%), y −2 |
| Adventure card | 300, 646, 468 × 124 | 292, 646, 473 × 124 | x −8, w +5 |
| Weekly card | 1290, 646, 257 × 124 | 1282, 646, 260 × 124 | x −8, w +3 |
| Dock group | 505, 780, 600 × 150 | 505, 780, 600 × 150 (layout) | exact |

All measured slot positions are inside the ±2% gate. Card counts are 8 arcade + 4
feature + 5 dock; navigation is 7 top items + 10 sidebar items, matching the reference
inventory.

## What matches

- 66px top bar, 175px sidebar, 1497px content column; hero starts after the sidebar.
- Eight arched arcade portals with per-portal band colours and a real destination or
  in-page action; four feature cards; five-medallion dock with the raised primary.
- Painted hero (title, children, robot, speech bubble) as clean art; no composed
  screenshot. `Anees3D` is mounted as a live orb over the painted robot and opens
  `PlatformAssistant`; the avatar opens the learner profile/achievements.
- Real progress from local state: 0/45 in the capture because this browser had no
  reading history. The painted 72% is covered by the live journey card and never
  printed; the composition test forbids `72%` in TSX/CSS.
- The carpet asset's painted dock medallions and labels are blurred out of the tile;
  only the live dock controls read.
- Side bloom starts after the last arcade label, so no baked arcade copy leaks into
  the right ornament.

## What is approximated (open)

- The reference is a photoreal 3D render; the rebuild uses CSS gold frames, glass
  panels, gradients and vector ornament. The **materials do not yet match at
  photoreal level**: wood grain, metallic highlights and painted foliage are
  simplified. This is recorded as a refinement item, not hidden.
- The journey card interior is deliberately sparser than the reference until a child
  earns progress (honest 0%); its ornaments are CSS, not the painted sign.
- EN keeps the Arabic hero artwork (approved art is language-fixed); chrome, labels,
  cards and dock switch to English. A small honest content-language chip floats over
  the surface instead of pushing the measured composition down.

## Functional evidence (`interactions.json`)

| Check | Result |
|---|---|
| Anees click → assistant dialog | pass |
| Learning Games → quiz dialog | pass |
| Creative Activities → craft tool dialog | pass |
| Start learning → governed shelf in view | pass |
| `/quran`, `/kids/library`, `/seerah`, `/character`, `/audio`, `/seerah/world?…` | HTTP 200 |
| Dock controls | 5 live elements (4 buttons + 1 link) |
| Console errors during the audit | none |

## Verdict

- **Composition parity:** PASS — all measured slots inside ±2%, full reference inventory.
- **Interaction parity:** PASS — every portal and dock entry opens a real surface.
- **Material parity:** OPEN — CSS reconstruction approximates the render; further art
  direction is required before claiming a photoreal match.
- **Honesty gates:** PASS — no fabricated progress, no full-reference background, no
  baked controls visible.

Stage 1 is therefore **compositionally closed and functionally verified**, with material
refinement explicitly deferred. This file is the only basis on which `/kids` may be
described as reference-aligned; it must not be described as pixel-identical.
