# Implementation Notes — 017-atlas-blueprint (Route /atlas)

Source: AtlasPage.tsx, LivingTerrainTheatre.tsx, living-atlas.ts, atlas.ts, atlas-seerah.ts, atlas-terrain.ts, InteriorScene3D.tsx, interior-engine.ts, three-runtime.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System (InteriorScene3D + interior-engine)
- Camera: `new THREE.PerspectiveCamera(60, aspect, 0.1, 90)` (observer theatre only; LivingTerrainTheatre uses CSS scale transform, no Three.js camera)
- Station-anchored: eye = node.position, lookAt = node.lookAt
- Zoom range: 1 → 1.7 (setZoom clamps: `Math.min(1.7, +(value + 0.15).toFixed(2))` in, `Math.max(1, +(value - 0.15).toFixed(2))` out, reset to 1)
- Origin: `selected.x% selected.y%` layout slot (NOT geographic coordinates)
- Coordinate convention: ALL x/y values are illustration layout slots (0-100 percent), explicitly NOT geographic coordinates. living-atlas.ts: "All x/y values are illustration layout slots, never geographic coordinates."
- Drag-look: yaw unconstrained, pitch clamped [-1.1, 1.1], no free flight through walls
- Node travel: easeInOut t²(3-2t), walking bob sin(kπ)·0.22, duration 1.5s
- Reduced motion: instant jump, discrete frames, no eased travel
- ROOM = 13 (half-extent, walls at ±13), WALL_H = 6.4
- Fog: Fog(ink, 20, 46), ink default #050d0c

## Scene Geometry (interior-engine buildInteriorRoom — observer theatre only)
- Floor: PlaneGeometry(ROOM*2, ROOM*2, 40, 40), rotation.x=-π/2, vertexColors checker pattern
- Walls: BoxGeometry slabs at ±ROOM (back/left/right/front), ceiling Box(ROOM*2, 0.4, ROOM*2)
- Gold trim: BoxGeometry around wall top edges WALL_H-0.7
- Ceiling beams (if enabled): BoxGeometry at z=[-8,-3,2,7], wood material
- Colonnade: CylinderGeometry(0.42,0.5,4.4,12) columns, Box base/cap, pointedArchGeometry(5,2.3,0.5,0.42) arches at z=[-5.5,-0.5,4.5]
- Mihrab: pointedArchGeometry(4.6,5.4,0.6,0.55) gold frame at back wall, CylinderGeometry(1.55,1.55,4.2,16,1,true,0,π) niche, PlaneGeometry(2.6,3.6) glow
- Entrance arch: pointedArchGeometry(4.2,5,0.6,0.5) at front wall, dark door plane
- Mashrabiya window: pointedArchGeometry(4.2,4.9,0.35,0.4) frame on left wall, wood lattice bars (verticals/horizontals/diagonals), PlaneGeometry(3.6,4.2) glow, ConeGeometry(2.6,10) light shaft
- Lanterns: CylinderGeometry(0.26,0.34,0.72,8) body + ConeGeometry(0.3,0.3,8) cap

## LivingTerrainTheatre Geometry (DOM + SVG, NOT Three.js)
- Viewport div with stage div inside; stage uses `transform: scale(${zoom})`, `transform-origin: ${selected.x}% ${selected.y}%`
- Plate image: campaign.plate (living-atlas.ts) or art plate fallback
- Grade overlay + contours div + weather sheet div
- Lantern div positioned at selected marker x/y% (aria-hidden)
- Overlay SVG: viewBox="0 0 100 56.25", preserveAspectRatio="xMidYMid slice", aria-hidden. Contains ridge/wadi/harrah/trench/basin paths with `d` and labelAr text painted inside SVG text elements (EXCEPTION: text IS painted here, unlike other components). showOverlays toggle controls visibility.
- Markers: buttons with data-marker, type=button, aria-pressed, aria-label=`${labelAr} — ${CERTAINTY_LABEL[certainty]}`, style left/top = x%/y%. onClick → onSelect(marker.id). Maqam markers use arch span, others use pin span. Caption shows labelAr + certainty short label.
- Vignette div + grade div
- Marker pins are DOM buttons, NOT Three.js meshes

## LIVING_CAMPAIGNS (living-atlas.ts)
4 campaigns, each with phases, markers, overlays:

### 1. بدر (Badr) — id: "badr"
- dateAr: رمضان ٢ هـ · locationAr: بدر بين مكة والمدينة
- mapTypeLabel: مخطط تضاريسي تعليمي — ليس خريطة مساحية
- distanceNote: لا يوجد مقياس مسافة أو ادعاء GPS في هذه اللوحة.
- confidenceLabel: تقريبي للمواضع التفصيلية
- sources: ["القرآن الكريم", "سيرة ابن هشام", "كتب المغازي"]
- Markers: badr-wadi (بطن الوادي, x:52,y:49, terrain, named-place), badr-wells (آبار بدر, x:44,y:60, water, approximate), badr-near-bank (العدوة الدنيا, x:30,y:63, terrain, approximate), badr-far-bank (العدوة القصوى, x:74,y:39, terrain, approximate), badr-maqam (مقام القيادة, x:35,y:41, maqam-nur, schematic)
- Overlays: badr-ridge (تلال محيطة), badr-floor (قاع الوادي)
- Phases: badr-water (الماء والمكان, rain-afterglow, ليل إلى فجر), badr-criterion (يوم الفرقان, clear-dawn, صباح), badr-context (قراءة المكان, clear-dawn, بعد الحدث)

