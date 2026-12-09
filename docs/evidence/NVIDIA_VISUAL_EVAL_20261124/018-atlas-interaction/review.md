# Review: 018-atlas-interaction

## Format validation — PASS
- interaction.svg: valid SVG 1.1, viewBox 0 0 1500 900, role="img", aria-label, all labels deterministic from source code, closes with </svg>
- state-machine.json: valid JSON, complete state machine with entry flow, mode switching, campaign/phase/marker selection, zoom, immersive place, observer 3D, place filtering, aliases, not-in-source
- QA.md: test scenarios across 5 viewports (1672x941, 1440x900, 768x1024, 390x844, 360x800), implemented vs proposed table, media/auth safety

## Content verification against source code
All states, triggers, handlers, and values cross-checked:

**AtlasPage.tsx verified values:**
- initialPlace from URL ?place= → findAtlasNodeByQuery → placeId ✓ (lines 85-88, 141)
- mode: theatre | places · linkedPlace ? places : theatre ✓ (line 142)
- campaignId, phaseIndex, markerId, zoom, showOverlays, showMarkers, listMode, observer3D ✓ (lines 143-151)
- placeFilter, placeId, immersivePlaceId ✓ (lines 152-154)
- zoom range 1→1.7 · transform-origin = marker x/y% ✓ (lines 694-701, LivingTerrainTheatre.tsx lines 43-46)
- Era rail with 4000ms playback · reduced-motion disables ✓ (lines 419-434)
- Keyboard: ArrowLeft/Right cycle phases (theatre mode only) ✓ (lines 378-403)
- Escape closes immersive/stage ✓ (lines 381-389)
- StagePortal body-level fixed layer ✓ (lines 98-136)
- Audio: synthesized desert wind bed + open/close chime ✓ (lines 179-309)
- Immersive place view with parallax CSS vars ✓ (lines 334-343, 1067-1191)

**LivingTerrainTheatre.tsx verified values:**
- Markers: buttons with data-marker · aria-label = labelAr + certainty ✓ (lines 110-127)
- Maqam: arch icon · "بلا تجسيد" caption · non-maqam: pin icon · certainty short label ✓ (lines 108-124)
- Overlay SVG: viewBox="0 0 100 56.25" · ridge/wadi/harrah/trench/basin paths · labelAr painted inside SVG ✓ (lines 74-103)
- showOverlays / showMarkers toggles ✓ (lines 75, 104)

**living-atlas.ts verified values:**
- 4 campaigns: بدر / أحد / الخندق / فتح مكة ✓ (lines 114-645)
- CERTAINTY_LABEL: named-place/approximate/disputed/schematic ✓ (lines 78-83)
- WEATHER_LABEL: 8 weather states ✓ (lines 85-94)
- x/y layout slots 0-100, NOT geographic coordinates ✓ (comment line 3)

**atlas.ts verified values:**
- ATLAS_NODES: 9 fixed layout slots from seerah mentions ✓ (lines 33-85)
- Certainty always "schematic" ✓ (line 78)
- ATLAS_FILTERS: all/battles/journey ✓ (lines 96-100)
- filterNodes filters by battleMention/journeyMention ✓ (lines 102-106)

## Not-in-source flagged (not fabricated)
7 items listed as not in source — implementation agent must not implement these without separate approval.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 019-seerah-gateway-visual (next NVIDIA FLUX call after jobs 001-018; respect 15s minimum interval).
