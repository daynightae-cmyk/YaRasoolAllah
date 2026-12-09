# Review: 001-entrance-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 320,444
- SHA-256: b86fd4a5a7b1cdfcb54c60f35d801e2ff8e38da5bb481e6fae0d478f2c6c2f51 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (01_home_living_seerah.png)
The generated image captures the core architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Monumental warm limestone entrance with arched stone portal — matches the approved home's stone arch motif
2. Carved wooden double doors with intricate geometric/arabesque carving — matches DoorSimulation3D carved walnut door with brass filigree
3. Brass/gold filigree inlays on door leaves and arch spandrel — matches the goldMaterial (0xd4a017) and brass sconces in DoorSimulation3D
4. Stone floor with central green carpet runner — matches carpetTexture (deep green #0a2b22 with gold pattern) and threshold stone
5. Date palms visible through left archway — matches the courtyard/terrain intent
6. Warm golden-hour light from above-left, volumetric dust/glow — matches DoorSimulation3D key/fill/inner lighting and ACESFilmic tone mapping
7. One clear centered eye-level camera, slight low angle — matches camera.position (0, 1.68, 4.35) lookAt (0, 1.72, WALL_Z)
8. Foreground carpet edge, midground arched doorway/doors, background courtyard with stone arcade — matches the three-layer composition specified

**Defects found:**
1. **Rendered text in-image (critical):** Large white Arabic calligraphy appears on the left side, plus smaller text below it and navigation-like labels on the bottom carpet. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered. This violates the text-region requirement and means text cannot be cleanly overlaid as DOM.
2. **Garbled Arabic text:** The rendered Arabic appears nonsensical/incorrect ("نسل أنشدن سريد محمد" and mixed Latin "YO RASOOL ALLAH"), which could be mistaken for fabricated sacred text or branding — both prohibited.
3. **No clean text regions:** Hero title, subtitle, description, and navigation label areas are occupied by baked-in text rather than empty for DOM overlay.

## Element-level differences vs approved reference (8+)
1. Approved has top navigation bar (Home, Library, Manuscripts, Interactive Atlas, Personalities, Research Tools) — generated has none (by design, clean regions requested but text rendered instead)
2. Approved has left sidebar navigation rail — generated has none
3. Approved has large central "يا رسول الله" calligraphy title — generated has garbled Arabic on left
4. Approved has "ابدأ الرحلة / Start the Journey" and "استكشف المحتوى / Explore the Content" buttons — generated has none
5. Approved has 9 bottom navigation wing cards (Library, Qur'an, Hadith, Madinah, Hijrah, Ghazawat, Atlas, Timeline, Personalities) — generated has none
6. Approved has open Qur'an on rehal stand in foreground — generated has none
7. Approved shows mosque with green dome through arch (Prophet's Mosque silhouette) — generated shows courtyard with palms and stone arcade
8. Approved has hanging lanterns, globes, potted plants, books/scrolls as decor — generated has wall sconces and door hardware only
9. Approved has complex patterned carpet — generated has simpler green carpet with gold border
10. Approved shows sunset sky with birds through arch — generated shows pale warm sky

## Protected functionality identified (from source code)
- DoorSimulation3D.tsx: DoorPhase state machine (light → door → opening → exiting → entered), Web Audio threshold sounds (chime/creak/threshold), Three.js scene with camera (0, 1.68, 4.35), key/fill/inner lights, dust particles, carpet texture, stone/plaster/wall materials, gold filigree, arched door geometry
- HomePage.tsx: 9 knowledge-wing gateways with RTL Arabic titles, hero search form, reading progress bar, daily verse, journey list — all DOM overlays that should sit on clean architectural regions
- SplashCeremony.tsx: entrance ceremony component (referenced but not inspected in detail)

## Mobile composition notes (390x844, 360x800)
- The centered arched doorway composition should reflow to portrait; the carpet foreground becomes a bottom band, doors scale to fit narrower width, text regions stack vertically for RTL Arabic
- Palm background elements may need cropping on narrow viewports

## Review status: REVIEWED (with documented defects)
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text is a defect. Implementation agent must treat text as DOM overlay, not image content. Do not use rendered text from this image as source copy.

## Next action
Update status.json to REVIEWED, then continue to job 002-entrance-blueprint (SVG/Mermaid architectural diagram from actual source code — locally authored, no image generation needed).
