# QA — 012-hadith-interaction (Routes /hadith, /sunnah)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/hadith" loads | VisualHadithPage mounts, initialHadithSelection runs | HadithPage.tsx lines 115-112 |
| URL ?sample=id | active = LOCAL_SAMPLES.find(id) | lines 92-94 |
| URL ?collection=id | collectionId = id if valid | lines 95-99 |
| Invalid ?sample=id | invalidRequestedSample=true, first available shown | lines 103-104, 484-488 |
| No params | activeId = LOCAL_SAMPLES[0].id, collectionId='all' | lines 107-110 |

### 2. Search & scope
| Scenario | Expected | Source |
|----------|----------|--------|
| Search input typed | setQ → results memo recomputes via searchSamples(q, collectionId) | lines 135, 443 |
| Search submit | e.preventDefault() — no reload | line 434 |
| Scope tab click | setCollectionId(id) → results recompute | lines 404, 413 |
| 'حسب الراوي' tab | setCollectionId('all') + setQ('') + scroll chapterListRef | lines 421-423 |
| 'حسب الموضوع' tab | setCollectionId('all') + setQ('') + scroll chapterListRef | lines 429-431 |
| Reset chip | setQ('') + setCollectionId('all') | lines 464-468 |
| Collection chip click | setCollectionId(collection.id) | lines 451-463 |

### 3. Feed filter
| Scenario | Expected | Source |
|----------|----------|--------|
| 'كل السجلات' | all results | line 560 |
| 'أحاديث صحيحة' | results.filter(s => s.gradeAr.includes('صحيح')) | lines 562-570 |
| 'المحفوظة' | results.filter(s => bookmarks.includes(s.id)) | lines 571-579 |
| Empty results | feedEmpty message shown | lines 627-633 |

### 4. Record card
| Scenario | Expected | Source |
|----------|----------|--------|
| Click feed card | setActiveId(sample.id) → record shows | lines 599-605 |
| Click chapter group | setActiveId(group.firstId) → scroll studyRef | lines 534-538 |
| Click record tab in archive | setActiveId(sample.id) | lines 307-317 |
| toggleBookmark | add/remove from bookmarks[], localStorage | lines 223-234 |
| copyMatn | clipboard: buildHadithShareText(active, nameAr) | lines 236-241 |
| copyLink | clipboard: buildHadithDeepLink(id, collectionId) | lines 243-254 |
| saveRecordNote | addNote(title, body+shareText) via institution store | lines 256-268 |
| URL sync | ?sample={id}&collection={id} updated | lines 183-188 |

### 5. Archive (?archive=1)
| Scenario | Expected | Source |
|----------|----------|--------|
| ?archive=1 | archiveOpen=true → HadithArchive3D mounts | lines 127-129, 270-272 |
| Archive unavailable | archiveFailed=true, archiveOpen=false | lines 282-284 |
| Lamp toggle | setArchiveLamp → 'إطفاء المصباح' / 'إضاءة المصباح' | lines 330-334 |
| Exit archive | setArchiveOpen(false) | line 338 |
| External link | dorar.net 'البحث والتحقق' in new tab | lines 335-337 |

### 6. Corpus scope
| Scenario | Expected | Source |
|----------|----------|--------|
| getHadithCorpusStatus loading | 'جارٍ التحقق من سجلات مزودي الحديث…' | lines 664-666 |
| getHadithCorpusStatus error | error message + local scope preserved | lines 666-669 |
| Ready | localSampleCount · collectionCount · full text blocked message | lines 670-678 |
| Honest ledger | bibliographicTotal ≠ local corpus size stated | lines 359-361, 494 |

### 7. Keyboard / focus / RTL
| Scenario | Expected | Source |
|----------|----------|--------|
| Scope tabs | role=tab · aria-selected · keyboard activatable | lines 399-432 |
| Collection chips | aria-pressed · aria-label | lines 501-505 |
| Feed tabs | role=tab · aria-selected · aria-label on save | lines 553-578 |
| Record card | dir='rtl' lang='ar' · matn RTL | HadithArchive3D overlay line 296 |
| ARIA labels | role=tab/tablist · aria-pressed on chips/tabs | throughout |

### 8. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 / 360×800 | RTL text stacks · three-column deck collapses · search at top | HadithPage module CSS |

### 9. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| q / collectionId / activeId | React state + URL sync | URL only |
| bookmarks | React state + localStorage | BOOKMARK_KEY 'hadith-sample-bookmarks-v1' |
| reading progress | institution store | recordReadingProgress(surface:'hadith') |
| COLLECTIONS / LOCAL_SAMPLES | hadith.ts module | development samples, not persisted |

## Implemented vs proposed
All handlers, states, and transitions in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented:
- touch-swipe record navigation — NOT in source
- WebXR — NOT in source
- full hadith corpus download — NOT in source
- audio hadith playback — NOT in source
- narrator biographies — NOT in source
- offline archive cache — NOT in source
- hadith text in 3D geometry — NOT in source (explicitly prohibited)
- haptic feedback — NOT in source

## Media / auth safety
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Hadith text never rendered into 3D geometry — DOM overlay only (HadithArchive3D honesty note)
- Arabic text from source code, not generated — verified
- External link dorar.net for 'البحث والتحقق' — clearly external, not fabricated
- COLLECTIONS bibliographic counts presented as published counts, not local corpus — honest ledger
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios documented for implementation agent. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] Route '/hadith' renders HadithPage with search, collections, feed, record card
- [ ] initialHadithSelection from URL ?sample/?collection → default first sample
- [ ] Collections cards and chapter groups rail render with real counts
- [ ] Search recomputes results via searchSamples(q, collectionId)
- [ ] Feed filter: all/sahih/saved works correctly
- [ ] Record card shows matn, gradeAr, narratorAr, bookNameAr, chapterNameAr, hadithNumber in RTL
- [ ] toggleBookmark persists to localStorage 'hadith-sample-bookmarks-v1'
- [ ] copyMatn/copyLink to clipboard via buildHadithShareText/buildHadithDeepLink
- [ ] saveRecordNote via institution store addNote
- [ ] recordReadingProgress(surface:'hadith') on record view
- [ ] Archive ?archive=1 mounts/unavailable fallback works
- [ ] Archive lamp toggle and external dorar.net link
- [ ] Corpus scope honest ledger: bibliographic ≠ local corpus
- [ ] RTL dir='ar' on record card and Arabic regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] Hadith text never in 3D geometry
- [ ] Not-in-source items not implemented
