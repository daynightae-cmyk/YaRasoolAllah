# Implementation Notes — 011-hadith-blueprint (Routes /hadith, /sunnah)

Source: HadithPage.tsx, HadithArchive3D.tsx, InteriorScene3D.tsx, interior-engine.ts, interior-scenes.ts, three-runtime.ts, hadith.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System (InteriorScene3D + interior-engine)
- Camera: `new THREE.PerspectiveCamera(60, aspect, 0.1, 90)`
- Station-anchored: eye = node.position, lookAt = node.lookAt
- Nodes (hadith-archive scene, seed=1402):
  - entrance: pos [0, 1.7, 10.5], lookAt [0, 1.3, -3]
  - study-desk: pos [0, 1.62, 0.6], lookAt [0, 1.05, -3.2]
  - collection-wall: pos [-7.4, 1.7, -1.2], lookAt [-12.6, 2.4, -2.2]
  - verification-corner: pos [7.4, 1.7, -6.4], lookAt [2, 2.2, -12.4]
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

## Sanctuary Furnishings (HadithArchive3D.furnishArchive)
- Study rug: PlaneGeometry(7.4, 5.6), rotation.x=-π/2, pos(0, 0.02, -2.6), emeraldMat
- Gold edging: thin addSlab slabs on all four sides, pos y=0.035
- Scholar's desk: DESK={x:0, z:-3.2, w:4.6, d:2.2, h:0.98}
  - Top: addSlab(woodMat, 0, 0.98, -3.2, 4.6, 0.14, 2.2)
  - Gold apron: addSlab(goldMat, 0, 0.88, -3.2, 4.66, 0.05, 2.26)
  - 4 legs: addSlab(woodMat, ±(4.6/2-0.22), 0.44, -3.2±(2.2/2-0.2), 0.22, 0.88, 0.22)
  - Emerald writing pad: addSlab(emeraldMat, 0, 1.06, -3.05, 2.6, 0.02, 1.4)
- Rehal: BoxGeometry(1.7, 0.1, 0.5) ×2 crossed (rotation.z ±0.6), pos(0, 1.4, -3.55), woodMat
- Manuscript pages: BoxGeometry(0.78, 0.05, 1.05) ivory #e8d9b0 ×2, pos(±0.41, 1.76, -3.55), rotation.z=±(-0.18), castShadow
- Cover: BoxGeometry(1.72, 0.06, 1.16) emerald, pos(0, 1.7, -3.55)
- NO TEXT on mushaf — hadith text stays in DOM overlay
- Inkwell: CylinderGeometry(0.14, 0.18, 0.22, 10) gold, pos(1.35, 1.18, -3.3)
- Quill: ConeGeometry(0.05, 0.9, 6) ivory, pos(1.42, 1.6, -3.36), rotation.z=-0.5
- Magnifier: TorusGeometry(0.24, 0.035, 8, 28) gold ring + CircleGeometry(0.22) glass #bcd8d2 opacity 0.35 + Cylinder handle wood, pos(-1.5, 1.1, -2.8)
- Scroll: CylinderGeometry(0.09, 0.09, 1.1, 12) #e2cfa0, rotation.z=π/2, rotation.y=0.3, pos(1.5, 1.16, -2.55)
- Wax seal: CylinderGeometry(0.11, 0.11, 0.04, 12) #8a1f24, pos(1.28, 1.18, -2.48)
- Tufted chair: chairZ = DESK.z - 1.7 = -4.9
  - Seat frame: addSlab(woodMat, 0, 0.52, -4.9, 1.3, 0.14, 1.1)
  - Cushion: addSlab(emeraldMat, 0, 0.62, -4.9, 1.2, 0.12, 1.0)
  - Back frame: addSlab(woodMat, 0, 1.45, -5.45, 1.3, 1.8, 0.14)
  - Tufted back: addSlab(emeraldMat, 0, 1.45, -5.37, 1.14, 1.6, 0.08)
  - 4 legs: addSlab(woodMat, ±0.58, 0.26, -4.9, 0.12, 0.52, 0.12) ×2 (front/back)
  - Gold finials: SphereGeometry(0.09, 10, 8) at (±0.62, 2.42, -5.45)
  - Tufting studs: SphereGeometry(0.03, 6, 5) gold, 4 rows × 3 cols at x=-0.35+col*0.35, y=0.95+row*0.38, z=-5.32
- Binding walls: BoxGeometry(0.55, 0.1, 15) woodMat, 5 shelves at y=[0.9,1.95,2.95,3.95,4.95], pos(±(ROOM-0.62), 0.9+s*1.05, -1.5), both sides
- Books: InstancedMesh BoxGeometry(0.36, 1, 0.17), count = 5 × perShelf × 2 where perShelf=40(low)/72(balanced/high) → 400/720 total
  - Book palette: 7 colors ["#1d4a3c","#5a3d22","#7a1f24","#274156","#8a6a10","#3c2f4a","#20303a"] random per book
  - Height: 0.6 + random()*0.34, z: -8.6 + i*0.2 + (random()-0.5)*0.02
  - Random rotation: x=(random()-0.5)*0.05, z=(random()-0.5)*0.05

