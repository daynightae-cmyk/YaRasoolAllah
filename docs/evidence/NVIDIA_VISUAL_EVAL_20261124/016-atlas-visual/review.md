# Review: 016-atlas-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 256,651
- SHA-256: 22b8902ef92aae8d2829f1068aeea71557b702425e08998a564607be3821d361 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (06_atlas.png)
The generated image captures the core atlas architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Raised-relief atlas surface with topographic layers — matches LivingTerrainTheatre plate/living plate concept
2. Brass/gold marker pins on map surface — matches LivingTerrainTheatre marker pins with certainty labels
3. Brass compass on left desk edge — matches LivingTerrainTheatre study props (compass/magnifier)
4. Brass magnifying glass rim on right desk edge — matches LivingTerrainTheatre magnifier
5. Arched window opening to courtyard with mosque dome silhouette — matches LivingTerrainTheatre plate art intent
6. Parchment/cream topographic layers with green terrain regions — matches atlas topographic layer concept
7. One clear centered eye-level camera, slight low angle — matches LivingTerrainTheatre viewport composition
8. Warm brass lantern glow — matches LivingTerrainTheatre weather lighting intent
9. Dark walnut desk edge — matches LivingTerrainTheatre desk materials
10. Blank map pins without labels — correct per schematic marker intent

**Defects found:**
1. **Rendered text in-image (critical):** Large white Arabic title "أطلس إسلام ادم" at top center, subtitle lines below it, chip labels along the top row, campaign card labels in the bottom row, and legend key text at bottom right — all baked into the image. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered.
2. **Baked-in UI controls:** The top row of era/chip labels, bottom row campaign cards, and bottom-right legend key are rendered into the image rather than left as clean DOM regions for the actual AtlasPage components (era rail, place filter chips, campaign cards, lower deck, legend).
3. **No clean text regions:** Hero title, subtitle, description, era rail, place filter chips, campaign cards, lower deck cards, and legend key areas are all occupied by baked-in elements rather than empty for DOM overlay.

**Element-level differences vs approved reference (8+):**
1. Approved has top navigation bar — generated has none
2. Approved has left sidebar navigation rail — generated has none
3. Approved has large central "الأطلس التاريخي الإسلامي" calligraphy — generated has different Arabic title placement
4. Approved has era chip row with dates — generated has chip labels baked in different arrangement
5. Approved has campaign cards with dates — generated has campaign cards baked in bottom row
6. Approved has place filter chips — generated has filter chips baked in middle row
7. Approved has legend key bottom right — generated has legend baked in bottom right corner
8. Approved shows atlas from wider angle — generated is more focused on central desk
9. Approved map pins show certainty labels — generated shows blank pins (correct per schematic intent)

**Protected functionality identified (from source code):**
- AtlasPage.tsx: mode theatre/places, campaignId, phaseIndex, markerId, zoom, showOverlays, showMarkers, listMode, observer3D, placeFilter, placeId, immersivePlaceId; LivingTerrainTheatre props (plate, weather, overlays, markers, selectedId, activeIds); TerrainTheatre3D lazy; audio wind bed synthesized; immersive place view with parallax; era rail with playback; place filter chips; campaign cards; lower deck
- LivingTerrainTheatre.tsx: viewport, stage, plate image, grade, contours, weather, lantern, overlay SVG (trench/harrah/wadi/basin/ridge), markers with certainty, vignette; marker labelAr, certainty, kind, descriptionAr
- atlass-terrain.ts: atlasCampaignTerrain
- living-atlas.ts: LIVING_CAMPAIGNS, CERTAINTY_LABEL, WEATHER_LABEL, campaignById, AtlasMarker, OverlayPath, Weather
- atlas.ts: ATLAS_COUNTS, ATLAS_FILTERS, ATLAS_NODES, filterNodes, type AtlasFilter
- atlas-seerah.ts: atlasPlaceDatabaseHref, campaignChapterHref, campaignSeerahHref, findAtlasNodeByQuery, seerahEventForCampaign, seerahEventsForAtlasNode, seerahPlaceForAtlasNode
- No coordinates or fabricated place names — markers are schematic only

**Mobile composition notes (390x844, 360x800):**
- The centered map surface should reflow to portrait; map pins become side bands, desk edge scales as bottom band, text regions stack vertically for RTL Arabic
- Era rail should stack vertically on narrow viewports
- Campaign cards should reflow to vertical stack

**Review status: REVIEWED (with documented defects)**
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text and UI controls are defects. Implementation agent must treat text and controls as DOM overlay, not image content. Do not use rendered text from this image as source copy. Do not render coordinates or fabricated place names into the image.

**Next action**
Update status.json to REVIEWED, then continue to job 017-atlas-blueprint (locally authored SVG/Mermaid architectural diagram from source code — no image generation needed).
