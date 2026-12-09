# Review: 005-library-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic from source code
- component-map.json: valid JSON, 12 component entries, asset inventory, boundary map, unresolved refs flagged
- implementation-notes.md: complete with camera/coordinates, texture/LOD, view state machine, interaction anchors, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, materials, and view logic cross-checked against actual source files:

**Library3D.tsx verified values:**
- Camera: PerspectiveCamera(58, 1, 0.1, 70), pos(0, 1.86, 6.2) ✓
- OrbitControls: target (0, 1.55, -1.8), minDistance 2.1, maxDistance 8.6, enablePan false, damping 0.055 ✓
- HALL_Z = [-9.6, -4.8, 0, 4.8, 9.6], HALL_X = 5.02 ✓
- BOOKCASE_WIDTH = 4.1, BOOKCASE_HEIGHT = 4.0, SHELF_LEVELS = [0.4, 1.1, 1.8, 2.5, 3.2], BOOKS_PER_SHELF = 18 ✓
- Floor Plane(12, 26), runner Plane(3.5, 20.5) pos(0, 0.012, 0) ✓
- Walls Plane(26, 5.8) at ±5.98, wainscot Box(26, 1.22, 0.12), rail Box(26, 0.045, 0.18), cornice Box(26, 0.16, 0.3) ✓
- Back wall Plane(12, 5.8) pos(0, 2.9, -12.98) ✓
- Background 0x070b08, FogExp2(0x070b08, 0.017), ACESFilmic exposure 1.12 ✓
- Materials: wood (0x8a6238), darkWood (0x4b3620), gold (0xc9a227), brass (0x8f6c2c), wall (0x5c6352), stone (0x73786a), carpet (0xb8b2a0), book (0xffffff) ✓
- Textures: wood, stone, plaster, carpet, mashrabiya ✓

**LibraryPage.tsx verified values:**
- Views: library3d/shelves/catalog, autoView = reduced || lowCapacity ? shelves : library3d ✓
- initialWorkId → catalog view ✓
- ?view=shelves → forces shelves ✓
- Search query.length > 1 in library3d → switches to shelves ✓
- 8 domain gateways: Qur'an, Tafsir, Hadith, Seerah, Fiqh, Usul, Creed, Arabic ✓
- SectionEntry3D wing='library' ✓
- Catalog payload 10.7 MB loaded once ✓

**CatalogShelfHall.tsx verified values:**
- PAGE_SIZE = 96 ✓
- SPINE_COLORS = 8 colors ✓
- Spine style: hashWorkId % 8 color, height 142+hash%54, width 50+hash%20 ✓
- normalized() Arabic diacritic stripping ✓

**ManuscriptGallery.tsx verified values:**
- IIIF external reader, provider_blocked state (HTTP 403), live check on open ✓
- Arabic titles: 'قاعة المخطوطات المصورة', 'فحص مباشر عند الفتح', 'آخر حالة معروفة: HTTP 403' ✓

## Unresolved references (flagged, not fabricated)
12 source files referenced in code but not yet inspected — marked "unresolved" in component-map.json.

## No NVIDIA call made
Per 00_START_HERE.md: SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 006-library-interaction.
