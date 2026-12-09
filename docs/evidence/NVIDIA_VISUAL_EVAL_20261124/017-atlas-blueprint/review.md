# Review: 017-atlas-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic from source code, closes with </svg>
- component-map.json: valid JSON, 12 component entries, asset inventory, boundary map, unresolved refs flagged, atlas node positions listed, living campaign details listed
- implementation-notes.md: complete with camera/coordinates, geometry, materials, lighting, LivingTerrainTheatre furnishings, view state, data model, keyboard, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, materials, and view logic cross-checked against actual source files:

**living-atlas.ts verified values:**
- LIVING_CAMPAIGNS: 4 campaigns (بدر, أحد, الخندق, فتح مكة) ✓ (lines 114-645)
- CERTAINTY_LABEL: named-place/approximate/disputed/schematic ✓ (lines 78-83)
- WEATHER_LABEL: 8 weather states ✓ (lines 85-94)
- Marker kinds: terrain/water/camp/pass/maqam-nur/place ✓ (line 8)
- Certainty: named-place/approximate/disputed/schematic ✓ (line 7)
- maqam() helper: creates maqam-nur markers with schematic certainty ✓ (lines 96-112)
- x/y layout slots 0-100, NOT geographic coordinates ✓ (comment line 3)
- Markers have id, labelAr, x, y, kind, certainty, descriptionAr, source ✓ (lines 26-35)
- Phases have id, titleAr, bodyAr, weather, hourLabel, activeMarkerIds, witness, source ✓ (lines 37-46)
- Overlays have id, d, labelAr, labelAt, kind (ridge/wadi/harrah/trench/basin), certainty ✓ (lines 48-55)

**atlas.ts verified values:**
- ATLAS_NODES built from SLOTS (9 positions) ✓ (lines 33-85)
- Certainty always "schematic" ✓ (line 78)
- ATLAS_FILTERS: all/battles/journey ✓ (lines 96-100)
- filterNodes filters by battleMention/journeyMention ✓ (lines 102-106)

**AtlasPage.tsx verified values:**
- mode: theatre | places ✓ (line 142)
- campaignId, phaseIndex, markerId, zoom, showOverlays, showMarkers, listMode, observer3D ✓ (lines 143-151)
- placeFilter, placeId, immersivePlaceId ✓ (lines 152-154)
- zoom range 1→1.7 ✓ (lines 694-701)
- HIJAZ_PLATE / ATLAS_WORLD_PLATE ✓ (lines 70-71)
- StagePortal with body-level fixed layer ✓ (lines 98-136)
- Audio: synthesized desert wind bed + open/close chime ✓ (lines 179-309)
- Immersive place view with parallax CSS vars ✓ (lines 157-157, 1067-1191)
- Era rail with 4000ms playback ✓ (lines 419-434)
- Keyboard: ArrowLeft/Right cycle phases ✓ (lines 378-403)

**InteriorScene3D / interior-engine / three-runtime verified:**
- Same as jobs 008-009 — shared shell verified previously ✓

**Not-in-source flagged (not fabricated)**
Atlas-specific not-in-source items to be added in job 018: source text rendering in 3D geometry, WebXR, full corpus download, audio source playback, edition comparison UI, offline registry cache, haptic feedback.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 018-atlas-interaction.
