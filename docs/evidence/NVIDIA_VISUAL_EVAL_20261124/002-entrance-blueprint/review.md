# Review: 002-entrance-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic (no image-model-generated text)
- component-map.json: valid JSON, 12 component entries, asset inventory, boundary map, unresolved refs flagged
- implementation-notes.md: complete with camera/coordinates, texture/LOD, collision, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, timings, and material values cross-checked against actual source files:

**Verified observed values:**
- Camera: PerspectiveCamera(42, 1, 0.1, 60), pos(0, 1.68, 4.35), lookAt(0, 1.72, WALL_Z=-2.65) ✓
- DOOR_WIDTH=2.2, DOOR_HEIGHT=3.5, ARCH_RADIUS=1.1, WALL_Z=-2.65 ✓
- Door open angle 1.92 rad, ease exp(-delta*3.2) ✓
- Materials: woodMaterial (0x9a7448, r0.58, m0.12), darkWoodMaterial (0x4a3622), goldMaterial (0xd4a017, r0.26, m0.9, emissive 0x6b4500), wallMaterial (0x59604f), stoneMaterial (0x5c6157) ✓
- Geometry: floor Plane(30,30), carpet Plane(3.4,8.5) pos(0,0.012,0.4), threshold Box(3.1,0.14,1.25), wall Extrude depth 0.38, archFrame Torus(R+0.13,0.13), bands Box(1.94,0.032,0.02) at y=0.82/1.62/2.42, stars starShape(0.3,0.13)&(0.17,0.075), handleRing Torus(0.105,0.018), handlePlate Cylinder(0.085,0.085,0.035), hinges Box(0.09,0.2,0.055) ✓
- Lights: ambient 0xfff4dc/0.3, key Directional 0xffe3b0/2.1 pos(3.5,5.4,4.2) shadows 1024², fill Point 0xffd39a/7/12/2 pos(0,3.2,2.2), inner Point 0xffe4ad/0.6/16/2 pos(0,2.15,WALL_Z-1.4) ✓
- Dust: 48/90/140 tier-scaled, size 0.018, additive ✓
- DoorPhase: light→door(2300ms)→opening→exiting(1650ms)→entered(730ms) ✓
- CSS: overlay z-index 100000 bg #020607, nameBlock top clamp(4.8rem,12vh,8.5rem), doorPrompt bottom clamp(5.5rem,13vh,9.5rem), primaryButton gradient #f5e6b8→#e8c547→#c69412 border-radius 999px, fallbackFrame border-radius 52% 52% 0 0 / 34% 34% 0 0, fallbackLeaf rotateY 0→-106deg ✓
- Media queries: max-width 700px, max-height 620px, prefers-reduced-motion ✓
- SplashCeremony: skip 1300ms, hold 1800ms, exit 4700ms, finish 1350ms, reduced 350ms ✓
- ThreeRuntime: tiers low/balanced/high, pixelRatio 1/1.25/1.5, shadows only full+high ✓

## Unresolved references (flagged, not fabricated)
5 source files referenced in code but not yet inspected for this blueprint:
- effective-motion.ts, worlds.ts, art.ts, store.ts, reading-progress.ts
Marked "unresolved" in component-map.json — implementation agent must verify before coding.

## No NVIDIA call made
Per 00_START_HERE.md: "For SVG/Mermaid diagrams write accurate editable labels from code; image generation optional only for supporting art, not architecture facts." This blueprint is entirely locally authored from source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 003-entrance-interaction.
