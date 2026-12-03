# Ya Rasool Allah — Production Readiness Ledger

This ledger is the continuity mechanism across conversations. Every phase
boundary updates it. Statuses are evidence-backed only:

- **IMPLEMENTED AND VERIFIED** — code merged to `origin/main`, tests + real
  browser runtime evidence recorded.
- **IMPLEMENTED BUT NOT FULLY VERIFIED** — code delivered; runtime evidence
  limited (state the gap).
- **MERGED BUT NOT DEPLOYED** — on main, production route not re-checked.
- **DATA ACQUIRED BUT NOT APPROVED** — media/content present, review gate open.
- **BLOCKED** — exact blocker recorded.
- **NOT IMPLEMENTED** — honest gap.

---

## Run 2026-12-03 — kids in-platform TV (backlog #1)

| Field | Value |
| --- | --- |
| Baseline SHA | `c417081` (PR #122 worship tools) |
| Branch / PR | `feat/kids-tv-in-platform-player` / **#123** (squash-merged) |
| HEAD after | `f7df42b` (== origin/main) |
| Completed | The kids TV (مسرح النور) now plays the full provider-verified kids catalogue **in-platform**; the discovery grid's primary action loads a video on the TV (never navigates to youtube.com). Channel name stays under every card; external source link is secondary attribution only. |
| Data | `verify-kids-embeds.ts` oEmbed pass: 874 probed → **869 VERIFIED, 5 PROVIDER_REFUSED**. Playability gate (not a rights/content review); governed ledger (rights UNKNOWN, DRAFT) untouched; 3 prior PROVIDER_REFUSED ids preserved. |
| Catalogue | `KIDS_VIDEO_CATALOG` = 869 (0 dup provider ids, all 10 topics). Topic map is deterministic. |
| Tests | `check` ✓ · `lint` ✓ · `test:p0` 896/896 ✓ · `build` ✓ |
| CI | quality ✓ · verify ✓ · Vercel ✓ |
| Runtime | Chromium in-browser: hero=869; grid card click loads on TV, page stays `/kids`, now-playing updates, screen active; second click swaps while playing; channel + source shown; **0 console errors**. |
| UNVERIFIED | live audio/video decode inside the sandboxed YouTube iframe (sandbox has no audio output); playback state + provider `playerActive` verified. |

---

## Run 2026-12-03 — worship tools checkpoint

| Field | Value |
| --- | --- |
| Baseline SHA | `454c520` (PR #121 kids story garden) |
| Branch | `feat/daily-wing-worship-tools` |
| Completed | Prayer guide, qibla compass, digital tasbih (real, governed, persistent) |
| Tests | `check` ✓ · `lint` ✓ · `test:p0` 894/894 ✓ · `build` ✓ |
| Runtime | Playwright 3 routes × desktop + mobile, `artifacts/phase2-worship/report.json` |
| Report | `DELIVERY_REPORT_WORSHIP_TOOLS.md` |
| UNVERIFIED | live device compass (no physical sensor/GPS in test env) |

### Backlog (Master Order)

| # | Objective | Status | Notes |
| --- | --- | --- | --- |
| 1 | Kids TV: in-platform playback, never leaves to youtube.com | **IMPLEMENTED AND VERIFIED** | PR #123 (HEAD `f7df42b`). 869 provider-verified videos play in-platform; grid card = in-platform play; remote + curtains + windowed rails. |
| 2 | Content audit matrix (all public routes) | NOT STARTED | |
| 3 | Seerah chapter completeness | NOT STARTED | |
| 4 | Hadith authenticity + functionality | NOT STARTED | |
| 5 | Real book catalog + reader | NOT STARTED | |
| 6 | Children's story content | NOT STARTED | |
| 7 | Unified media lifecycle | NOT STARTED | |
| 8 | Cross-section integration | NOT STARTED | |
| 9 | DB + ingestion hardening | NOT STARTED | |
| 10 | UX/accessibility pass | NOT STARTED | |
| 11 | Full E2E | NOT STARTED | |
| 12 | Production + presentation readiness | NOT STARTED | |
