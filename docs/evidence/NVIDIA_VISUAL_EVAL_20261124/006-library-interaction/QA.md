# QA — 006-library-interaction (Routes /library, /library/work/:workId, /digital-library, /books)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry (SectionEntry3D → LibraryPage)
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/library" loads | SectionEntry3D wing="library" mounts, door threshold animates | LibraryPage.tsx line 455 |
| Door completes | libraryContent mounts beneath threshold | DoorSimulation3D onEntered callback |
| autoView resolves | reduced/lowCapacity → shelves; otherwise library3d | lines 142-144 |
| initialWorkId present | view='catalog' directly, LibraryCatalog mounts | lines 124-130 |
| ?view=shelves URL param | view forced to 'shelves' | lines 127-129, 182-184 |

### 2. View transitions
| Scenario | Expected | Source |
|----------|----------|--------|
| library3d → shelves | query.length > 1 in 3D view | lines 271-276 |
| shelves → library3d | mode button click → setViewChoice('library3d') | lines 371-382 |
| shelves → catalog | mode button click → setViewChoice('catalog') | lines 396-407 |
| catalog → library3d | mode button click → setViewChoice('library3d') | lines 371-382 |
| enterDomain(category) | setShelfDomain + setCatalogCategory + view='shelves' | lines 242-246 |
| browseFromScene(category) | from 3D hall → setViewChoice('shelves') | lines 248-252 |

### 3. 3D hall book selection (raycast)
| Scenario | Expected | Source |
|----------|----------|--------|
| Book click in Library3D | raycast → SceneBookHit → onOpenWork(work) | Library3D.tsx SceneBookHit interface |
| Book spine style | SPINE_COLORS[hash%8], height 142+hash%54, width 50+hash%20 | CatalogShelfHall.tsx lines 266-270 |
| BOOKS_PER_SHELF | 18 books per shelf | Library3D.tsx line 84 |
| SHELF_LEVELS | [0.4, 1.1, 1.8, 2.5, 3.2] | Library3D.tsx line 83 |
| HALL_Z planes | [-9.6, -4.8, 0, 4.8, 9.6] | Library3D.tsx line 79 |

### 4. Catalog search (CatalogShelfHall)
| Scenario | Expected | Source |
|----------|----------|--------|
| Search query typed | workMatches normalizes + matches title/author/category | lines 43-54, 85-88 |
| normalized() | NFKD, strip Arabic diacritics, alef variants, yeh | lines 34-41 |
| Pagination | PAGE_SIZE=96, pageWorks slice | lines 131-133 |
| Category filter | setCategory → filter works by category | lines 99-106 |
| Subcategory filter | setSubcategory → filter by subcategory | lines 118-122 |
| readableCount | works.filter(canReadTextInside).length | lines 127-130 |

### 5. Catalog errors
| Scenario | Expected | Source |
|----------|----------|--------|
| loadFullLibraryCatalog() fails | error message + retry button (reloads page) | lines 151-170, 291-298 |
| Catalog loading | LoaderCircle + 'Lighting the Library lamp…' | lines 304-310 |

### 6. Reader deep link (/library/work/:workId)
| Scenario | Expected | Source |
|----------|----------|--------|
| Route matches | LibraryWorkRoute → VisualLibraryPage(initialWorkId) | App.tsx lines 52-54 |
| view='catalog' directly | LibraryCatalog with initialWorkId | LibraryPage lines 124-130 |
| openReader(work) | setOpenWork + recordReadingProgress(surface:'library') | lines 254-269 |
| CatalogReadingChamber mounts | work displayed for reading | lines 442-447 |
| onClose() | setOpenWork(null) → chamber unmounts | line 445 |

### 7. ManuscriptGallery (IIIF — dirty, protected)
| Scenario | Expected | Source |
|----------|----------|--------|
| source.state === 'provider_blocked' | ShieldAlert + 'HTTP 403' + retry button | ManuscriptGallery.tsx lines 50-53 |
| onOpen(source) | ManuscriptReader opens IIIF (no copy, no record) | line 59 |
| External sourceUrl | Opens in new tab | lines 62-64 |
| Arabic labels | 'قاعة المخطوطات المصورة', 'فحص مباشر عند الفتح', 'آخر حالة معروفة: HTTP 403' | lines 15-23 |

### 8. Keyboard / focus / RTL
| Scenario | Expected | Source |
|----------|----------|--------|
| Tab navigation | Focus moves through book spines, buttons, mode toggles | semantic HTML buttons |
| Enter on button | Activates focused button | standard HTML |
| Escape | Door/exit (inherited from SectionEntry3D/DoorSimulation3D) | DoorSimulation3D lines 410-413 |
| RTL dir='ar' | Arabic labels, RTL search input, RTL domain gateways | LibraryPage lines 189-240 |
| ARIA labels | role=list/listitem, aria-label on books, aria-pressed on toggles | CatalogShelfHall lines 263-285 |

### 9. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 / 360×800 | Text regions stack RTL, search at top, carpet as bottom band | LibraryPage module CSS |
| Reduced motion | shelves view instead of 3D hall, OrbitControls damping off | lines 142-144 |
| Low capacity | 3D deferred, catalog search works without Three.js | lines 118-120, 142-144 |

### 10. WebGL disabled or slow
| Scenario | Expected | Source |
|----------|----------|--------|
| ThreeJS context lost | ThreeRuntime fallback state | three-runtime.ts lines 320-352 |
| Reduced motion | autoView → shelves (no Three.js) | lines 142-144 |
| Three.js unavailable | shelves + catalog + search work without it | LibraryPage architecture |

### 11. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| query / viewChoice | React state | No persistence (session only) |
| catalog payload | LibraryPage state | 10.7 MB, fetched once, kept in memory |
| openWork / reading progress | institution store | recordReadingProgress via store |
| soundOn (door) | localStorage | key 'yra-door-sound-v1' (inherited from entrance) |

## Implemented vs proposed
All handlers, states, transitions, and lifecycles in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented and must not be assumed:
- touch-swipe book drag in 3D hall — NOT in source
- WebXR navigation — NOT in source
- persistent library view across sessions — NOT in source
- book collision physics — NOT in source
- haptic feedback — NOT in source
- offline catalog cache — NOT in source
- 3D-to-2D drag-and-drop book transfer — NOT in source

## Media / auth safety
- ManuscriptGallery is DIRTY (uncommitted changes in git status) — protected, not modified in this phase
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Arabic text in ManuscriptGallery is from source code, not generated — verified
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios are documented for the implementation agent to execute. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] SectionEntry3D door threshold animates before LibraryPage content
- [ ] LibraryView all 4 states reachable (library3d, shelves, catalog, reader)
- [ ] autoView resolves correctly (reduced/lowCapacity → shelves)
- [ ] initialWorkId → catalog view directly
- [ ] ?view=shelves → forces shelves view
- [ ] 3D book raycast → onOpenWork → reader
- [ ] Catalog search normalizes + matches Arabic text
- [ ] Pagination PAGE_SIZE=96 with category/subcategory filters
- [ ] readableCount via canReadTextInside gate
- [ ] Reader deep link /library/work/:workId → CatalogReadingChamber
- [ ] recordReadingProgress(surface:'library') on open
- [ ] ManuscriptGallery HTTP 403 blocked state handled
- [ ] RTL dir='ar' on all Arabic text regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] WebGL fallback → shelves view (no Three.js required)
- [ ] ManuscriptGallery NOT modified (dirty file protected)
- [ ] Not-in-source items not implemented
