# QA — 015-sources-tafsir-interaction (Routes /sources, /tafsir)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/sources" loads | VisualSourcesPage mounts, initialSourceQuery/initialSourceId run | SourcesPage.tsx lines 121, 85-92 |
| URL ?q=term | query = term, sources filtered | lines 121, 211-231 |
| URL ?source=id | openSourceId = id if valid in sourceRegistry | lines 85-92 |
| URL ?treasury=1 | treasuryOpen = true, SourcesTreasury3D mounts | lines 126-129 |
| Invalid ?source=id | openSourceId = "" (not found) | lines 87-91 |

### 2. Search & filters
| Scenario | Expected | Source |
|----------|----------|--------|
| Search input typed | setQuery → sources filter recomputes | lines 139, 211-231 |
| kindFilter change | setKindFilter → sources filter by kind | lines 122, 214 |
| reviewFilter change | setReviewFilter → sources filter by editorialStatus | lines 133, 215-218 |
| includesQuery | matches sourceId/title/provider/kind/version/editorialStatus/notes | lines 71-74, 219-228 |
| Pagination | PAGE_SIZE=10 · pageCount · pageSources clamp | lines 137, 235-238 |
| selectedId from URL | selectedSource from pageSources or first | lines 136, 238-239 |

### 3. Record drawer
| Scenario | Expected | Source |
|----------|----------|--------|
| Click source card | openDrawer(sourceId) → setOpenSourceId · URL ?source= | lines 174-183 |
| Close drawer | closeDrawer() → setOpenSourceId('') · URL delete source | lines 185-194 |
| Escape (drawer open, treasury closed) | closeDrawer() | lines 198-209 |
| Escape (treasury open) | scene owns Escape — drawer not closed | lines 199, 202 |
| Drawer focus | drawerRef.current?.focus() via requestAnimationFrame | line 204 |
| openSourceWorks | workRegistry.filter by sourceIds | lines 149-152 |
| openSourceResources | providerResourceRegistry.filter by sourceId | lines 153-156 |
| openSourceRights | rightsLedger.filter by sourceId | lines 157-160 |
| openSourceVersions | digitalVersionRegistry.filter by workIds | lines 161-165 |

### 4. Tafsir interaction
| Scenario | Expected | Source |
|----------|----------|--------|
| Surah select | setSurah → setAyah(1) | lines 193-196 |
| Ayah select | selectAyah clamps 1..ayahCount | lines 122-127 |
| Prev/next verse | selectAyah(prevVerse.ayah / nextVerse.ayah) | lines 254-268 |
| Tafsir tab | setSrc(i) → activeTafsir = TAFSIR_WORKS[min(src, length-1)] | lines 58, 116, 310 |
| Reflect tab | setTab(t) → tab ∈ {تأمل, تطبيق, أسئلة, فوائد} | lines 59, 367-378 |
| toggleBookmark | localStorage BOOKMARK_KEY | lines 129-135 |
| saveNote | localStorage NOTE_KEY · notes[selectedKey] | lines 137-142 |
| copyVerse | clipboard: Arabic verse + surah ref | lines 144-154 |
| shareVerse | navigator.share or copy fallback | lines 156-168 |

### 5. Treasury (?treasury=1)
| Scenario | Expected | Source |
|----------|----------|--------|
| ?treasury=1 | treasuryOpen=true → SourcesTreasury3D mounts | lines 126-129 |
| Treasury unavailable | treasuryFailed=true · treasuryOpen=false | lines 129, 282-284 |
| Lamp toggle | setTreasuryLamp → treasuryLamp state | lines 130, 330-334 |
| Exit treasury | setTreasuryOpen(false) | line 355 |
| Escape (treasury open) | scene owns Escape — drawer not affected | lines 199, 202 |

### 6. Keyboard / focus / RTL
| Scenario | Expected | Source |
|----------|----------|--------|
| Scope tabs | role=tab · aria-selected · keyboard activatable | lines 399-432 |
| Escape closes drawer | unless treasuryOpen | lines 198-209 |
| RTL dir='ar' | Tafsir verse reader dir='rtl' lang='ar' | TafsirPage.tsx line 278 |
| ARIA labels | role=tab/tablist · aria-pressed on scope tabs | throughout |

### 7. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 / 360×800 | RTL text stacks · table/card view toggle · search at top | SourcesPage module CSS |

### 8. WebGL fallback
| Scenario | Expected | Source |
|----------|----------|--------|
| ThreeJS context lost | treasuryFailed → source registry only | SourcesTreasury3D onUnavailable |
| Treasury unavailable | treasuryEnter button hidden when !treasuryAvailable | line 368 |

### 9. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| query / kindFilter / reviewFilter / page | React state + URL sync | URL only |
| bookmarks / notes (TafsirPage) | React state + localStorage | BOOKMARK_KEY / NOTE_KEY |
| selectedId / openSourceId | React state + URL ?source= | URL only |
| Registries | @shared modules (read-only) | Not persisted |

## Implemented vs proposed
All handlers, states, and transitions in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented:
- source text rendering in 3D geometry — NOT in source (explicitly prohibited)
- WebXR — NOT in source
- full source corpus download — NOT in source
- audio source playback — NOT in source
- edition comparison UI — NOT in source
- offline registry cache — NOT in source
- haptic feedback — NOT in source

## Media / auth safety
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Source/citation text never rendered into 3D geometry — DOM overlay only (SourcesTreasury3D honesty note)
- Arabic text from source code, not generated — verified
- External links (OpenITI sourceUrl, dorar.net) clearly external — verified
- RightsDecision and providerPolicyRegistry.rightsState are different vocabularies — labelled separately
- api_only exists in both tables with different meanings — handled separately
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios documented for implementation agent. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] Routes '/sources' and '/tafsir' render inside VisualInstitutionShell + Suspense
- [ ] SourcesPage: source registry table, rights decision labels, EVIDENCE_STATUSES render correctly
- [ ] TafsirPage: surah/ayah selection, tafsir works tabs, verse reader in RTL render correctly
- [ ] initialSourceQuery/initialSourceId from URL work correctly
- [ ] Search recomputes sources via includesQuery filter
- [ ] kindFilter and reviewFilter filter sources correctly
- [ ] Pagination PAGE_SIZE=10 with page clamp works
- [ ] Record drawer open/close with URL ?source= sync works
- [ ] Escape closes drawer unless treasury open
- [ ] openSourceWorks/Resources/Rights/Versions from registries render
- [ ] Tafsir surah/ayah selection clamps correctly
- [ ] Tafsir works tabs (TAFSIR_WORKS) render
- [ ] Bookmarks/notes persist to localStorage
- [ ] copyVerse/shareVerse to clipboard work
- [ ] Treasury ?treasury=1 mounts/unavailable fallback works
- [ ] Treasury lamp toggle works
- [ ] Honest ledger: bibliographic ≠ local corpus stated
- [ ] RTL dir='ar' on Tafsir verse reader and Arabic regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] WebGL fallback → source registry only
- [ ] Not-in-source items not implemented
- [ ] Source/citation text never in 3D geometry
