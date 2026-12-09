# Implementation Notes — 014-sources-tafsir-blueprint (Routes /sources, /tafsir)

Source: TafsirPage.tsx, SourcesPage.tsx, SourcesTreasury3D.tsx, InteriorScene3D.tsx, interior-engine.ts, interior-scenes.ts, three-runtime.ts, tafsir.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System (InteriorScene3D + interior-engine)
- Camera: `new THREE.PerspectiveCamera(60, aspect, 0.1, 90)`
- Station-anchored: eye = node.position, lookAt = node.lookAt
- Nodes (sources-treasury scene): defined in interior-scenes.ts sources-treasury config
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
- Lanterns: CylinderGeometry(0.26,0.34,0.72,8) body + ConeGeometry(0.3,0.3,8) cap

## Treasury Furnishings (SourcesTreasury3D.furnishTreasury)
- Card-catalog cabinet wall: CAB={x:-(ROOM-0.75), z:-1.6, w:1.1, d:12.4, h:4.4}
  - Carcass: addSlab(cabinetMat, CAB.x, CAB.h/2, CAB.z, CAB.w, CAB.h, CAB.d)
  - Gold cornice: addSlab(goldMat, CAB.x, CAB.h+0.06, CAB.z, CAB.w+0.12, 0.12, CAB.d+0.12)
  - Crown slab: addSlab(cabinetMat, CAB.x, 0.12, CAB.z, CAB.w+0.16, 0.24, CAB.d+0.16)
- Drawers: BoxGeometry(0.1, 0.5, 1.16), 8 cols × 7 rows = 56 instanced drawers
  - Drawer material: #6e4e2c, roughness 0.7
  - Position: faceX = CAB.x + CAB.w/2 + 0.02, y = 0.62 + row*0.56, z = CAB.z - CAB.d/2 + 0.85 + col*1.5 + jitter
  - Open slots: 8 and 15 → protrude 0.55, blank ivory sheets peek out
- Label plates: BoxGeometry(0.03, 0.24, 0.66), goldMat
- Ring pulls: TorusGeometry(0.07, 0.016, 6, 16), goldMat
- Blank documents: BoxGeometry(0.5, 0.015, 0.9), #e8d9b0, 4 sheets per open slot, NO TEXT
- Manuscript desk: DESK={x:0, z:-3.0, w:5.0, d:2.4, h:0.98}
  - Top: addSlab(woodMat, 0, 0.98, -3.0, 5.0, 0.14, 2.4)
  - Gold apron: addSlab(goldMat, 0, 0.88, -3.0, 5.06, 0.05, 2.46)
  - 4 legs: addSlab(woodMat, ±(5.0/2-0.24), 0.44, -3.0±(2.4/2-0.22), 0.24, 0.88, 0.24)
  - Emerald pad: addSlab(emeraldMat, 0, 1.06, -2.9, 3.2, 0.02, 1.6)
