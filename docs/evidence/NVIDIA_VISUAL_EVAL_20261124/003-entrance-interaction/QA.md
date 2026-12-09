# QA — 003-entrance-interaction (Route /)

## Test viewports
1672×941, 1440×900, 768×1024, 390×844, 360×800

## Test scenarios

### 1. Route entry (SplashCeremony → DoorSimulation3D)
| Scenario | Expected | Source |
|----------|----------|--------|
| Route "/" loads | SplashCeremony mounts, phase="enter" | SplashCeremony.tsx line 10 |
| Full motion, no interaction | skip button at 1300ms, hold at 1800ms, exit at 4700ms, onDone at 1350ms after exit | lines 29-31 |
| Reduced motion | onDone at 350ms, skips ceremony | lines 25-28 |
| Skip button clicked | phase="exit", onDone at 1350ms | line 79-82 |
| Splash exits | DoorSimulation3D mounts, phase="light" | DoorSimulation3D line 324 |

### 2. DoorPhase transitions
| Scenario | Expected | Source |
|----------|----------|--------|
| light → door | 2300ms auto timer | line 379 |
| door → opening | handleOpen() click or Enter key | lines 426-431, 415-418 |
| door → exiting | handleSkip() click or Escape key | lines 433-437, 410-413 |
| opening → exiting | 1650ms timer | line 385 |
| exiting → entered | 730ms timer, onEntered() called | lines 394-397 |
| entered | component returns null | line 332 |

### 3. Keyboard / focus
| Scenario | Expected | Source |
|----------|----------|--------|
| Escape in light/door/opening | phase → exiting | lines 410-413 |
| Enter in light | phase → door | lines 415-418 |
| Enter in door/opening/exiting | no effect (guard) | line 415 |
| Door phase reached | primaryButton auto-focused (0ms) | lines 401-405 |
| Focus visible | focus styles on primaryButton | CSS module |

### 4. Touch / click
| Scenario | Expected | Source |
|----------|----------|--------|
| primaryButton click (door phase) | handleOpen() → creak sound → opening | lines 426-431 |
| Skip button click | handleSkip() → exiting | lines 433-437 |
| Sound toggle button | soundOn toggled, localStorage 'yra-door-sound-v1' | lines 325-332, 369-375 |
| Sound toggle ARIA | aria-pressed reflects soundOn | lines 893-898 |

### 5. WebGL lifecycle
| Scenario | Expected | Source |
|----------|----------|--------|
| WebGL context lost | state="context-lost", fallback CSS door shows | lines 354-374, 320-352 |
| WebGL restored | state restored, scene rebuilds | lines 363-371 |
| WebGL build fails | state="fallback", CSS illustration | lines 320-352 |
| Graphics tier low | pixelRatio 1, 30fps, shadows off, dust 48 | lines 78-88, 266-274 |
| Graphics tier high | pixelRatio 1.5, 60fps, shadows on, dust 140 | lines 78-88 |
| Reduced motion | pixelRatio 1, single frame, no drift | lines 242-254, 791-793 |

### 6. RTL / accessibility
| Scenario | Expected | Source |
|----------|----------|--------|
| lang="ar", dir="rtl" | Arabic labels, RTL layout | HomePage line 248, DoorSimulation3D lines 838-840 |
| ARIA labels | role=region, aria-label door phase, aria-live polite | lines 853-856, 965-973 |
| Screen reader | sr-only status announcements per phase | lines 965-973 |
| Sound state | aria-pressed on sound button | lines 893-898 |

### 7. Mobile layout
| Viewport | Expected | Source |
|----------|----------|--------|
| 390×844 | topBar padding 0.9rem, brand max-width 11rem, nameBlock top 5.4rem, doorPrompt bottom 4.2rem | CSS lines 503-513 |
| 360×800 | same as 390×844 | CSS lines 503-513 |
| max-height 620px | nameBlock top 4.6rem, doorPrompt bottom 1.4rem, doorHint hidden | CSS lines 515-520 |

### 8. Data ownership
| Item | Owner | Persistence |
|------|-------|-------------|
| soundOn | React state + localStorage | localStorage key 'yra-door-sound-v1' |
| phase / doorAngle | React state + refs | No persistence (session only) |
| onEntered / onCancel | Parent-provided callbacks | Not persisted |
| WebGL resources | ThreeRuntime disposables | Disposed on unmount/stop |

## Implemented vs proposed
All handlers, states, transitions, and lifecycles in state-machine.json are **implemented** (verified against source code). Items marked "notInSource" are not implemented and must not be assumed:
- touch-swipe door drag — NOT in source
- WebXR — NOT in source
- WebAudio device enumeration — NOT in source
- back/forward route integration beyond wouter Link — NOT in source
- persistent door phase across sessions — NOT in source
- door collision mesh / physics — NOT in source
- haptic feedback — NOT in source

## Media / auth safety
- No depiction, silhouette, or impersonation of Prophet Muhammad ﷺ or companions — verified
- No fabricated sacred text, quotations, maps, or citations — verified
- Arabic text in SplashCeremony ("يا رسول الله", "صلى الله عليه وسلم", "بوابة النور", "ادخل") is from source code, not generated — verified
- No NVIDIA trial assets used in this job — locally authored SVG/JSON only
- All outputs INTERNAL EVALUATION ONLY

## Test evidence status
**Not executed** — no test runs performed in this generation-only phase. QA scenarios are documented for the implementation agent to execute. Do not claim executed tests without evidence.

## Acceptance criteria
- [ ] SplashCeremony phases and timings match source
- [ ] DoorPhase all 5 states reachable with correct timings
- [ ] Keyboard Escape/Enter handled per source guards
- [ ] primaryButton auto-focus on door phase
- [ ] WebGL fallback renders CSS illustration on context loss
- [ ] Graphics tier LOD (low/balanced/high) respected
- [ ] Reduced motion disables animations and drift
- [ ] RTL dir=ar with Arabic labels
- [ ] Mobile viewports (390×844, 360×800) media queries active
- [ ] soundOn persisted to localStorage 'yra-door-sound-v1'
- [ ] Not-in-source items not implemented
