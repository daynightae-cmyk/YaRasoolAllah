# QA — 009-quran-interaction (Route /quran)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/quran" loads | VisualQuranPage mounts, initialQuranSelection runs | App.tsx, QuranPage.tsx lines 149-165 |
| URL ?surah=5&ayah=10 | active=5, ayah=10, chapters load, verses load | lines 150-157 |
| No URL params, no CONTINUE_KEY | default surah=1, ayah=1 | line 159-161 |
| CONTINUE_KEY exists | restored surah:ayah from localStorage | line 154 |
| Chapter/verse loading | loading=true, then verses populate | lines 286-317 |
| Verses load fail | loadError set, error message shown | lines 304-308 |

### 2. Surah/ayah navigation
| Scenario | Expected | Source |
|----------|----------|--------|
| selectSurah(n, 1) | active=n, ayah=1, autoAdvanceRef=false | lines 600-607 |
| stepAyah(1) within surah | ayah increments by 1 | lines 609-618 |
| stepAyah(1) at last ayah | crosses to next surah ayah 1 | lines 615-616 |
| stepAyah(-1) at first ayah | crosses to previous surah last ayah | lines 615-616 |
| moveSurah(delta) | active clamped 1-114, ayah=1 | lines 699-702 |
| URL sync | ?surah={active}&ayah={ayah} updated | lines 240-244 |
| verse scroll | document.getElementById scrolls into view center | lines 319-322 |

### 3. Search
| Scenario | Expected | Source |
|----------|----------|--------|
| verseQuery length < 2 | search not triggered | line 623 |
| searchVerse(term, 20) | searchState=loading → ready with hits | lines 626-633 |
| search error | searchState=error | lines 631-632 |
| Initial URL ?q=term | auto-search on mount if len >= 2 | lines 636-654 |

### 4. Audio / recitation
| Scenario | Expected | Source |
|----------|----------|--------|
| getQuranRecitations(surah) | reciters[] with id, moshafId, name, reading, streamUrl | lines 370-393 |
| chooseReciter(key) | preferredReciterKey updated, selectedReciterKey updated | lines 495-501 |
| toggleAudio() | play/pause, audioPlaying state | lines 528-544 |
| seekAudio(seconds) | clamped 0..duration, audio.currentTime set | lines 503-509 |
| handleAudioEnded() | autoAdvance: active+1, same reciter, never manual | lines 517-526 |
| Audio stream error | handleAudioStreamError, text/tafsir still available | lines 468-471, 540-544 |
| preferred reciter | honored only when available for that surah | lines 379-383 |
| LISTENING_KEY persistence | volume, repeat, reciterKey saved | lines 395-402 |

### 5. Bookmarks / notes / copy / share
| Scenario | Expected | Source |
|----------|----------|--------|
| toggleBookmark() | add/remove from bookmarks[], localStorage BOOKMARK_KEY | lines 656-663 |
| saveNote(value) | notes[selectedKey] = value, localStorage NOTE_KEY | lines 665-671 |
| copySelectedVerse() | clipboard: arabic + surah/ayah reference | lines 673-683 |
| shareSelectedVerse() | navigator.share or copy fallback | lines 685-697 |

### 6. Sanctuary
| Scenario | Expected | Source |
|----------|----------|--------|
| ?sanctuary=1 | showSanctuary=true, Sanctuary3D mounts | lines 187-189, 704-706 |
| Sanctuary unavailable | sanctuaryFailed=true, sanctuaryOpen=false, DOM surface | lines 716-719 |
| lamp toggle | setLamp drives Three.js lighting | lines 184, 771-779 |
| Sanctuary overlay | verse card + navigation + copy/bookmark/exit | lines 720-758 |
| Reading surface during sanctuary | stays mounted, visually hidden, audio continues | lines 793-795 |

### 7. Keyboard / focus / RTL
| Scenario | Expected | Source |
|----------|----------|--------|
| InteriorScene3D ArrowLeft/Right | goTo(nodeIndex±1) | InteriorScene3D.tsx lines 157-163 |
| Home/End | goTo(0)/goTo(last) | lines 163-169 |
| Escape | onExit() | lines 169-172 |
| RTL dir='ar' | verse reader sheet dir='rtl' lang='ar' | line 729 |
| ARIA labels | aria-pressed on ayah, aria-label on controls | lines 1026-1037, 1157-1203 |

### 8. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 / 360×800 | RTL text stacks, audio controls bottom | QuranPage module CSS |
| Reduced motion | InteriorScene3D setMotion('reduced'), instant jumps | InteriorScene3D.tsx |

### 9. WebGL disabled or slow
| Scenario | Expected | Source |
|----------|----------|--------|
| ThreeJS context lost | sanctuaryFailed, fallback to DOM reading surface | InteriorScene3D.tsx lines 108-112 |
| Sanctuary unavailable | sanctuaryEnter button hidden, normal reading | line 781 |

### 10. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| active / ayah / query | React state + URL sync | URL only |
| bookmarks | React state + localStorage | BOOKMARK_KEY 'quran-bookmarks' |
| notes | React state + localStorage | NOTE_KEY 'quran-notes-v1' |
| reading settings | React state + localStorage | READING_SETTINGS_KEY |
| listening settings | React state + localStorage | LISTENING_KEY 'quran-listening-settings' |
| reading progress | institution store | recordReadingProgress |
| audio stream | MP3Quran.net streamUrl | Not persisted |

## Implemented vs proposed
All handlers, states, and transitions in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented:
- touch-swipe ayah navigation — NOT in source
- WebXR — NOT in source
- persistent surah across devices — NOT in source
- audio transcription — NOT in source
- text-to-speech — NOT in source
- offline Quran cache — NOT in source
- reciter portraits — NOT in source
- haptic feedback — NOT in source

## Media / auth safety
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Quran text never rendered into 3D geometry — DOM overlay only (Sanctuary3D honesty note)
- Arabic text from source code, not generated — verified
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- MP3Quran.net is external audio provider — streams governed by provider
- QuranEnc.com — independent translation layer with republication terms
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios documented for implementation agent. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] Route '/quran' renders QuranPage with surah/ayah navigation
- [ ] initialQuranSelection from URL or CONTINUE_KEY → default 1:1
- [ ] Chapters and verses load with loading/error states
- [ ] selectSurah/stepAyah/moveSurah work within 1-114 bounds
- [ ] URL syncs ?surah=?ayah on every change
- [ ] Audio: play/pause, repeat, volume, seek, reciter selection
- [ ] Auto-advance only on natural playback end
- [ ] Bookmarks/notes persist to localStorage
- [ ] copySelectedVerse/shareSelectedVerse work
- [ ] Sanctuary ?sanctuary=1 mounts/unavailable fallback works
- [ ] RTL dir='ar' on verse reader and Arabic regions
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] WebGL fallback → DOM reading surface
- [ ] Not-in-source items not implemented
- [ ] Quran text never in 3D geometry
