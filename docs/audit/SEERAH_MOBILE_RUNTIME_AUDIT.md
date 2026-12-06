# Seerah Mobile Runtime Audit — TRAE takeover (2026-12-06)

> Scope: `/seerah` crossroads → living world on a 390px touch viewport, plus the
> reduced-motion path. Evidence: `scripts/smoke-seerah-play-to-enter.mjs`, run
> live against the freshly built `dist`.

## 1. Plain-load URL canonicalisation (previously an open question)

The OpenCode handoff left one question open: does the Seerah world trigger an
unexpected URL change, or does the page canonicalise its own default selection?

**Answer, proven here:** a plain `GET /seerah` with **no interaction**
canonicalises the URL on mount:

| t (ms) | URL |
| --- | --- |
| 7 | `http://127.0.0.1:3100/seerah` |
| 716 | `.../seerah?chapter=hijra-to-madinah&event=hijra-start` |
| 1430+ | unchanged |

Source of the write: `client/src/visual-golden/pages/SeerahPage.tsx:188-199` —
a `useEffect` that calls `navigate(buildSeerahSelectionUrl(...), { replace: true })`
whenever the address differs from the selected chapter/event (default
`hijra-to-madinah / hijra-start`). `WorldInteraction` only navigates from an
explicit `tryInteract()`. **Conclusion: the URL change is the page's own
canonicalisation, not a world interaction.**

## 2. Play-to-enter, mobile (390px), touch

Run against the final build (`dist` rebuilt after all source edits):

- Entry flight: z `96.00 → 70.00`, terminal `flight:"done"`, yaw `0.000`.
- Governed prompt reachable inside the world: `info-camp`.
- Interaction navigates to `/seerah?chapter=hijra-to-madinah` (explicit input).
- Second gate (hijrah-road) enters its own scene, final pose `z:150.00`.
- Mobile viewport final pose `z:70.00`.
- Touch stick control: `132×132` px, real CDP touch drag moved the player
  `z 70.00 → 67.46` (`movedBy 2.54` > 0.5 threshold).
- Base layout `scrollWidth == clientWidth == innerWidth` (no horizontal overflow).

## 3. Reduced-motion path (hardened this session)

- `motion:"reduced"`, `phase:"active"`, `flight:"none"` (the portal deliberately
  passes no entry flight under reduced motion — this is correct, not a failure).
- `overflow:false`.
- **Fix applied this session:** the previous harness only rejected `playerX/Z ===
  null`; the dataset actually exposed them as empty strings (`Number("") === 0`,
  so a naive finite check would also pass). Two changes:
  1. `LivingSeerahWorld.tsx` now publishes the settled entry pose to
     `data-world-player-x/z/yaw` once, so a static (reduced-motion) scene —
     where the 8 Hz HUD tick does not run — still exposes an auditable pose.
  2. `smoke-seerah-play-to-enter.mjs` now requires a **non-empty, finite numeric**
     pose and waits for it instead of reading before it is written.
- Result after fix: `reducedMotion.playerX: 0`, `playerZ: 70` — real numbers.
  The live-position claim is now honest.

## 4. Runtime errors

`runtimeErrors: []` on every phase of the harness (full motion, touch, reduced
motion).

## 5. Status

`mobile play-to-enter: LOCALLY_VERIFIED`
`touch controls: LOCALLY_VERIFIED`
`reduced-motion pose evidence: LOCALLY_VERIFIED (after fix)`
`URL canonicalisation cause: CONFIRMED`