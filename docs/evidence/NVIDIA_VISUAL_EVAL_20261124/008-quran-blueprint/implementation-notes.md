# Implementation Notes — 008-quran-blueprint (Route /quran)

Source: QuranPage.tsx, Sanctuary3D.tsx, InteriorScene3D.tsx, interior-engine.ts, interior-scenes.ts, three-runtime.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System (InteriorScene3D + interior-engine)
- Camera: `new THREE.PerspectiveCamera(60, aspect, 0.1, 90)`
- Station-anchored: eye = node.position, lookAt = node.lookAt
- Nodes (quran-sanctuary scene, seed=1401):
  - entrance: pos [0, 1.7, 10.5], lookAt [0, 1.4, -3]
  - rehal: pos [0, 1.62, 1.6], lookAt [0, 1.15, -2.4]
  - light-window: pos [-7.6, 1.7, -3.4], lookAt [-12.6, 3.1, -3.4]
  - mihrab-corner: pos [7.2, 1.7, -6.6], lookAt [0, 2.6, -12.4]
- Drag-look: yaw unconstrained, pitch clamped [-1.1, 1.1], no free flight through walls
- Node travel: easeInOut t²(3-2t), walking bob sin(kπ)·0.22, duration 1.5s
- Reduced motion: instant jump, discrete frames, no eased travel
- ROOM = 13 (half-extent, walls at ±13), WALL_H = 6.4
- Fog: Fog(ink, 20, 46), ink default #050d0c

## Scene Geometry (interior-engine buildInteriorRoom)
- Floor: PlaneGeometry(ROOM*2, ROOM*2, 40, 40), rotation.x=-π/2, vertexColors checker pattern
- Walls: BoxGeometry slabs at ±ROOM (back/left/right/front), ceiling Box(ROOM*2, 0.4, ROOM*2)
- Gold trim: BoxGeometry around wall top edges WALL_H-0.7
- Ceiling beams (if enabled): BoxGeometry at z=[-8,-3,2,7], wood material
- Colonnade: CylinderGeometry(0.42,0.5,4.4,12) columns, Box base/cap, pointedArchGeometry(5,2.3,0.5,0.42) arches at z=[-5.5,-0.5,4.5]
- Mihrab: pointedArchGeometry(4.6,5.4,0.6,0.55) gold frame at back wall, CylinderGeometry(1.55,1.55,4.2,16,1,true,0,π) niche, PlaneGeometry(2.6,3.6) glow
- Entrance arch: pointedArchGeometry(4.2,5,0.6,0.5) at front wall, dark door plane
- Mashrabiya window: pointedArchGeometry(4.2,4.9,0.35,0.4) frame on left wall, wood lattice bars (verticals/horizontals/diagonals), PlaneGeometry(3.6,4.2) glow, ConeGeometry(2.6,10) light shaft
- Lanterns: CylinderGeometry(0.26,0.34,0.72,8) body + ConeGeometry(0.3,0.3,8) cap, positions: hanging(0,4.1,-2.4) + sconces ±(3.1,2.7,-ROOM+0.8) + floor ±(11.2,0.75,-9.2/4.6)

## Sanctuary Furnishings (Sanctuary3D.furnishSanctuary)
- Prayer rug: CircleGeometry(3.4, 48), rotation.x=-π/2, pos(0, 0.02, -2.4), emeraldMat
- Gold rings: RingGeometry radii 3.2 and 2.55, pos(0, 0.035, -2.4), goldMat
- Rehal: BoxGeometry(2.3, 0.14, 0.62) ×2 crossed (rotation.z ±0.62), pos(0, 0.62, -2.4), woodMat
- Stretcher: BoxGeometry(0.5, 0.1, 1.5), pos(0, 0.35, -2.4), woodMat
- Blank mushaf: BoxGeometry(2.15, 0.07, 1.5) emerald cover, pos(0, 1.12, -2.4), rotation.x=-0.12
- Pages: BoxGeometry(0.98, 0.06, 1.38) ivory ×2, pos(±0.52, 1.2, -2.4), rotation.z=±(-0.16), rotation.x=-0.12
- Spine: BoxGeometry(0.1, 0.09, 1.44) gold, pos(0, 1.17, -2.4), rotation.x=-0.12
- Book wall: BoxGeometry(0.5, 0.1, 10) shelves at y=[1.1,2.2,3.3,4.4], pos(ROOM-0.6, y, -2), woodMat
- Books: InstancedMesh BoxGeometry(0.34, 1, 0.16), count 120(low)/220(balanced/high), palette 6 colors, random heights 0.62-0.92, z range -6.7 to -4.4