### 2. أحد (Uhud) — id: "uhud"
- dateAr: شوال ٣ هـ · locationAr: جبل أحد شمال المدينة
- Markers: uhud-ridge (جبل أحد, x:54,y:23, terrain, named-place), uhud-archers (جبل الرماة, x:41,y:52, terrain, approximate), uhud-field (جهة السهل, x:62,y:66, terrain, schematic), uhud-maqam (مقام السرد, x:51,y:44, maqam-nur, schematic)
- Overlays: uhud-wall (جدار الجبل), uhud-wadi (جهة الوادي)
- Phases: uhud-wall (الجبل كحماية, dust-afternoon), uhud-turn (تغيّر السياق, granite-shadow), uhud-context (الجبل بعد الحدث, granite-shadow)

### 3. الخندق (Al-Khandaq) — id: "khandaq"
- dateAr: شوال ٥ هـ · locationAr: الجهة الشمالية للمدينة
- plate: /visual-golden/art/desert-trail.webp
- Markers: khandaq-harrah (الحرّة, x:18,y:49, terrain, named-place), khandaq-trench (الخندق, x:50,y:42, terrain, approximate), khandaq-sala (جبل سلع, x:58,y:68, terrain, named-place), khandaq-north (الجهة الشمالية, x:52,y:18, camp, schematic), khandaq-maqam (مقام الدعاء, x:56,y:64, maqam-nur, schematic)
- Overlays: khandaq-east/west (حرّة, harrah), khandaq-cut (قطع الخندق, trench)
- Phases: khandaq-dig (قطع في الأرض, frost-wind), khandaq-hold (المرابطة, frost-wind), khandaq-wind (الريح, night-gale)

### 4. فتح مكة (Conquest of Mecca) — id: "fath"
- dateAr: رمضان ٨ هـ · locationAr: مكة في وادٍ بين الجبال
- Markers: fath-basin (بطن الوادي, x:50,y:58, place, named-place), fath-east (المرتفعات الشرقية, x:78,y:36, terrain, schematic), fath-west (المرتفعات الغربية, x:22,y:34, terrain, schematic), fath-pass (جهة الممر, x:48,y:26, pass, approximate), fath-maqam (مقام التواضع, x:46,y:30, maqam-nur, schematic)
- Overlays: fath-ring (حلقة الجبال, ridge), fath-floor (بطن الوادي, basin)
- Phases: fath-safety (ليل الأمان, lamps-approach), fath-pass-phase (الممر, lamps-approach), fath-dawn (فجر الحق, amnesty-dawn)

## ATLAS_NODES (atlas.ts)
9 fixed layout slots from seerah chapter mentions:
- مكة المكرمة (44,78) · المدينة المنورة (48,50) · بدر (34,60) · جبل أحد (52,42) · غار حراء (56,82) · غار ثور (38,84) · قباء (54,56) · الأبواء (40,68) · جبل الصفا (48,74)
- All certainty: "schematic". layout x/y are fixed illustration positions, NOT coordinates.
- chapterGroups grouped by bookNameAr (from seerahData timeline events)
- battleMention / journeyMention flags for filters

## ATLAS_FILTERS (atlas.ts)
- all: كل المواضع التخطيطية
- battles: مواضع الغزوات (filterNodes filters by battleMention)
- journey: مواضع الرحلة (filterNodes filters by journeyMention)
- PAGE_SIZE = 10 (SourcesPage-style pagination pattern if applied)

## Witness kinds (living-atlas.ts)
- "quran" → قرآ · "hadith" → حديث · "sira" → سيرة
- Witness: { kind, arabic, cite }
- Example:badrcriterion witness: يَوْمَ الْفُرْقَانِ يَوْمَ الْتَقَى الْجَمْعَانِ · الأنفال ٤١

## Certainty labels (living-atlas.ts)
- named-place: معلم مسمّى — موضعه على اللوحة تخطيطي
- approximate: تقريبي — لا يصلح للقياس
- disputed: مختلف في تحديده
- schematic: تخطيطي تعليمي

## Weather labels (living-atlas.ts)
- rain-afterglow: فجر بعد مطر · clear-dawn: صباح هادئ · dust-afternoon: ظهيرة جبلية · granite-shadow: ظل الجبل · frost-wind: برد الحفر · night-gale: ريح ليلية · lamps-approach: ليل الاقتراب · amnesty-dawn: فجر ساكن