- Blank manuscript sheet: BoxGeometry(1.9, 0.02, 1.15), #e6d5a8, pos(-0.2, 1.09, -2.85), rotation.y=0.06
- End rolls: CylinderGeometry(0.09, 0.09, 1.2, 12) ×2, pos(±1.0 offset)
- Wax seal: CylinderGeometry(0.12, 0.13, 0.045, 14), #8a1f24
- Tassel: ConeGeometry(0.045, 0.22, 8), goldMat
- Brass stamp: base CylinderGeometry(0.13, 0.15, 0.06, 14) gold, handle CylinderGeometry(0.05, 0.08, 0.24, 10) #4a2c14, knob SphereGeometry(0.07)
- Magnifier: TorusGeometry(0.26, 0.035, 8, 28) gold ring, CircleGeometry(0.24) glass #bcd8d2 opacity 0.35, handle Cylinder
- Inkwell: CylinderGeometry(0.14, 0.18, 0.22, 10) gold
- Quill: ConeGeometry(0.05, 0.95, 6) #f3e9d2
- Stacked bindings: 3 books, palette ["#14453a","#5a3d22","#7a1f24"], decreasing width/depth
- Document bundle: bench addSlab wood at (4.6, 0.72, -4.4), rolls CylinderGeometry(0.08,0.08,0.95,10) ×3
- Verification shield:
  - Marble pedestal: addSlab(emeraldMat, 6.2, 0.5, -8.6, 1.5, 1.0, 1.0)
  - Gold trim: addSlab(goldMat, 6.2, 1.02, -8.6, 1.6, 0.06, 1.1)
  - Stone base: addSlab(stoneMat, 6.2, 0.06, -8.6, 1.7, 0.12, 1.2)
  - Glass slab: BoxGeometry(1.15, 1.35, 0.1), #9fd8c4 transparent opacity 0.22, emissive #2a6a52 intensity 0.35
  - Gold frame slabs around glass
  - Heraldic shield: ExtrudeGeometry custom Shape, gold #d4a017, roughness 0.3, metalness 0.7, emissive #8a6a10 intensity 0.5
  - Check mark: two gold BoxGeometry bars at angles
  - Laurel branches: SphereGeometry(0.045,6,5) gold, 7 leaves per side
  - shieldLight: PointLight(#ffd27a, 1.1, 7, 2)
- Armillary: stone pedestal (0.8,1.1,0.8), gold cap (0.9,0.05,0.9), 3 TorusGeometry(0.48,0.028,8,36) rings, axis CylinderGeometry(0.02,0.02,1.1,6)
- Cabinet lights: catalogLight PointLight(#ffc27a,1.6,11,1.7), catalogFill PointLight(#ffc27a,1.1,9,1.7), cornerLight PointLight(#ffc27a,1.2,12,1.7)
- Desk light: deskLight PointLight(#ffc27a,1.3,9,1.7)

## Materials (interior-engine)
- wallMat: config.wall (#0d2622 for sources-treasury), roughness 0.92
- stoneMat: wallC.lerp(#cfc4a6, 0.55), roughness 0.85
- goldMat: config.accent (#d4a017), roughness 0.35, metalness 0.75, emissive accent×0.12
- woodMat: #5a3d22, roughness 0.8
- ivoryMat: #f3e9d2, roughness 0.7
- emeraldMat: #123f33, roughness 0.95
- glowMat: config.lantern (#ffb45e), emissiveIntensity 1.6
- windowGlowMat: #ffe6b8, emissive #ffdba0, emissiveIntensity 1.4

## Lighting (interior-engine + treasury-specific)
- lampLight: PointLight(#ffb45e, 2.4, 24, 1.6), pos(0, 4.0, -2.4), shadows if enabled
- windowSun: DirectionalLight(#ffdba0, 1.5), pos(-22, 7, -3.4), target(2, 0, -2)
- ambient: HemisphereLight(#2c4a3e, floorC, 0.5)
- bounce: PointLight(#ffb45e, 0.85, 30, 1.8), pos(0, 3.4, 7.5)
- Treasury-specific:
  - shieldLight: PointLight(#ffd27a, 1.1, 7, 2), intensity = (0.25 + lampLevel*0.95) * breathe, breathe = 0.9 + sin(elapsed*0.8)*0.1
  - catalogLight: PointLight(#ffc27a, 1.6, 11, 1.7)
  - catalogFill: PointLight(#ffc27a, 1.1, 9, 1.7)
  - cornerLight: PointLight(#ffc27a, 1.2, 12, 1.7)
  - deskLight: PointLight(#ffc27a, 1.3, 9, 1.7)
- Dust motes: 60(low)/130(others), Points, size 0.035, additive, drift y
- Flicker (full motion): 1 + sin(elapsed*2.3+phase) * 0.035
- Lamp-driven: shieldLight, catalogLight, catalogFill, cornerLight, deskLight, slabMat.emissiveIntensity, shieldMat.emissiveIntensity all scale with lampLevel

## View State (TafsirPage + SourcesPage)
TafsirPage states: surah (default 2), ayah (default 255), src (default 0), tab (default 'تأمل'), notes, bookmarks, savedFlash, copied, loading, loadError, focus
SourcesPage states: provider registry state, rights ledger state, source registry state
Tafsir selection: selectAyah(value) clamps 1..currentChapter.ayahCount
Tafsir works: TAFSIR_WORKS[src], tabs render work.titleAr
activeTafsir fields: work.titleAr, work.authorAr, isReadable, eligibleVersionCount, bibliographicStatus, scholarlyReviewStatus, readerPath, versions[versionId, sourceUrl, openitiUri]
Bibliographic honesty: 'القراءة الداخلية تخص نسخة OpenITI المؤهلة لهذا العمل فقط؛ لا تُثبت مصدرًا علميًا أو محققًا أو طبعة نقدية.'
Edition review: 'مراجعة الطبعة: غير مثبتة'
Key words: 'معاني المفردات الموثقة غير مربوطة بعد بمصدر معتمد في هذا الإصدار — لا تُعرض هنا معانٍ مولّدة أو غير موثقة.'
Notes: 'ملاحظة شخصية محلية على الآية {ayah} — ليست تفسيرًا ولا مادة مصدرية.'

## Data (hadith/tafsir sources)
- TafsirPage: NOTE_KEY='tafsir-user-notes-v1', BOOKMARK_KEY='tafsir-bookmarks-v1'
- verseKey(surah, ayah) = `${surah}:${ayah}`
- copyVerse: clipboard `${selectedVerse.arabic}\n[سورة ${name} — الآية ${ayah}]`
- shareVerse: navigator.share or copy fallback
- saveNote: localStorage NOTE_KEY with verse key
- SourcesPage: providerResourceRegistry, rightsLedger, sourceRegistry, digitalVersionRegistry, getProviderAvailabilityMetrics, mediaAssetRegistry, providerPolicyRegistry, workRegistry
- EVIDENCE_STATUSES, PROVIDER_RIGHTS_STATE_LABELS, RIGHTS_DECISION_LABELS
- rightsDecisionLabel(value): RIGHTS_DECISION_LABELS[value]?.labelAr ?? value
- api_only exists in both RightsDecision and providerPolicyRegistry tables — means different things

## Keyboard (InteriorScene3D scene surface only)
- ArrowLeft → goTo(nodeIndex+1), ArrowRight → goTo(nodeIndex-1)
- Home → goTo(0), End → goTo(last), Escape → onExit()
- Overlay keys pass through (buttons, inputs handle their own)

## Fallbacks / Graceful Degradation
1. WebGL context lost → ThreeRuntime fallback → onUnavailable → fallback to DOM source registry
2. Reduced motion: instant node jumps, discrete frames, lamp/playback snap, no drag-look easing
3. Tafsir chapter/verse load error: loadError message shown, page still usable
4. localStorage unavailable: notes/bookmarks in-memory only, silent fail
5. Treasury not available: source registry DOM surface only, treasuryEnter button hidden
6. Source text never in 3D geometry — DOM overlay carries all governed text
7. Tafsir full text: 'المتن الكامل غير متاح للقراءة الداخلية' when not eligible
8. English translation: 'لا تُعرض هنا ترجمة إنجليزية معتمدة — الترجمة الموثقة غير مربوطة بعد بمصدر مرخّص.'

## Acceptance Criteria
- [ ] Routes '/sources' and '/tafsir' render inside VisualInstitutionShell + Suspense
- [ ] SourcesPage: source registry table, rights decision labels, EVIDENCE_STATUSES render correctly
- [ ] TafsirPage: surah/ayah selection, tafsir works tabs, verse reader in RTL render correctly
- [ ] Treasury3D mounts when opted in, Three.js interior renders with camera at node positions
- [ ] Drag-look works on canvas, pitch clamped, no free flight
- [ ] Node travel via beacon click or Arrow keys, eased animation with walking bob
- [ ] Reduced motion: instant jumps, no eased travel, discrete frames
- [ ] Lamp toggle drives real Three.js lighting (shieldLight, catalogLight, deskLight)
- [ ] Blank manuscript/shield — NO source/citation text in geometry/textures, all text in DOM overlay
- [ ] Tafsir bookmarks/notes persist to localStorage
- [ ] copyVerse/shareVerse to clipboard work
- [ ] RTL dir='ar' on verse reader and Arabic regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] WebGL fallback → DOM source registry surface
- [ ] Not-in-source items not implemented
- [ ] Source/citation text never in 3D geometry

## Risks
- RightsDecision and providerPolicyRegistry.rightsState are different vocabularies — must not conflate
- api_only exists in both tables with different meanings — must handle separately
- Tafsir full text availability depends on provider credentials/rights/editorial review — must gate correctly
- OpenITI versions have sourceUrl external links — must open in new tab with noreferrer
- WebGL failure on low-end mobile → treasury unavailable, DOM fallback must work
- 50 verified prior references must not be overwritten; NVIDIA outputs internal evaluation only
- Arabic fonts (Amiri, Traditional Arabic, Noto Naskh, Cairo) must be available for RTL text

## Assets Required for Production
- worldPlateForWing('sources').plate — SourcesPage PageHero image
- worldPlateForWing('quran').plate — TafsirPage PageHero image
- TAFSIR_WORKS data — tafsir works registry (client/src/visual-golden/services/tafsir.ts)
- All NVIDIA trial outputs (including 013-sources-tafsir-visual.jpg) are INTERNAL EVALUATION ONLY — not for production
