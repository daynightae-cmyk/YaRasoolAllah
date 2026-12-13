# Seerah Living-Engine Rebuild — Engineering Report

Branch: `feat/seerah-living-rebuild-20261212` (from clean `main` `6654aa3b…`)
Status: implemented, uncommitted, not merged or deployed
Reference baseline: `YRA_REFERENCE_PACK/01_PRIMARY_UI/07_seerah.png` + `03_IMMERSIVE_SEERAH/`

---

## Scope

Rebuild the `/seerah` hub as a fixed one-viewport living composition and extend the existing
`/seerah/world?scene=` route with `?stop=` state to surface ten immersive journey stops through the
real Three.js living-world engine. No duplicate engine, no duplicate scenes, no invented historical
claims.

## Changed / new files

### New
- `client/src/visual-golden/services/seerah-live.ts` — 10-stage registry (`SEERAH_LIVE_STAGES`),
  presentation/mood/guidance/mode per stage, `liveStageHref`/`liveStageReadingHref`, fail-loud at
  module load if a journey stop lacks a stage mapping.
- `client/src/visual-golden/components/seerah/world/world-presentation.ts` — non-mutating scene
  presentation override (`WorldPresentation`, `applyWorldPresentation`, exposure, frozen hour).
- `client/src/visual-golden/components/seerah/SeerahStopStage.tsx` + `.module.css` — cinematic stop
  host around the real `LivingSeerahWorld`: 10-stop rail, editorial panel, 6-card stop deck,
  stage arrows/dots, proximity hotspot wired to the real interaction prompt, fullscreen, mute,
  disclosure, RTL, reduced motion.
- `client/public/visual-golden/art/worlds/seerah/journey-band.webp` — generated clean environment
  plate (desert road at dawn, no figures/UI) for the journey band background.

### Modified
- `client/src/visual-golden/components/seerah/world/LivingSeerahWorld.tsx` — presentation prop,
  `renderChrome` slot (`WorldChromeContext`), `hideDisclosure`/`hideEntrance`, `stageId`,
  exposure override, `data-stage`/`data-worldStage`/`data-worldExposure` evidence attributes.
- `client/src/visual-golden/pages/SeerahPage.tsx` — fixed-viewport hub (hero + ledger, chapter rail,
  journey band with live-stage nodes, 4-column chapter detail, explore rail), portaled journey/
  passport/chapter dialogs, canonical URL effect, local read ledger, measured `--hub-header-h`.
- `client/src/visual-golden/pages/SeerahPage.module.css` — hub layout + preserved `.passport*`
  block (consumed by `SeerahTravelPassport` inside the passport dialog).
- `client/src/visual-golden/pages/SeerahWorldPage.tsx` — `?stop=` branch portals `SeerahStopStage`.
- `client/src/visual-golden/components/seerah/SeerahJourneyTheatre.tsx` + `.module.css` — deep
  center-crop transform on plates so only environment art shows; reduced-motion keeps base crop.
- `scripts/seerah-page-composition.test.ts` — composition + stage-honesty assertions (updated for
  measured `--hub-header-h` variable).

---

## Scene mapping (10 stops → existing scenes/viewpoints)

Every stop binds to an **existing** living-world scene and authored vantage point, resolved against
the real registries (`getWorldScene`, `resolveWorldViewpoint`). No scene id, viewpoint id, or chapter
id is invented.

| # | Stop (id) | Scene | Viewpoint | Mode | Frozen hour | Chapter link |
|---|-----------|-------|-----------|------|-------------|--------------|
| 1 | Makkah before the mission (`makkah-before-islam`) | `makkah-dwellings` | `landmark` | story | 6.6 (dawn) | `birth-and-upbringing` |
| 2 | Cave of Hira (`hira`) | `hira-cave` | `landmark` | story | 4.1 (night) | `prophethood-beginning` · `first-revelation` |
| 3 | Hijrah night (`hijrah-night`) | `makkah-lanes` | `road` | story | 22.4 (night) | `hijra-to-madinah` |
| 4 | Hijrah desert (`hijrah-desert`) | `hijrah-road` | `road` | story | 12.4 (midday) | `hijra-to-madinah` |
| 5 | Hijrah overview (`hijrah-overview`) | `hijrah-road` | `entry` | story | 17.1 (sunset) | `hijra-to-madinah` |
| 6 | Madinah walk (`madinah-walk`) | `madinah-walk` | `courtyard` | story | 8.2 (morning) | `madinah-years` |
| 7 | Badr (`badr`) | `badr-valley` | `landmark` | story | 17.6 (afternoon) | `badr` |
| 8 | Badr timeline (`badr-timeline`) | `badr-valley` | `landscape` | timeline | 10.6 (morning) | `badr` · ghazawat list |
| 9 | Conquest of Makkah (`fath-makkah`) | `makkah-fath` | `landmark` | story | 19.6 (night) | `fath-makkah` |
| 10 | Cave of Thawr (`hijrah-thawr`) | `hira-cave` | `landscape` | story | 21.6 (night) | `hijra-to-madinah` |

