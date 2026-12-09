# Review: 003-entrance-interaction

## Format validation — PASS
- interaction.svg: valid SVG 1.1, viewBox 0 0 1400 900, role="img", aria-label, all labels deterministic from source code
- state-machine.json: valid JSON, complete state machine with DoorPhase (5 states), SplashCeremony (3 states), Three.js lifecycle, graphics tiers, aliases, not-in-source
- QA.md: test scenarios across 5 viewports (1672x941, 1440x900, 768x1024, 390x844, 360x800), implemented vs proposed table, media/auth safety

## Content verification against source code
All states, triggers, timings, handlers, and CSS values cross-checked:

**DoorPhase (DoorSimulation3D.tsx):**
- light → door: 2300ms timer ✓ (line 379)
- door → opening: handleOpen() / Enter key ✓ (lines 426-431, 415-418)
- door → exiting: handleSkip() / Escape ✓ (lines 433-437, 410-413)
- opening → exiting: 1650ms timer ✓ (line 385)
- exiting → entered: 730ms timer + onEntered() ✓ (lines 394-397)
- Escape global: any phase except entered ✓ (lines 410-413)
- primaryButton focus: 0ms timer on door phase ✓ (lines 401-405)
- Component returns null when entered ✓ (line 332)

**SplashCeremony (SplashCeremony.tsx):**
- enter → hold: 1800ms ✓ (line 30)
- hold → exit: 4700ms ✓ (line 31)
- skip button: 1300ms ✓ (line 29)
- exit → onDone: 1350ms ✓ (line 41)
- Reduced motion: 350ms ✓ (lines 25-28)

**Three.js lifecycle (three-runtime.ts):**
- Graphics tiers: low/balanced/high with pixelRatio, fps, shadows, dust count ✓ (lines 78-88)
- Shadows: motion=full AND tier=high ✓ (line 272-274)
- Context lost → fallback ✓ (lines 320-352, 354-374)

**CSS (DoorSimulation3D.module.css):**
- Mobile 700px/620px media queries ✓ (lines 503-520)
- Reduced motion ✓ (lines 522-534)

## Not-in-source flagged (not fabricated)
7 items listed as not in source — implementation agent must not implement these without separate approval.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. Next: job 004-library-visual (first NVIDIA FLUX call after jobs 001-003; respect 15s minimum interval).