## Materials (interior-engine)
- wallMat: config.wall (#122421 for hadith-archive), roughness 0.92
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
- ambient: HemisphereLight(#2e4438, floorC, 0.5)
- bounce: PointLight(#ffb45e, 0.85, 30, 1.8), pos(0, 3.4, 7.5)
- Dust motes: 60(low)/130(others), Points, size 0.035, additive, drift y
- Flicker (full motion): 1 + sin(elapsed*2.3+phase) * 0.035

## View State (HadithPage)
Modes: collection browsing / record reading / archive (optional 3D)
Entry: initialHadithSelection from URL ?sample or ?collection → LOCAL_SAMPLES[0] / collectionId "all"
Archive: ?archive=1 → archiveOpen=true → HadithArchive3D mounts inside Suspense
Archive unavailable: onUnavailable → archiveFailed=true, archiveOpen=false, DOM record surface only
Record card: always mounted, dir='rtl', lang='ar', shows matn, gradeAr, narratorAr, hadithNumber, bookNameAr
Actions: toggleBookmark (localStorage BOOKMARK_KEY='hadith-sample-bookmarks-v1'), copyMatn (clipboard via buildHadithShareText), copyLink (buildHadithDeepLink), saveRecordNote (addNote via institution store)
URL sync: ?sample={active.id}&collection={active.collectionId} on every change
recordReadingProgress(id:`hadith:${active.id}`, surface:'hadith', path:`/hadith?sample=...`, titleAr:'دار الحديث', titleEn:'Hadith Hall', location with book name and hadith number, unit 'سجلًا'/'records')

## Data (hadith.ts)
- COLLECTIONS: bibliographic collections with totalHadithCount (published counts, NOT local corpus size)
- HADITH_COUNTS: aggregate counts
- LOCAL_SAMPLES: local registry records with id, collectionId, bookNameAr, gradeAr, narratorAr, hadithNumber
- narratorCount: distinct narrators from LOCAL_SAMPLES
- bibliographicTotal: sum of COLLECTIONS[].totalHadithCount
- chapterGroups: local records grouped by bookNameAr with count and firstId
- feedFilter: 'all' | 'sahih' (gradeAr.includes('صحيح')) | 'saved' (bookmarks)
- searchSamples(q, collectionId): local text search
- getCollection(id): collection metadata
- getHadithCorpusStatus(signal): provider status
- buildHadithDeepLink(id, collectionId): deep link URL
- buildHadithShareText(sample, collectionNameAr): share text with grading attribution

## Keyboard (InteriorScene3D scene surface only)
- ArrowLeft → goTo(nodeIndex+1), ArrowRight → goTo(nodeIndex-1)
- Home → goTo(0), End → goTo(last), Escape → onExit()
- Overlay keys pass through (buttons, inputs handle their own)

## Fallbacks / Graceful Degradation
1. WebGL context lost → ThreeRuntime fallback → onUnavailable → archiveFailed → DOM record surface
2. Reduced motion: instant node jumps, discrete frames, lamp/playback snap, no drag-look easing
3. Corpus provider failure: error message, browsing still works
4. localStorage unavailable: bookmarks in-memory only, silent fail
5. Archive not available: normal record browsing only, archiveEnter button hidden
6. Hadith text never in 3D geometry — DOM overlay carries all governed text

## Acceptance Criteria
- [ ] Route '/hadith' renders HadithPage inside VisualInstitutionShell + Suspense
- [ ] Collection browsing: COLLECTIONS cards, chapterGroups rail, search, feedFilter
- [ ] Record card: matn, gradeAr, narratorAr, hadithNumber, bookNameAr in DOM (RTL)
- [ ] Archive3D mounts when ?archive=1, Three.js interior renders with camera at node positions
- [ ] Drag-look works on canvas, pitch clamped, no free flight
- [ ] Node travel via beacon click or Arrow keys, eased animation with walking bob
- [ ] Reduced motion: instant jumps, no eased travel, discrete frames
- [ ] Lamp toggle drives real Three.js lighting (lampLight intensity, glow emissive)
- [ ] Blank manuscript — NO hadith text in geometry/textures, all text in DOM overlay
- [ ] Bookmarks persist to localStorage 'hadith-sample-bookmarks-v1'
- [ ] copyMatn/copyLink to clipboard
- [ ] saveRecordNote via institution store addNote
- [ ] recordReadingProgress(surface:'hadith') on record view
- [ ] RTL dir='ar' on record card and Arabic regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] WebGL fallback → DOM record surface
- [ ] Not-in-source items not implemented
- [ ] Hadith text never in 3D geometry

## Assets Required for Production
- COLLECTION_ART images: art.books, art.bookStack, art.mushaf, art.lanternGlow, art.archesNight, art.mushafOpen (client/src/visual-golden/mock/art.ts)
- worldPlateForWing('hadith').plate — PageHero image (client/src/visual-golden/lib/institution/worlds.ts)
- All NVIDIA trial outputs (including 010-hadith-visual.jpg) are INTERNAL EVALUATION ONLY — not for production

## Risks
- COLLECTIONS bibliographic counts must not be presented as local corpus size — honest ledger distinction
- narratorCount from LOCAL_SAMPLES distinct narrators — must match registry
- LOCAL_SAMPLES are development samples marked as such — grading attribution must be preserved
- WebGL failure on low-end mobile → archive unavailable, DOM fallback must work
- 50 verified prior references must not be overwritten; NVIDIA outputs internal evaluation only
- Arabic fonts (Amiri, Traditional Arabic, Noto Naskh, Cairo) must be available for RTL text
