# Implementation Notes — 002-entrance-blueprint (Route /)

Source: DoorSimulation3D.tsx, DoorSimulation3D.module.css, HomePage.tsx, SplashCeremony.tsx, three-runtime.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System
- Camera: `new THREE.PerspectiveCamera(42, aspect, 0.1, 60)`
- Position: `(0, 1.68, 4.35)` — eye level 1.68m, 4.35m back from wall
- LookAt: `(0, 1.72, WALL_Z)` where `WALL_Z = -2.65`
- Door hinge pivot: `(-DOOR_WIDTH/2, 0, WALL_Z + 0.3)` = `(-1.1, 0, -2.35)`
- Door open angle: `1.92` radians (~110°), closed = 0
- Door geometry: `DOOR_WIDTH = 2.2`, `DOOR_HEIGHT = 3.5`, `ARCH_RADIUS = 1.1`
- Thickness: door leaf depth 0.16, wall depth 0.38, threshold Box(3.1, 0.14, 1.25)
- Carpet: Plane(3.4, 8.5) at `(0, 0.012, 0.4)`, repeat(1,3)
- Coordinate convention: Y up, Z into scene (negative = away), camera at positive Z looking toward negative Z

## Texture / LOD Policy
Graphics tier resolved by `detectGraphicsTier()` in three-runtime.ts:
- low: pixelRatio 1, 30fps, shadows off, dust count 48
- balanced: pixelRatio 1.25, 45fps, shadows off, dust count 90
- high: pixelRatio 1.5, 60fps, PCFShadowMap on, dust count 140
- Shadows only when `motion === 'full' && graphicsTier === 'high'`
- Reduced motion: pixelRatio forced to 1, single discrete frame, no camera drift, instant door transitions

Procedural textures (CanvasTexture, all 512px base):
- wood: seededRandom(19), gradient #24170c→#3d2915→#2c1c0f→#1a1008, 220 grain lines + 18 knots
- stone: seededRandom(47), 128px cell 4×4 grid, speckles
- carpet: #0a2b22 fill, gold (#212) border strokes, 8-point motifs every 86px, repeat(1,3)
- plaster: seededRandom(83), #1b2019 with 1600 speckles

Materials:
- woodMaterial: map wood, color 0x9a7448, roughness 0.58, metalness 0.12
- darkWoodMaterial: map wood, color 0x4a3622, roughness 0.66, metalness 0.08
- goldMaterial: color 0xd4a017, roughness 0.26, metalness 0.9, emissive 0x6b4500, emissiveIntensity 0.5
- wallMaterial: map plaster, color 0x59604f, roughness 0.94, metalness 0.02
- stoneMaterial: map stone, color 0x5c6157, roughness 0.83, metalness 0.04

## Collision / Interaction
- No physics colliders exist — interaction is purely DOM button + phase state machine
- DoorPhase: `light` → (2300ms) `door` → (handleOpen/Enter) `opening` → (1650ms) `exiting` → (730ms) `entered` → component unmounts (returns null)
- `handleOpen()`: plays creak sound, sets phase "opening", schedules threshold() at 1450ms
- `handleSkip()`: sets phase "exiting", schedules onEntered/cancel at 620ms
- Escape key: phase → exiting (any phase except entered)
- Enter key: only in "light" phase → "door"
- primaryButton disabled unless phase === "door"
- WebGL fallback: 2D CSS illustration (.fallbackFrame/border-radius 52% 52% 0 0 / 34% 34% 0 0, .fallbackLeaf rotateY 0→-106deg, .fallbackGlow opacity 0→1)
- Audio: ThresholdAudio (chime/creak/threshold), soundOn toggle persisted to localStorage key "yra-door-sound-v1"

## Fallbacks / Graceful Degradation
1. WebGL context lost → `webglFailed = true`, DOM fallback illustration renders instead of canvas
2. Reduced motion (`prefers-reduced-motion: reduce`): all CSS transitions/animations disabled, fallbackLeaf transition 1ms, Three.js renders single frame
3. Low graphics tier: dust 48, pixelRatio 1, no shadows, 30fps cap
4. localStorage unavailable: soundOn defaults true, toggle silently fails, door still works
5. SplashCeremony reduced motion: onDone at 350ms (skips full 4700ms ceremony)

## Acceptance Criteria (implementation agent)
- [ ] Route "/" renders VisualHomePage inside VisualInstitutionShell + Suspense
- [ ] DoorSimulation3D mounts when active, phase starts "light" (or "entered" if inactive)
- [ ] Three.js canvas renders inside .canvasHost with camera at (0,1.68,4.35), lookAt (0,1.72,-2.65)
- [ ] Door opens on handleOpen: hinge rotates 0→1.92rad, glow opacity 0→0.9, innerLight intensity 0.6→26.6
- [ ] Phase transitions: light→door (2300ms), opening→exiting (1650ms), exiting→entered (730ms)
- [ ] Escape → exiting, Enter (light) → door
- [ ] WebGL fallback shows CSS door illustration when context lost
- [ ] Reduced motion disables all animations and drift
- [ ] RTL dir="ar" on hero section, Arabic labels from source
- [ ] Mobile: max-width 700px and max-height 620px media queries active
- [ ] No depiction of any person, no fabricated sacred text

## Risks
- `effective-motion.ts`, `worlds.ts`, `art.ts`, `useInstitution`, `reading-progress.ts` referenced but not inspected in this phase — verify paths exist before implementation
- Three.js context loss on low-end mobile devices triggers fallback; implementation must test fallback path
- Door audio requires user gesture (AudioContext) — first interaction may be silent until resumed
- `worldPlateForWing("home").plate` used in HomePage inspire section — verify asset exists
- `art.sceneThreshold` hero background image — verify asset exists and is appropriately licensed
- 50 verified prior references must not be overwritten; NVIDIA outputs are internal evaluation only

## Assets Required for Production (independently authored / licensed)
- sceneThreshold hero background (art.ts)
- bookStack continue-row image (art.ts)
- Wing plate images for 9 gateways (worlds.ts)
- All NVIDIA trial outputs (including 001-entrance-visual.jpg) are INTERNAL EVALUATION ONLY — not for production
