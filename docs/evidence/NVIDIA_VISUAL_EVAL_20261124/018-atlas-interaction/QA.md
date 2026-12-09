# QA — 018-atlas-interaction (Route /atlas)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/atlas" loads | VisualAtlasPage mounts, initialPlace() runs | AtlasPage.tsx lines 139-141 |
| URL ?place=id | placeId = id if found in ATLAS_NODES | lines 85-88, 141 |
| No place param | placeId = ATLAS_NODES[0].id ?? "" | line 153 |

### 2. Mode switching
| Scenario | Expected | Source |
|----------|----------|--------|
| Mode = theatre | LivingTerrainTheatre renders with campaign phases/markers | lines 571-622 |
| Mode = places | LivingTerrainTheatre renders with ATLAS_NODES markers | lines 599-622 |
| setMode('theatre') | phaseIndex=0, zoom=1, observer3D=false | line 354-358 |
| setMode('places') | phaseIndex=0, zoom=1, observer3D=false | line 354-358 |

### 3. Campaign selection
| Scenario | Expected | Source |
|----------|----------|--------|
| Click campaign button | setCampaignId(id) → campaign = campaignById(id) | lines 651-661 |
| campaign = بدر | campaign nameAr = "غزوة بدر" · dateAr = "رمضان ٢ هـ" | living-atlas.ts lines 116-120 |
| campaign = أحد | campaign nameAr = "غزوة أحد" · dateAr = "شوال ٣ هـ" | living-atlas.ts lines 249-253 |
| campaign = الخندق | campaign nameAr = "غزوة الخندق" · plate = desert-trail.webp | living-atlas.ts lines 372-387 |
| campaign = فتح مكة | campaign nameAr = "فتح مكة" · dateAr = "رمضان ٨ هـ" | living-atlas.ts lines 513-518 |

### 4. Phase selection
| Scenario | Expected | Source |
|----------|----------|--------|
| Phase button click | setPhaseIndex(n) → phase = campaign.phases[n] | lines 799-826 |
| ArrowLeft (theatre) | phaseIndex+1 → next phase | lines 392-395 |
| ArrowRight (theatre) | phaseIndex-1 → previous phase | lines 396-399 |
| Phase change | weather/hourLabel/witness update | living-atlas.ts phase objects |

### 5. Marker selection
| Scenario | Expected | Source |
|----------|----------|--------|
| Click marker button | setMarkerId(id) → origin shifts to marker x/y% | LivingTerrainTheatre.tsx lines 110-127 |
| Marker aria-label | `${labelAr} — ${CERTAINTY_LABEL[certainty]}` | LivingTerrainTheatre.tsx line 118 |
| Maqam marker | arch icon · "بلا تجسيد" caption | LivingTerrainTheatre.tsx lines 108-124 |
| Non-maqam marker | pin icon · certainty short label | LivingTerrainTheatre.tsx lines 120-124 |

### 6. Zoom control
| Scenario | Expected | Source |
|----------|----------|--------|
| Zoom in | zoom = min(1.7, zoom+0.15) | lines 694-696 |
| Zoom out | zoom = max(1, zoom-0.15) | lines 697-699 |
| Zoom reset | zoom = 1 | lines 700-702 |
| Transform-origin | selected.x% selected.y% | LivingTerrainTheatre.tsx lines 43-46 |

### 7. Immersive place view
| Scenario | Expected | Source |
|----------|----------|--------|
| Marker click (places mode) | openImmersive(id) → immersivePlaceId = id | lines 780, 281-289 |
| ?place= URL param | immersivePlace opens on mount | lines 86-88, 346-351 |
| Close immersive | setImmersivePlaceId(null) · playPlaceChime(false) | lines 291-295 |
| Escape (immersive open) | closeImmersive() | lines 381-384 |
| Immersive sound | setImmersiveSound toggle · setWind(true/false) | lines 1097-1108 |
| Parallax | handleImmersivePointer sets --par-x/--par-y CSS vars | lines 334-343 |

### 8. Observer 3D (WebGL)
| Scenario | Expected | Source |
|----------|----------|--------|
| Observer enter | setObserver3D(true) → TerrainTheatre3D mounts | lines 686-690 |
| Observer unavailable | observerFailed = true → observer3D = false | lines 577-579 |
| Observer exit | setObserver3D(false) | line 576 |

### 9. Place filter
| Scenario | Expected | Source |
|----------|----------|--------|
| Filter = battles | places = ATLAS_NODES.filter(battleMention) | lines 665-675, atlas.ts lines 102-103 |
| Filter = journey | places = ATLAS_NODES.filter(journeyMention) | lines 665-675, atlas.ts lines 102-103 |
| Filter = all | places = ATLAS_NODES | lines 665-675, atlas.ts line 105 |

### 10. Keyboard / focus / RTL
| Scenario | Expected | Source |
|----------|----------|--------|
| ArrowLeft/Right (theatre) | phaseIndex±1 | lines 392-399 |
| Escape (immersive) | closeImmersive() | lines 381-384 |
| Escape (stage expanded) | setStageExpanded(false) | lines 386-389 |
| RTL dir='ar' | Arabic text regions · era rail vertical · filter chips wrap | AtlasPage module CSS |
| ARIA labels | role=tab/tablist · aria-pressed on markers · aria-label on buttons | throughout |

### 11. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 / 360×800 | RTL text stacks · map surface scales as bottom band · era rail vertical | AtlasPage module CSS |

### 12. WebGL fallback
| Scenario | Expected | Source |
|----------|----------|--------|
| ThreeJS context lost | observerFailed = true → observer3D = false | lines 577-579 |
| Reduced motion | era playing disabled · instant jumps · no parallax drift | AtlasPage.tsx lines 419-434, LivingTerrainTheatre.tsx |

### 13. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| mode / campaignId / phaseIndex / markerId / zoom | React state + URL sync | URL only |
| placeId / immersivePlaceId | React state + URL ?place= | URL only |
| LIVING_CAMPAIGNS / ATLAS_NODES | living-atlas.ts / atlas.ts | read-only registries · not persisted |

## Implemented vs proposed
All handlers, states, and transitions in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented:
- source text rendering in 3D geometry — NOT in source (explicitly prohibited)
- WebXR — NOT in source
- full corpus download — NOT in source
- audio source playback — NOT in source
- edition comparison UI — NOT in source
- offline registry cache — NOT in source
- haptic feedback — NOT in source

## Media / auth safety
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Arabic text from source code, not generated — verified
- No coordinates or place names painted into geometry — layout slots only
- LIVING_CAMPAIGNS sources are bibliographic (القرآن الكريم, صحيح البخاري, etc.) — must not be presented as local corpus size
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios documented for implementation agent. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] Route '/atlas' renders AtlasPage with theatre/places modes
- [ ] initialPlace from URL ?place= resolves to placeId
- [ ] Mode switching: theatre ↔ places resets phaseIndex=0, zoom=1
- [ ] Campaign selection: 4 campaigns switch theatre content
- [ ] Phase selection: 3 phases per campaign change weather/hourLabel/witness
- [ ] Marker selection: click marker → origin shifts to marker x/y%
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
- [ ] Mobile viewports (390×844, 360×800) layout correct
- [ ] No coordinates or place names painted into geometry — all text in DOM overlay (except overlay SVG labelAr text, existing code exception)
- [ ] Blank map pins — no text painted on pins
- [ ] No depiction of any person, no fabricated sacred text
- [ ] Not-in-source items not implemented
