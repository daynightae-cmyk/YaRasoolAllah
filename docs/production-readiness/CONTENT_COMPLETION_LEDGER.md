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

## Run 2026-12-03 — kids: dead "قيد الإعداد" cards → real local tools (backlog #1, continued)

| Field | Value |
| --- | --- |
| Baseline SHA | `cb2ea67` (PR #123 kids TV) |
| Branch / PR | `feat/kids-local-tools` / **#124** (squash-merged) |
| HEAD after | `64f8d66` (== origin/main) |
| Completed | The five unconditionally-disabled kids cards (اصنع بنفسك، تحديات يومية، نصائح تربوية، أنشطة عائلية، موارد وقوالب) — the only dead "not ready" surfaces left in the app — are now **real, working, local-only tools**. No dead buttons remain on `/kids`. |
| Tools | `KidsLocalTools.tsx` = one accessible modal (same focus entry/trap/Escape/restore contract as ColoringStudio + KidsQuizGarden) with 5 local tools: 6 craft ideas (done-persisted), deterministic daily challenge (local streak), 7 parenting tips (mark-read), 6 family activities, 4 copyable worksheets. No depiction, no scholarly/safety-certificate claims. |
| Truthfulness | Footer shows **measured** localStorage counts (`kidsCraftDoneCount` / `kidsChallengeStreak`), never hand-typed. "قيد الإعداد" removed from the page. |
| Tests | `check` ✓ · `lint` ✓ · `test:p0` 897/897 ✓ · `build` ✓ (new golden assertion locks the tools as real + asserts the dead copy is gone). |
| CI | quality ✓ · verify ✓ · Vercel ✓ |
| Runtime | Chromium: all five tools open, interact, persist, and close on Escape; footer reflects measured counts; **0 non-benign console errors**. |

### Findings — full public-route content audit (backlog #2, evidence base)

- **True dead/disabled surfaces (unconditionally broken):** 5 kids activity/parent cards (**fixed PR #124**) + **1** `TafsirPage` audio button (`visual-golden/pages/TafsirPage.tsx:252`) — **fixed PR #125** (now deep-links to the real `/audio?surah=N` recitation studio; does not fake a tafsir recording). **Result: the app now has zero unconditionally-dead surfaces.** All remaining `disabled=` usages are legitimate state gating (prev/next bounds, loading, no-selection).
- **"قيد المراجعة" provenance labels** are by-design, data-driven (real counts) across HadithPage, SourcesPage, PropheticDayPage, PrayerGuidePage, TafsirPage, ReadingChamber, MediaLibrarySection, NoorMediaTheatre, KidsReviewQueue, and the global InstitutionShell/StatusCenter. These are honest governance labels, **not** stubs — must not be falsified.
- **Dead i18n:** `comingSoon` keys (`locales/en.json:160` / `ar.json:160`) are consumed by no component.
- **Orphaned legacy files** (no route, text not reachable): `pages/QuranPage.tsx` (:86-89, :449, :460, :547) + 5 other legacy `pages/*` duplicates (QuranPage, SeerahPage, PrayerGuidePage, QiblaCompassPage, DigitalTasbihPage, HomePage) superseded by `visual-golden` versions.

### Findings — seerah wing completeness audit (backlog #3, evidence base)

- **The seerah wing is already fully functional end-to-end — no dead buttons, no stubs, no empty chapters.** All routes registered and backed by real data:
  - `/seerah` — 8 chapters, each with real multi-paragraph Arabic `details` + 26 chapter timeline events. Reading path, journey (10 stops), chapter stage, event graph.
  - `/seerah/database` — **101 events / 58 people / 32 places / 15 sources / 10 eras** (206 records, all `pending_review`), 6 filters, era rail, event detail with verbatim Quran (Tanzil) + book-level external hadith refs only.
  - `/seerah/terrain?event=` — 7 ghazawat scenes, 5 battle terrains + 8 chapter opening terrains.
  - `/seerah/world?scene=` — 7 walkable Three.js worlds, 4 viewpoints each, travel gates, first-person controller.
- **The "قيد المراجعة" / "مراجعة علمية معلّقة" / "قيد الانتظار — مادة تحريرية محلية" labels are a DELIBERATE, golden-test-locked scholarly-review boundary, NOT a stub.** `seerah-review-checklist.test.ts` locks `signed === 0`, `pending === 206`, exact certainty/precision splits; `seerah-database.test.ts` locks `auditSeerahDatabase() === []` + counts; `seerah-selection-contracts.test.ts` locks the exact `SEERAH_CONTENT_STATUS` notice wording. **Marking records reviewed/approved would break golden tests by design and falsify governance — it must NOT be done.**
- **By-policy thin (not broken):** hadith = local samples / external book-level refs only (no invented numbers/texts); atlas = 9 of 32 places mapped (9/23, 65/30 splits locked); 2 chapters (`prophethood-beginning`, `farewell-hajj`) have only 1 timeline event each (no test forces a per-chapter minimum, so safe to enrich later).
- **Actionable, test-safe follow-ups (deferred, not required for "ready"):** enrich the two 1-event chapters with more stations; decide fate of the never-populated `audioAvailable`/`videoAvailable` chapter fields.
- **Verdict: seerah is READY (real + working). The remaining "review" framing is honest governance, not a defect.**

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
| 1b | No dead / "قيد الإعداد" / "not ready" surfaces anywhere | **IMPLEMENTED AND VERIFIED** | PR #124 (kids 5 cards → real local tools, HEAD `64f8d66`) + PR #125 (tafsir audio button → real `/audio?surah=N` recitation studio, HEAD `65d07453`). **Zero unconditionally-dead surfaces remain in the app.** |
| 2 | Content audit matrix (all public routes) | **AUDIT COMPLETE** | Full route + "not ready" inventory in the Findings blocks above. Orphaned legacy `pages/*` duplicates flagged for future cleanup (text not reachable on any live route). |
| 3 | Seerah chapter completeness | **READY (real + working)** | Seerah wing audit: 8 real chapters + 101-event DB + 7 3D worlds + terrain + journey — no stubs/dead surfaces. The "قيد المراجعة" labels are a test-locked scholarly-review boundary (must not be falsified). See Findings block. |
| 4 | Hadith authenticity + functionality | NOT STARTED | |
| 5 | Real book catalog + reader | NOT STARTED | |
| 6 | Children's story content | NOT STARTED | |
| 7 | Unified media lifecycle | NOT STARTED | |
| 8 | Cross-section integration | NOT STARTED | |
| 9 | DB + ingestion hardening | NOT STARTED | |
| 10 | UX/accessibility pass | NOT STARTED | |
| 11 | Full E2E | NOT STARTED | |
| 12 | Production + presentation readiness | NOT STARTED | |