## View State (AtlasPage.tsx)
Modes: theatre | places
- theatre: LivingTerrainTheatre with campaign phases, markers, overlays, zoom
- places: LivingTerrainTheatre with ATLAS_NODES place markers, place filter
- immersive: full-screen glass dialog with HIJAZ_PLATE, parallax CSS vars, dust particles, synthesized wind audio
- Auto-exit: Escape closes immersive; Escape closes stage-expanded
- Keyboard: ArrowLeft/Right cycle phases (theatre mode only); Home/End not bound here; Escape closes immersive/stage

## Audio (AtlasPage.tsx)
- ensureAudio(): Web Audio synthesized desert wind bed (brown noise looped through lowpass filter with LFO wandering 420Hz ±160Hz) + open/close chime (660→990Hz sine open, 520→390Hz triangle close)
- playPlaceChime(open): open/close chime
- setWind(on): wind gain target 0.055/0
- AudioContext created lazily, closed on unmount
- No external audio files

## Data (atlas-seerah.ts — not inspected)
- atlasPlaceDatabaseHref, campaignChapterHref, campaignSeerahHref, findAtlasNodeByQuery, seerahEventForCampaign, seerahEventsForAtlasNode, seerahPlaceForAtlasNode
- Not inspected — mark unresolved if path missing

## Data (atlas-terrain.ts — not inspected)
- atlasCampaignTerrain(campaign) → TerrainTheatre3D scene config
- Not inspected — mark unresolved if path missing

## Keyboard (InteriorScene3D scene surface only — observer theatre)
- ArrowLeft/Right → goTo(nodeIndex±1) · Home → node 0 · End → last node · Escape → onExit()
- Overlay keys pass through (buttons, inputs handle their own)

## Fallbacks / Graceful Degradation
1. WebGL context lost → ThreeRuntime fallback → onUnavailable → observerFailed → observer3D=false
2. Reduced motion: era playing disabled · instant node jumps · discrete frames · no parallax drift · no easing
3. Terrain terrain load failure → observerFailed state · observer3D=false
4. localStorage unavailable: not used in atlas (no persistence)
5. Immersive place unavailable: HIJAZ_PLATE still renders · immersive dialog shows
6. Source text never in 3D geometry — DOM overlay carries all governed text
7. No coordinates: all x/y are layout slots, explicitly documented as schematic

## Acceptance Criteria
- [ ] Route '/atlas' renders AtlasPage inside VisualInstitutionShell + Suspense
- [ ] Theatre mode: LivingTerrainTheatre renders with campaign plate, markers, overlays
- [ ] Places mode: ATLAS_NODES markers render with layout x/y positions
- [ ] Campaign selection: 4 campaigns switch theatre content
- [ ] Phase selection: 3 phases per campaign change weather/markers/witness
- [ ] Marker selection: click marker → setMarkerId → origin shifts to marker position
- [ ] Zoom: 1→1.7 with transform-origin at selected marker
- [ ] Zoom controls: zoom in/out/reset buttons
- [ ] Era rail: 10 Seerah eras with playback (4000ms interval, disabled under reduced-motion)
- [ ] Place filter: all/battles/journey filters ATLAS_NODES
- [ ] Immersive place: ?place= or marker click → full-screen dialog with parallax
- [ ] Immersive close: Escape / X button → setImmersivePlaceId(null)
- [ ] Stage expansion: button expands theatre to body-level fixed layer via StagePortal
- [ ] WebGL fallback: observer3D=false → observerFailed · fallback UI
- [ ] Reduced motion: era playing disabled · instant jumps · no parallax
- [ ] RTL dir='ar' on all Arabic text regions
- [ ] No coordinates or place names painted into geometry — all text in DOM overlay (except overlay SVG labelAr text, which is an existing code exception)
- [ ] Blank map pins — no text painted on pins
- [ ] No depiction of any person, no fabricated sacred text

## Risks
- Overlay SVG labelAr text IS painted inside SVG (existing code exception to DOM-only rule) — implementation agent should be aware this is a pre-existing pattern, not a new design decision
- All x/y are layout slots, not coordinates — must never be treated as GPS or measurement
- Campaign sources are bibliographic (القرآن الكريم, صحيح البخاري, etc.) — must not be presented as local corpus size
- 50 verified prior references must not be overwritten; NVIDIA outputs internal evaluation only
- WebGL failure on low-end mobile → observer unavailable, DOM fallback must work
- Arabic fonts (Amiri, Traditional Arabic, Noto Naskh, Cairo) must be available for RTL text

## Assets Required for Production
- HIJAZ_PLATE /visual-golden/art/atlas-hero.webp — AtlasPage hero + immersive plate
- ATLAS_WORLD_PLATE /visual-golden/art/worlds/atlas.webp — AtlasPage PageHero image
- campaign.plate per campaign (living-atlas.ts) — LivingTerrainTheatre plate
- FEATURED_CAMPAIGNS plates — AtlasPage lower deck featured cards
- All NVIDIA trial outputs (including 016-atlas-visual.jpg) are INTERNAL EVALUATION ONLY — not for production
