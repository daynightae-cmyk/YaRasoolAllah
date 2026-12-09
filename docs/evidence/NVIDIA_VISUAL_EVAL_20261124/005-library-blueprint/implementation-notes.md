# Implementation Notes — 005-library-blueprint (Routes /library, /library/work/:workId, /digital-library, /books)

Source: LibraryPage.tsx, Library3D.tsx, CatalogShelfHall.tsx, ManuscriptGallery.tsx, three-runtime.ts, App.tsx
Baseline: eff3a6ebf58499c8233d1baa302e1a69bf5bcadf
Rights: INTERNAL_EVALUATION_ONLY

## Camera / Coordinate System
- Camera: `new THREE.PerspectiveCamera(58, aspect, 0.1, 70)`
- Position: `(0, 1.86, 6.2)` — eye level 1.86m, 6.2m back from hall center
- OrbitControls target: `(0, 1.55, -1.8)`
- Controls: enableDamping = !reducedMotion, dampingFactor 0.055, enablePan = false, minDistance 2.1, maxDistance 8.6, minPolarAngle 0.72, maxPolarAngle Math.PI/2 - 0.04, rotateSpeed -0.42, zoomSpeed 0.7
- Coordinate convention: Y up, Z into scene (negative = away), camera at positive Z looking toward hall
- HALL_Z = [-9.6, -4.8, 0, 4.8, 9.6] — five depth planes for hall sections
- HALL_X = 5.02 — wall x-position offset
- BOOKCASE_WIDTH = 4.1, BOOKCASE_HEIGHT = 4.0
- SHELF_LEVELS = [0.4, 1.1, 1.8, 2.5, 3.2] — five shelf heights
- BOOKS_PER_SHELF = 18

## Texture / LOD Policy
Graphics tier resolved by `detectGraphicsTier()` in three-runtime.ts:
- low: pixelRatio 1, 30fps, shadows off
- balanced: pixelRatio 1.25, 45fps, shadows off
- high: pixelRatio 1.5, 60fps, PCFShadowMap on
- Shadows only when `motion === 'full' && graphicsTier === 'high'`

Procedural textures (CanvasTexture):
- wood: 512×1024, seededRandom(11), gradient #2a1a0c→#4a3018→#382410→#1b1007, 260 grain lines
- stone: 512×512, seededRandom(29), 128px cell 4×4 grid, speckles
- plaster: 512×512, seededRandom(53), #20251c with 1800 speckles
- carpet: 512×1024, #09291f fill, gold (#212) border strokes, 8-point motifs every 84px, repeat(1,4)
- mashrabiya: 512×512, radial gradient #f5d489→#160d04, 8-point star grid 74×64 cells

Materials:
- woodMaterial: map wood, color 0x8a6238, roughness 0.62, metalness 0.1
- darkWoodMaterial: map wood, color 0x4b3620, roughness 0.7, metalness 0.06
- goldMaterial: color 0xc9a227, roughness 0.28, metalness 0.88, emissive 0x2a1b00, emissiveIntensity 0.45
- brassMaterial: color 0x8f6c2c, roughness 0.38, metalness 0.82
- wallMaterial: map plaster, color 0x5c6352, roughness 0.94, metalness 0.02
- stoneMaterial: map stone, color 0x73786a, roughness 0.85, metalness 0.04
- carpetMaterial: map carpet, color 0xb8b2a0, roughness 0.95, metalness 0.01
- bookMaterial: color 0xffffff, roughness 0.61, metalness 0.07

Geometry:
- Floor: PlaneGeometry(12, 26), rotation.x = -π/2, receiveShadow
- Runner: PlaneGeometry(3.5, 20.5), position (0, 0.012, 0), receiveShadow
- Side walls: PlaneGeometry(26, 5.8), rotation.y = ±π/2, position (±5.98, 2.9, 0)
- Wainscot: BoxGeometry(26, 1.22, 0.12), position (±5.88, 0.61, 0), darkWoodMaterial
- Rail: BoxGeometry(26, 0.045, 0.18), position (±5.8, 1.24, 0), goldMaterial
- Cornice: BoxGeometry(26, 0.16, 0.3), position (±5.86, 5.45, 0), darkWoodMaterial
- Ceiling: PlaneGeometry(12, 26), rotation.x = π/2, position.y = 5.8, color 0x10140e
- Back wall: PlaneGeometry(12, 5.8), position (0, 2.9, -12.98)
- Scene background: 0x070b08, FogExp2(0x070b08, 0.017)
- Tone mapping: ACESFilmicToneMapping, exposure 1.12

## View State Machine (LibraryPage.tsx)
Three views: `library3d` | `shelves` | `catalog`

Auto-resolution:
- `autoView = motion === 'reduced' || lowCapacity ? 'shelves' : 'library3d'`
- `view = viewChoice === 'auto' ? autoView : viewChoice`
- `initialWorkId` → view = 'catalog' directly
- `?view=shelves` URL param → forces shelves view (honors 3D hall exit)
- Search query length > 1 in library3d view → auto-switch to shelves

