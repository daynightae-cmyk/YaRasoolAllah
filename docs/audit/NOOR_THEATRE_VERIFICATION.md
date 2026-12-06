# Noor Theatre Verification — TRAE takeover (2026-12-06)

> Scope: `/noor` (alias `/media-theater`). This document records what was
> actually observed in the TRAE takeover session and what remains to be proven.
> It does not claim a full auditorium-projection verification that was not run.

## 1. Route reality

| Route | Behaviour |
| --- | --- |
| `/noor` | Theatre browse + player. Renders the wing shell, topic filters, queue and a provider-backed player. |
| `/media-theater` | Redirects to `/noor` (route alias, confirmed live in the route sweep). |
| "استكشاف القاعة" (explore hall) | Lives inside the Noor experience, not a separate route. |

## 2. Verified in this session (evidence)

Source: `artifacts/visual-golden-smoke` (full 44-case suite, run twice, both
`ok:true, captured:44`), case `noor-1440-rtl`:

- `noorPlayback.frameSrc` =
  `https://www.youtube-nocookie.com/embed/_-zUiPTdPhg?autoplay=0&rel=0&enablejsapi=1&origin=...`
  — a real privacy-enhanced YouTube embed, driven by the provider.
- `noorPlayback.playerEnd` = `"ready"` after selecting the item.
- `noorPlayback.afterSelect.id` = `youtube:_-zUiPTdPhg`, series
  `سلسلة ... | د. ...` — a real catalogue item was selected, not a placeholder.
- `noorPlayback.blocked` = `{ state:"blocked", frames:0, play:false, reason:true }`
  — refused/unapproved content stays blocked, as designed.
- Governance gates rendered: 7 gates (OFFICIAL passes; UNKNOWN,
  PROVIDER\_REFUSED, PENDING\_REVIEW, DRAFT do not). No gate is silently skipped.
- Browse surfaces healthy across 1440 / 768 / 390 and RTL/LTR: `documentWidth
  == viewport` in every case (no horizontal overflow); 3,517 catalogue results,
  8 topic rows, 24-item queue.

Earlier OpenCode evidence (`D:\Temp\opencode\handoff\browser-suite.log`,
`artifacts/noor-theatre-smoke/report.json`) additionally recorded real provider
playback progression (~19s → 27s → 35s) and a resume path (~37s → 59s) with
zero runtime/console errors. Those numbers are from the prior run, not re-timed
in this session.

## 3. Explore-Hall projection — fixed and captured (2026-12-06, continuation)

Earlier sessions verified the provider element and the governance gates, but the
program was only visible in the interactive/cinema views: the `.cinema` section
(which owns the provider frame) was `hidden` in `view === "explore"`, so
entering «استكشف القاعة» hid the very surface that was playing and left only the
hall's glowing stage plane — exactly the "glowing blank surface is not
sufficient" failure the brief forbids.

Fix (forward-only, no history rewrite):

- `CinematicHall.tsx` projects the stage screen's four corners every rendered
  frame and reports the rectangle in host CSS pixels through `onScreenRect`.
- `NoorMediaTheatre.tsx` keeps the `.cinema` **mounted** in the explore view and
  pins the live provider frame to that projected rectangle using CSS custom
  properties written straight to the room element (no React state), so the
  `<iframe>` node is never moved or remounted.
- `NoorMediaTheatre.module.css` makes the room fill the frame in explore, hides
  the surrounding chrome, and leaves the overlay `pointer-events: none` so the
  hall camera still orbits while the screen itself stays interactive.

Evidence — `scripts/smoke-noor-projection.mjs` (headless Chrome against the dev
build on `:4331`), `artifacts/noor-projection/report.json`, **exit 0**:

- Interactive view: provider frame `youtube:_-zUiPTdPhg`, `state: "ready"`, real
  `youtube-nocookie` embed, 590×288, `display: block`.
- Explore Hall: `framePresent: true`, `sameNode: true`, `display: block`,
  `visibility: visible`, 308×105, `roomView: "explore"`, and the hall published
  its projected stage rectangle
  (`left 468.8px · top 280.6px · width 312px · height 113.2px`,
  `threeState: "running"`) — the *same* provider node composited on the stage
  screen.
- Return to interactive: `sameNode: true`, `display: block` — the frame was
  never remounted, so playback cannot have restarted.
- `runtimeErrors: []`.

Screenshots: `artifacts/noor-projection/noor-interactive.jpg`,
`artifacts/noor-projection/noor-explore-projection.jpg`.

## 4. Still open (must not be claimed)

- The harness proves the same provider node stays visible and mounted across the
  explore switch (no remount ⇒ playback cannot restart) and is positioned on the
  projected stage screen. A frame-level timing of **advancing provider seconds
  inside explore on a day the provider actually streams** was not separately
  recorded this session; the interactive advancing-time path is covered by
  `smoke-noor-theatre.mjs`.
- Volume/mute/fullscreen transport round-trips against the provider.

## 5. Status

`implements: provider-backed playback + governance gates (verified).`
`locally_verified (2026-12-06): explore-hall keeps the provider program on the
projected stage screen (same node, visible, no remount, zero runtime errors).`