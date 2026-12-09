# Kids REF-05 reference parity — evidence (2026-12-09)

Route: `/kids` · Approved reference: `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png`
(1672×941, SHA-256 `db6a9241…8dc2`) · Verdict: `artifacts/reference-parity/kids/verdict.md`

## Implemented

- Rebuilt the dashboard as live DOM/CSS over clean art crops:
  `client/src/visual-golden/components/reference/kids/KidsWorldScene.tsx`,
  `KidsWorldScene.module.css`, `layout.json`.
- Measured layout: 66px top bar, **175px** kids sidebar, hero 76.09% of the content
  column (1139px of 1497px), 8 arched arcade portals, 4 feature cards, 5-medallion dock,
  carpet band at 83.89%, journey card over the painted sign.
- Top bar: crown logo column, crest + brand + ﷺ, 7 nav items, search, notifications,
  avatar, language, theme, mobile menu.
- Real handlers: arcade and feature cards route to `/quran`, `/kids/library`, `/seerah`,
  `/character`, `/audio`, `/seerah/world` or open real in-page tools (quiz, craft,
  challenge); dock opens library/achievements and reveals the governed shelf.
- `Anees3D` mounted in the hero; opens `PlatformAssistant` via `yra:assistant-open`.
- Progress is measured from local state (`metrics.opened/total`, quiz sessions, crafts,
  streak). Capture shows 0% because the test browser had no history — the painted 72%
  is covered and must never be printed.
- The reference surface (`data-surface="reference"`) hides duplicate shell chrome and
  floats the content-language notice instead of shifting the measured composition.
- Asset rebuild tool: `scripts/build-kids-art.py`; captures: `scripts/capture-kids-parity.mjs`;
  comparison: `scripts/compare-kids-parity.py`; interaction audit:
  `scripts/verify-kids-interactions.mjs`.

## Verified

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | pass |
| ESLint (touched files) | `npx eslint client/src/visual-golden/components/reference/kids/KidsWorldScene.tsx client/src/visual-golden/pages/KidsPage.tsx` | pass |
| Composition contract | `npx tsx --test scripts/kids-page-composition.test.ts` | 13/13 pass |
| Interaction audit | `node scripts/verify-kids-interactions.mjs` | anees/games/craft/start pass; 6 routes HTTP 200; 0 console errors |
| Captures | `node scripts/capture-kids-parity.mjs 12 http://localhost:3000` | 1672 AR/EN, 1440 AR, 390 AR/EN, full |
| Comparison | `python scripts/compare-kids-parity.py <ref> 12-ar-1672x941.png 12-diff` | side-by-side/overlay/diff + slot crops |

Measured slot deltas are within ±2%; the only visible deltas are the journey card width
(+11px) and arcade x (−8px). Pixel diff 47% is reported in the verdict with its meaning;
it is not a parity claim.

## Deliberately not claimed

- Photoreal material parity: the reference is a 3D render; the rebuild uses CSS glass,
  gold frames and vector ornament. Wood grain, metallic specular and painted foliage
  remain approximations.
- English screenshots keep the approved Arabic hero art (art is language-fixed); the
  chrome/copy switch to English and the content-language notice is shown.
- No real user progress was fabricated to reproduce the reference's 72%.

## Reproduce

```bash
npm run dev
node scripts/capture-kids-parity.mjs 12 http://localhost:3000
python scripts/compare-kids-parity.py \
  docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png \
  artifacts/reference-parity/kids/12-ar-1672x941.png \
  artifacts/reference-parity/kids/12-diff
npx tsx --test scripts/kids-page-composition.test.ts
node scripts/verify-kids-interactions.mjs http://localhost:3000
```
