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

## 3. NOT verified in this session (must not be claimed)

- That the playing video is visibly composited **on the 3D auditorium screen**
  with a seated, screen-facing audience, and that playback continues while
  "استكشاف القاعة" is open. The provider element and gate logic are verified;
  the 3D projection capture was not re-run here.
- Volume/mute/fullscreen transport round-trips against the provider.

## 4. Status

`implements: provider-backed playback + governance gates (verified).`
`open: 3D auditorium-screen projection + explore-hall playback-continuation capture.`

The next verification must capture a screenshot of the auditorium with the
provider frame rendered on the screen surface, then enter explore mode with the
same media still advancing. Until that capture exists, the projection claim is
`INSPECTED`, not `PRODUCTION_VERIFIED`.