Environment clock is frozen (`environment.frozen: true`) per stop so night stays night and day stays
day. Each stop overrides sky/fog/sun/ground/exposure for a distinct mood.

## Journey path geometry

Stops run **right → left** (stop 01 at x = 95%) to match Arabic reading order. The SVG spans
viewBox `0 0 100 100` so node percentages align with path coordinates; each node y =
`50 + sin(index · 1.18 + 0.6) · 13`. Nodes are measured to stay inside the journey band at
1672×941, 1440×900, 1024×768 and 390×844.

## Religious-safety boundaries (honored)

- No depiction of the Prophet ﷺ, prophets, angels, companions, sacred figures, combatants, crowds,
  or human NPCs anywhere in the hub chrome or stage chrome.
- No sacred-event dramatisation (revelation, hijrah departure, combat, conquest). All environments
  are place/terrain only.
- Static WebP/GLB plates are environment art; no figurative actors are introduced by stage chrome.
- Every stop and the hub carry an Arabic illustrative-reconstruction disclosure:
  `بيئة توضيحية — ليست تصويرًا تاريخيًا` ("illustrative environment — not a historical depiction").

## Asset provenance

All hub and stage plates are existing committed WebP assets under
`client/public/visual-golden/art/worlds/seerah/` (1536×864 each), reused without modification:
`makkah-before-islam`, `hijrah-overview`, `badr`, `badr-timeline`, `madinah-walk`,
`fath-makkah`, `hira`, `hijrah-night`, `hijrah-desert`, `hijrah-thawr`, plus the shared
`seerah.webp` hero plate. The only newly generated asset is `journey-band.webp` (1536×864), a clean
environment matte (desert road at dawn, no figures, no baked UI) produced for the journey band
background.

## Honesty disclosures (required, shipped)

### 1. Static GLBs / no animated horse

Seven living-world GLBs were inspected at load time: `animations: 0`, `skins: 0`. They are static
environment geometry — no rigged gait exists. The horse is **not** claimed to walk, trot, or gallop.
Any movement in a stop comes from the living-world camera/controls and ambient systems only, not
from animated models. This was verified against `WorldSceneRegistry` GLB metadata.

### 2. `hijrah-thawr` reuses `hira-cave` geometry

Stop 10 (`hijrah-thawr`) binds to the **same authored scene** `hira-cave` as stop 2 (`hira`), but
from a different authored vantage (`landscape` vs `landmark`), at a different frozen hour (21.6 vs
4.1), with its own night palette and an explicit Arabic disclosure stating the massif is reused and
the location is approximate. No second cave geometry is generated and no claim is made that the
rendered massif surveys the actual Cave of Thawr.

### 3. Reused scenes need distinct viewpoint/hour + disclosure

`makkah-lanes` serves both `hijrah-night` (`road`, 22.4) — and `hijrah-road` serves both
`hijrah-overview` (`entry`, 17.1) and `hijrah-desert` (`road`, 12.4) — and `badr-valley` serves both
`badr` (`landmark`, story) and `badr-timeline` (`landscape`, timeline). Each reuse is differentiated
by viewpoint, frozen hour, palette, and mode. No two stops share the same presentation.

### 4. No invented dates, quotes, or sources

`seerah-live.ts` carries an honesty contract: no scale, date, quote, or source is added. Dates that
appear (e.g. "السنة 13 من البعثة") come from the canonical journey data, not from the stage module.

## Verification

| Check | Result |
|-------|--------|
| `npx tsc --noEmit -p tsconfig.json` | clean |
| `scripts/seerah-page-composition.test.ts` | 15 / 15 pass |
| `npx eslint` (changed files) | 0 errors |
| `npm run build` (vite + esbuild) | success, 175 dist assets |
| Hub viewport fit (1672×941, 1440×900, 1024×768, 390×844) | `scrollHeight == innerHeight`, no page scroll, no console errors |
| Stage hira smoke (`/seerah/world?stop=hira`) | canvas 1600×900, title "غار حراء", disclosure present |
| All 10 stages resolve `getWorldScene` + `resolveWorldViewpoint` | confirmed via `seerah-live.ts` fail-loud mapping |

## Not shipped / deferred

- Audio: no real audio asset exists for the stops, so `world.onToggleMute` is wired but no sound
  plays (honored "sound only if real audio exists").
- Fullscreen: requested via `document.documentElement.requestFullscreen()`; blocked gracefully if
  the browser denies it.
- Animated horse / rigged gait: not available in the static GLB set; honestly disclosed above.

## Deployment note

Changes are uncommitted on `feat/seerah-living-rebuild-20261212`. Do **not** merge to `main` or
deploy to production without explicit owner approval. The Kids branch/PR #140 remains isolated.
