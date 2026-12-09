# Review: 014-sources-tafsir-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic from source code, closes with </svg>
- component-map.json: valid JSON, 12 component entries, asset inventory, boundary map, unresolved refs flagged
- implementation-notes.md: complete with camera/coordinates, geometry, materials, lighting, furnishings, view state, data model, keyboard, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, materials, and view logic cross-checked against actual source files:

**SourcesTreasury3D.tsx verified values:**
- Cabinet: CAB={x:-(ROOM-0.75), z:-1.6, w:1.1, d:12.4, h:4.4} ✓ (line 41)
- Drawers: BoxGeometry(0.1, 0.5, 1.16), 8 cols × 7 rows = 56 ✓ (lines 49-54)
- Open slots: 8, 15 ✓ (line 65)
- Blank documents: BoxGeometry(0.5, 0.015, 0.9) ×4 per open slot ✓ (lines 85-93)
- Label plates: BoxGeometry(0.03, 0.24, 0.66) gold ✓ (line 55)
- Ring pulls: TorusGeometry(0.07, 0.016, 6, 16) gold ✓ (line 57)
- Desk: DESK={x:0, z:-3.0, w:5.0, d:2.4, h:0.98} ✓ (line 102)
- Manuscript sheet: BoxGeometry(1.9, 0.02, 1.15) #e6d5a8 ✓ (line 117)
- End rolls: CylinderGeometry(0.09, 0.09, 1.2, 12) ×2 ✓ (line 123)
- Wax seal: CylinderGeometry(0.12, 0.13, 0.045, 14) #8a1f24 ✓ (lines 133-136)
- Tassel: ConeGeometry(0.045, 0.22, 8) gold ✓ (lines 138-141)
- Stamp: base Cylinder(0.13, 0.15, 0.06, 14), handle Cylinder(0.05, 0.08, 0.24, 10), knob Sphere(0.07) ✓ (lines 145-157)
- Magnifier: Torus(0.26, 0.035) ring + Circle(0.24) glass + handle ✓ (lines 160-178)
- Inkwell: Cylinder(0.14, 0.18, 0.22, 10) gold ✓ (lines 181-184)
- Quill: ConeGeometry(0.05, 0.95, 6) #f3e9d2 ✓ (lines 185-190)
- Stacked bindings: 3 books, palette ["#14453a","#5a3d22","#7a1f24"] ✓ (lines 193-201)
- Document bundle: rolls Cylinder(0.08, 0.08, 0.95, 10) ×3 ✓ (lines 208-215)
- Verification shield: marble pedestal + glass slab BoxGeometry(1.15, 1.35, 0.1) + gold shield + check + laurel ✓ (lines 217-281)
- shieldLight: PointLight(#ffd27a, 1.1, 7, 2) ✓ (line 283)
- Armillary: 3 Torus(0.48, 0.028, 8, 36) rings + axis Cylinder(0.02, 0.02, 1.1, 6) ✓ (lines 306-321)
- Cabinet lights: catalogLight PointLight(#ffc27a, 1.6, 11, 1.7) etc ✓ (lines 291-303)
- Lamp-driven intensities ✓ (lines 333-340)

**InteriorScene3D.tsx verified values:**
- Camera: PerspectiveCamera(60, 1, 0.1, 90) ✓ (interior-engine.ts line 176)
- ROOM = 13, WALL_H = 6.4 ✓ (interior-engine.ts lines 191-192)
- Drag-look pitch clamp [-1.1, 1.1] ✓ (interior-engine.ts line 583)
- Travel ease: easeInOut t²(3-2t), walking bob sin(kπ)·0.22, duration 1.5s ✓ (interior-engine.ts lines 616-629)
- Keyboard: ArrowLeft/Right/Home/End/Escape ✓ (InteriorScene3D.tsx lines 157-173)

**TafsirPage.tsx verified values:**
- NOTE_KEY='tafsir-user-notes-v1', BOOKMARK_KEY='tafsir-bookmarks-v1' ✓ (lines 29-30)
- verseKey(surah, ayah) = `${surah}:${ayah}` ✓ (lines 49-51)
- surah default 2, ayah default 255 ✓ (lines 56-58)
- selectAyah clamps 1..ayahCount ✓ (lines 122-127)
- toggleBookmark/saveNote use localStorage ✓ (lines 129-142)
- copyVerse: `${selectedVerse.arabic}\n[سورة ${name} — الآية ${ayah}]` ✓ (lines 144-154)
- shareVerse: navigator.share or copy fallback ✓ (lines 156-168)
- TAFSIR_WORKS[src] for active tafsir ✓ (line 116)
- Tafsir fields: titleAr, authorAr, isReadable, eligibleVersionCount, bibliographicStatus, scholarlyReviewStatus ✓ (lines 317-338)
- 'لا تُعرض هنا ترجمة إنجليزية معتمدة' ✓ (line 286)
- 'معاني المفردات الموثقة غير مربوطة بعد' ✓ (lines 360-361)
- Notes: 'ملاحظة شخصية محلية على الآية — ليست تفسيرًا ولا مادة مصدرية' ✓ (line 400)

**SourcesPage.tsx verified values:**
- providerResourceRegistry, rightsLedger, sourceRegistry, digitalVersionRegistry, getProviderAvailabilityMetrics, mediaAssetRegistry, providerPolicyRegistry, workRegistry ✓ (lines 22-32)
- EVIDENCE_STATUSES, PROVIDER_RIGHTS_STATE_LABELS, RIGHTS_DECISION_LABELS ✓ (lines 35-39)
- rightsDecisionLabel(value) ✓ (lines 57-59)
- SourcesTreasury3D lazy-loaded ✓ (lines 45-49)

**interior-scenes.ts verified values:**
- sources-treasury: seed=1403, wall='#0d2622', floor='#1a2420', accent='#d4a017', lantern='#ffb45e' ✓ (lines 164-167)
- shell: {mihrab: false, colonnade: true, mashrabiyaWindow: true} ✓ (line 170)
- disclosureAr ✓ (lines 207-208)

**Three.js runtime verified values:**
- Graphics tiers low/balanced/high ✓ (three-runtime.ts lines 78-88)
- Shadows only motion=full AND tier=high ✓ (lines 272-274)

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 015-sources-tafsir-interaction.