View details:
- **library3d**: Lazy-loaded Library3D inside Suspense. Three.js hall with OrbitControls. Book selection via onOpenWork. Browse shelves via onBrowseShelves.
- **shelves**: CatalogShelfHall with domain grid (unless hideDomainGrid), book spines, pagination, category/subcategory filtering.
- **catalog**: LibraryCatalog — tabular researcher view with canReadTextInside gate.

## Interaction Anchors
- Book click in 3D hall: onOpenWork(work) → opens CatalogReadingChamber, records reading progress (surface: 'library')
- Domain gateway click: enterDomain(category) → sets shelfDomain, catalogCategory, view='shelves'
- Search input: onSearchChange(value) → if query.length > 1 && view === 'library3d', setViewChoice('shelves')
- Mode buttons: library3d / shelves / catalog with aria-pressed
- Catalog book click: onOpen(work) → same reader flow
- Manuscript gallery: onOpen(source) → ManuscriptReader (IIIF, no internal copy, no reading record)
- Back from hall: ?view=shelves returns to shelf surface

## Collision / Interaction
- No physics colliders in Three.js hall — book interaction is via raycasting (SceneBookHit interface with work, x, y, z, w, h, d)
- Three.js scene is optional: shelves + catalog + search work without it
- SectionEntry3D wing='library' wraps all content — door threshold animation precedes page mount

## Fallbacks / Graceful Degradation
1. Reduced motion or low capacity → shelves view (no Three.js)
2. Three.js context loss → ThreeRuntime fallback state, CSS illustration
3. Catalog load error → error message + retry button (reloads page)
4. Catalog loading → LoaderCircle + 'Lighting the Library lamp and opening the arcade…'
5. localStorage unavailable: institution store operations silently fail
6. IIIF provider_blocked (HTTP 403): shows blocked state + retry button + external sourceUrl link

## Acceptance Criteria (implementation agent)
- [ ] Route '/library' renders LibraryPage inside VisualInstitutionShell + Suspense
- [ ] Three views resolve correctly: library3d/shelves/catalog per autoView logic
- [ ] Three.js hall renders when view='library3d' with camera (0, 1.86, 6.2), OrbitControls
- [ ] Book spine colors from SPINE_COLORS[hashWorkId % 8], height/width from hash
- [ ] Search in library3d view switches to shelves when query.length > 1
- [ ] Domain gateways (8 categories) render with titleAr/titleEn, mark ١-٨
- [ ] Catalog pagination: PAGE_SIZE=96, category/subcategory filters
- [ ] canReadTextInside gates readableCount
- [ ] openReader records reading progress (surface: 'library', path: /library/work/:id)
- [ ] ManuscriptGallery shows provider_blocked state (HTTP 403) correctly
- [ ] Reduced motion → shelves view, no Three.js required
- [ ] RTL dir='ar' on all Arabic text regions
- [ ] No depiction of any person, no fabricated sacred text

## Assets Required for Production (independently authored / licensed)
- worldPlateForWing('library').plate — LibraryPage hero image
- library-catalog.v1.json — 10.7 MB catalog payload (governed data source)
- MANUSCRIPT_SOURCES — IIIF manifest URLs from holding institutions
- All NVIDIA trial outputs (including 004-library-visual.jpg) are INTERNAL EVALUATION ONLY — not for production

## Unresolved References (flagged, not fabricated)
- library-3d.ts (buildLibraryHallShelves, LibraryHallDefinition, LibraryHallShelf)
- catalog-library.ts (canReadTextInside, loadFullLibraryCatalog, hashWorkId, displayTitle/Author)
- library-catalog-presentation.ts (categoryLabel)
- iiif.ts (MANUSCRIPT_SOURCES, ManuscriptSource)
- lib/institution/store.ts (useInstitution, recordReadingProgress)
- lib/institution/effective-motion.ts (useEffectiveMotion)
- lib/institution/device-capacity.ts (isLowCapacityDevice, readDeviceCapacitySignals)
- LibraryCatalog.tsx, CatalogReadingChamber.tsx, ManuscriptReader.tsx, LibraryDomainShelves.tsx, LibraryLivingShelf.tsx (referenced but not inspected)

## Risks
- 10.7 MB catalog payload — must load once, keep in memory, never re-download
- Three.js hall is optional surface — search/browse/read must work in shelves view without it
- IIIF external reader: provider_blocked (HTTP 403) must be handled gracefully
- canReadTextInside gate determines which works are readable — must match registry
- RTL Arabic in 3D plaques uses canvas text rendering with Amiri/Traditional Arabic fonts — font availability must be verified
- 50 verified prior references must not be overwritten; NVIDIA outputs are internal evaluation only
