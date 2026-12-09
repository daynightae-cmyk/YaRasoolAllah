# Review: 011-hadith-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic from source code, closes with </svg>
- component-map.json: valid JSON, 10 component entries, asset inventory, boundary map, unresolved refs flagged, hadith-archive node positions listed
- implementation-notes.md: complete with camera/coordinates, geometry, materials, lighting, furnishings, view state, data model, keyboard, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, materials, and view logic cross-checked against actual source files:

**HadithArchive3D.tsx verified values:**
- Rug: PlaneGeometry(7.4, 5.6), rotation.x=-π/2, pos(0, 0.02, -2.6), emeraldMat ✓ (lines 40-45)
- Gold edging slabs on all four sides ✓ (lines 47-52)
- DESK: x=0, z=-3.2, w=4.6, d=2.2, h=0.98 ✓ (line 55)
- Desk top addSlab(woodMat, 0, 0.98, -3.2, 4.6, 0.14, 2.2) ✓ (line 56)
- Gold apron addSlab(goldMat, 0, 0.88, -3.2, 4.66, 0.05, 2.26) ✓ (line 57)
- 4 legs at ±(DESK.w/2-0.22), ±(DESK.d/2-0.2) ✓ (lines 58-62)
- Emerald writing pad addSlab(emeraldMat, 0, 1.06, -3.05, 2.6, 0.02, 1.4) ✓ (line 64)
- Rehal: BoxGeometry(1.7, 0.1, 0.5) ×2 crossed rotation.z ±0.6, pos(0, 1.4, -3.55) ✓ (lines 67-73)
- Pages: BoxGeometry(0.78, 0.05, 1.05) ivory #e8d9b0 ×2, pos(±0.41, 1.76, -3.55) ✓ (lines 77-84)
- Cover: BoxGeometry(1.72, 0.06, 1.16) emerald, pos(0, 1.7, -3.55) ✓ (lines 86-89)
- Inkwell: CylinderGeometry(0.14, 0.18, 0.22, 10) gold ✓ (lines 92-95)
- Quill: ConeGeometry(0.05, 0.9, 6) ivory ✓ (lines 96-101)
- Magnifier: Torus(0.24,0.035) + Circle(0.22) + handle ✓ (lines 104-122)
- Scroll: Cylinder(0.09,0.09,1.1,12) + seal Cylinder(0.11,0.11,0.04,12) ✓ (lines 125-136)
- Chair: seat/cushion/back/legs/finials/studs ✓ (lines 138-161)
- Binding walls: BoxGeometry(0.55,0.1,15) ×5 shelves ×2 sides ✓ (lines 164-199)
- Books: InstancedMesh, perShelf=40(low)/72(balanced/high), total 400/720 ✓ (lines 171-172)
- bookPalette 7 colors ✓ (lines 167-169)

**InteriorScene3D.tsx verified values:**
- Camera: PerspectiveCamera(60, 1, 0.1, 90) ✓ (interior-engine.ts line 176)
- ROOM = 13, WALL_H = 6.4 ✓ (interior-engine.ts lines 191-192)
- Drag-look pitch clamp [-1.1, 1.1] ✓ (interior-engine.ts line 583)
- Travel ease: easeInOut t²(3-2t), walking bob sin(kπ)·0.22, duration 1.5s ✓ (interior-engine.ts lines 616-629)
- Keyboard: ArrowLeft/Right/Home/End/Escape ✓ (InteriorScene3D.tsx lines 157-173)

**interior-scenes.ts verified values:**
- hadith-archive: seed=1402, wall='#122421', floor='#221c14', accent='#d4a017', lantern='#ffb45e' ✓ (lines 118-121)
- shell: {mihrab: false, colonnade: true, mashrabiyaWindow: true} ✓ (line 124)
- 4 nodes with positions/lookAt ✓ (lines 126-157)
- disclosureAr ✓ (lines 159-160)

**HadithPage.tsx verified values:**
- BOOKMARK_KEY='hadith-sample-bookmarks-v1' ✓ (line 64)
- COLLECTION_ART from art.ts ✓ (line 86)
- initialHadithSelection from URL ?sample/?collection ✓ (lines 88-112)
- feedFilter: all/sahih/saved ✓ (lines 168-173)
- bibliographicTotal from COLLECTIONS.reduce ✓ (lines 144-147)
- narratorCount from LOCAL_SAMPLES distinct narrators ✓ (lines 148-151)
- chapterGroups by bookNameAr ✓ (lines 154-162)
- recordReadingProgress(surface:'hadith') ✓ (lines 192-205)
- Archive ?archive=1 → archiveOpen ✓ (lines 127-129, 270-272)

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 012-hadith-interaction.
