# Delivery report — Daily wing worship tools (prayer guide · qibla compass · digital tasbih)

Date: 2026-12-03
Baseline: `454c520` (origin/main, PR #121 kids story garden)

## Scope

The daily wing's three tools are now real, governed, locally persistent surfaces:

- **Prayer guide** (`/prayer-guide`) — reads the governed legacy step dataset
  (`client/src/data/prayerGuideData.ts`) as-is, grouped by the four declared
  categories, with a local progress ring persisted to
  `yra-prayer-guide-progress-v1`. Progress only accepts ids that exist in the
  governed dataset, in dataset order; a forged or stale ledger cannot inflate
  the ring. Review status of the dataset is displayed honestly (pending).
- **Qibla compass** (`/qibla-compass`) — great-circle geometry only
  (`services/worship-tools.ts`: `normalizeDegrees`, `signedHeadingDelta`,
  `headingAlignment`). Device heading + GPS via browser permission flow when
  available; otherwise the user selects a governed city. The live compass is
  UNVERIFIED on this machine (no physical GPU sensor / GPS in the test
  environment); city-based bearing is verified at runtime.
- **Digital tasbih** (`/digital-tasbih`) — six common Arabic remembrances with
  short platform-authored English renderings (not published translations),
  session targets 33/99/100, diacritic-independent preset matching, an honest
  daily ledger (`sanitizeTasbihDay`) that survives a reload only for today and
  only for known presets, and no reward or acceptance figures.

## Files

- `client/src/visual-golden/services/worship-tools.ts` — pure contracts
- `client/src/visual-golden/pages/PrayerGuidePage.tsx` + `.module.css`
- `client/src/visual-golden/pages/QiblaCompassPage.tsx` + `.module.css`
- `client/src/visual-golden/pages/DigitalTasbihPage.tsx` + `.module.css`
- `client/src/App.tsx` — route wiring to the visual-golden pages
- `client/src/visual-golden/services/content-language.ts` — truthful
  content-language declarations for the three routes
- `scripts/worship-tools.test.ts` — 24 unit tests for the pure contracts
- `scripts/multilingual-closure.test.ts` — provenance pointer update
- `artifacts/phase2-worship/` — 13 runtime screenshots + `report.json`
- `docs/production-readiness/CONTENT_COMPLETION_LEDGER.md` — execution ledger

## Verification

- `npm run check` (tsc): PASS
- `npm run lint` (eslint): PASS
- `npm run test:p0`: 894 pass / 0 fail (includes the new worship-tools suite)
- `npm run build`: PASS (25.5 s)
- Runtime (Playwright, real browser): 3 routes × desktop 1440×900 + mobile
  390×844; `report.json` records overflow=0 on every viewport and real
  interactions: prayer progress 0→1 persists across reload; qibla bearing
  260.2° (Dubai) → 318.5° (Makkah) with city chip; tasbih count 0→3 with
  rounds/remaining math and localStorage persistence.

## UNVERIFIED items (stated honestly)

- Live device compass (GPS + sensor heading) — no physical hardware in the
  test environment. The city-selection path is the verified one.
- GPs permission flow in a real mobile browser (desktop Chrome exercised the
  permission API; grant/deny states handled in code).

No reward claims, no invented rulings, no fabricated review status anywhere in
the three surfaces.