## Materials (interior-engine)
- wallMat: config.wall (#0e2a26 for quran-sanctuary), roughness 0.92
- stoneMat: wallC.lerp(#cfc4a6, 0.55), roughness 0.85
- goldMat: config.accent (#d4a017), roughness 0.35, metalness 0.75, emissive accent×0.12
- woodMat: #5a3d22, roughness 0.8
- ivoryMat: #f3e9d2, roughness 0.7
- emeraldMat: #123f33, roughness 0.95
- glowMat: config.lantern (#ffb45e), emissiveIntensity 1.6
- windowGlowMat: #ffe6b8, emissive #ffdba0, emissiveIntensity 1.4

## Lighting (interior-engine)
- lampLight: PointLight(#ffb45e, 2.4, 24, 1.6), pos(0, 4.0, -2.4), shadows if enabled
- intensity driven by lampLevel: 2.4 * (0.12 + lampLevel * 0.88)
- windowSun: DirectionalLight(#ffdba0, 1.5), pos(-22, 7, -3.4), target(2, 0, -2)
- ambient: HemisphereLight(#2a4a42, floorC, 0.5)
- bounce: PointLight(#ffb45e, 0.85, 30, 1.8), pos(0, 3.4, 7.5)
- Dust motes: 60(low)/130(others), Points, size 0.035, additive, drift y
- Flicker (full motion): 1 + sin(elapsed*2.3+phase) * 0.035

## View State (QuranPage)
States: surah selection (1-114), ayah selection, tab (surah|marks), focus mode, lamp on/off, sanctuaryOpen, sanctuaryFailed, readingMode (mushaf|study), translation/tafsir/recitation loading states
Entry: initialQuranSelection from URL ?surah/?ayah or CONTINUE_KEY ({surah, ayah}) localStorage, default surah=1 ayah=1
Sanctuary: ?sanctuary=1 → showSanctuary → Sanctuary3D mounts inside Suspense
Sanctuary unavailable: onUnavailable → sanctuaryFailed=true, sanctuaryOpen=false, fallback to DOM reading surface
Reading surface: always mounted, visually hidden during sanctuary, audio continues

## Audio (QuranPage + quran-recitation)
- getQuranRecitations(surah, signal) → payload.reciters[]
- selectedReciterKey = '${id}:${moshafId}', preferredReciterKey persists in localStorage 'quran-listening-settings'
- Audio element: src=selectedReciter.streamUrl, preload='metadata', loop=audioRepeat
- Events: onPlay/onPause/onEnded/onError/onTimeUpdate/onLoadedMetadata
- Controls: play/pause, repeat, queue toggle, volume (0-1, step 0.05), seekBar
- Auto-advance: only on natural playback end (handleAudioEnded), never manual navigation
- MP3Quran.net provider, https filter, reciter choice honored only when available for surah

## Reading Progress / Data
- recordReadingProgress({id:`quran:${active}`, surface:'quran', path:`/quran?surah=${active}&ayah=${ayah}`, titleAr:'القرآن الكريم', titleEn:'Al-Qur'an', locationAr/En, completed:ayah, total:chapter.ayahCount, unitAr:'آية', unitEn:'verses'})
- Bookmarks: localStorage 'quran-bookmarks' (string[] of 'surah:ayah')
- Notes: localStorage 'quran-notes-v1' (Record<string, string>)
- Reading settings: localStorage 'quran-reading-settings-v1' (fontScale 0.9-1.35, lineHeight 1.8-2.8)
- Listening settings: localStorage 'quran-listening-settings-v1' (volume, repeat, reciterKey)
- URL synchronized with surah:ayah on every change

## Keyboard (InteriorScene3D scene surface only)
- ArrowLeft → goTo(nodeIndex+1), ArrowRight → goTo(nodeIndex-1)
- Home → goTo(0), End → goTo(last), Escape → onExit()
- Overlay keys pass through (buttons, inputs handle their own)

## Fallbacks / Graceful Degradation
1. WebGL context lost → ThreeRuntime fallback → onUnavailable → sanctuaryFailed → DOM reading surface
2. Reduced motion: instant node jumps, discrete frames, lamp/playback snap, no drag-look easing
3. Audio provider failure: error message, text/translation/tafsir still available
4. localStorage unavailable: defaults used, silent fail, reading still works
5. Sanctuary not available: normal reading surface only, sanctuaryEnter button hidden
6. Translation/tafsir errors: error message displayed, reading continues

## Acceptance Criteria
- [ ] Route '/quran' renders QuranPage inside VisualInstitutionShell + Suspense
- [ ] Sanctuary3D mounts when ?sanctuary=1, Three.js interior renders with camera at node positions
- [ ] Drag-look works on canvas, pitch clamped, no free flight
- [ ] Node travel via beacon click or Arrow keys, eased animation with walking bob
- [ ] Reduced motion: instant jumps, no eased travel, discrete frames
- [ ] Lamp toggle drives real Three.js lighting (lampLight intensity, glow emissive)
- [ ] Blank mushaf — NO Quran text in geometry/textures, all text in DOM overlay
- [ ] Audio player: play/pause, repeat, volume, seek, reciter selection from MP3Quran
- [ ] Auto-advance only on natural playback end, not manual navigation
- [ ] Bookmarks/notes persisted to localStorage, reading progress recorded
- [ ] RTL dir='ar' on verse reader sheet and Arabic text regions
- [ ] No depiction of any person, no fabricated sacred text

## Assets Required for Production
- art.kaaba — QuranPage player image
- worldPlateForWing('quran').plate — PageHero image
- MP3Quran.net streams — governed audio provider (external)
- QuranEnc.com — independent translation layer with republication terms (external)
- All NVIDIA trial outputs (including 007-quran-visual.jpg) are INTERNAL EVALUATION ONLY

## Risks
- 114 surahs with verse counts — chapter data must match registry exactly
- MP3Quran.net provider availability varies per surah — handle gracefully
- QuranEnc republication terms — verify before production use
- WebGL failure on low-end mobile → sanctuary unavailable, DOM fallback must work
- 50 verified prior references must not be overwritten; NVIDIA outputs internal evaluation only
- Arabic fonts (Amiri, Traditional Arabic, Noto Naskh, Cairo) must be available for canvas text in plaques
