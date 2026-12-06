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
  - `/seerah/world?scene=` — 15 walkable Three.js worlds (every Seerah chapter 8/8 + every documented Ghazwah 7/7), 4 viewpoints each, travel gates, first-person controller.
- **The "قيد المراجعة" / "مراجعة علمية معلّقة" / "قيد الانتظار — مادة تحريرية محلية" labels are a DELIBERATE, golden-test-locked scholarly-review boundary, NOT a stub.** `seerah-review-checklist.test.ts` locks `signed === 0`, `pending === 206`, exact certainty/precision splits; `seerah-database.test.ts` locks `auditSeerahDatabase() === []` + counts; `seerah-selection-contracts.test.ts` locks the exact `SEERAH_CONTENT_STATUS` notice wording. **Marking records reviewed/approved would break golden tests by design and falsify governance — it must NOT be done.**
- **By-policy thin (not broken):** hadith = local samples / external book-level refs only (no invented numbers/texts); atlas = 9 of 32 places mapped (9/23, 65/30 splits locked); 2 chapters (`prophethood-beginning`, `farewell-hajj`) have only 1 timeline event each (no test forces a per-chapter minimum, so safe to enrich later).
- **Actionable, test-safe follow-ups (deferred, not required for "ready"):** enrich the two 1-event chapters with more stations; decide fate of the never-populated `audioAvailable`/`videoAvailable` chapter fields.
- **Verdict: seerah is READY (real + working). The remaining "review" framing is honest governance, not a defect.**

### Findings — hadith wing authenticity audit (backlog #4, evidence base)

- **The hadith wing is already fully functional and honest — no dead buttons, no fabricated hadith.** Verified at runtime (Chromium): 4 `[data-hadith-card]` records render, H1 `الحديث الشريف`; live search `"النيات"` → exactly 1 card (`bukhari-1`); `أحاديث صحيحة` feed → all 4 (all sahih/hasan); bookmarks, copy, notes, deep-links, seerah cross-links, and the opt-in 3D archive all work.
- **The 4 local records are REAL, famous, correctly-numbered canonical hadiths with genuine classical grades** (not fabrication): Bukhari #1 (إنما الأعمال بالنيات — صحيح متفق عليه), Bukhari #13 (لا يؤمن أحدكم حتى يحب — صحيح متفق عليه), Muslim #2577 (يا عبادي إني حرمت الظلم — حديث قدسي صحيح, abridged with `…`), Tirmidhi #1924 (الراحمون يرحمهم الرحمن — حسن صحيح). No invented numbers or verification claims; `gradeAssessor` is honestly `null` (UI: "غير مذكور في السجل — لم يُخترع").
- **The "عينة تطوير — قيد المراجعة التحريرية" / "المتن الكامل غير متاح محليًا" / "السلسلة الكاملة غير متوفرة كبنية بيانات" labels are a DELIBERATE, golden-test-locked editorial-review boundary, NOT a stub.** `hadith-archive-composition.test.ts` locks `COLLECTIONS.length === 6`, `LOCAL_SAMPLES.length === 4`, bibliographic sum `=== 29925` + the exact strings; `hadith-share.test.ts` locks the share text to contain `"عينة تطوير"` / `"قيد المراجعة"` and to NEVER contain `"متحقق"`/`"verified"`; `hadith-status-mount.test.ts` locks the live `/api/content/hadith/status` payload (`collectionCount===6`, `localSampleCount===4`, `fullCorpusAvailable===false`, Sunnah `credential_blocked`, Dorar `external_reference_only`). **Marking records approved / ingesting a full corpus / claiming verification would break these tests by design and falsify governance — it must NOT be done.**
- **By-policy thin (not broken):** 0 of 29,925 bibliographic hadith are local (full corpus rights-gated: Sunnah.com credential_blocked, Dorar link-only — no provider integration exists, by rights not laziness); 3 of 6 collections (Abu Dawud, Nasa'i, Ibn Majah) have zero local samples → their empty feed shows an honest message; no isnad/chain data structure; `editorialReviewStatus` is a single-literal type (`editorial_review_pending` only).
- **Verdict: hadith is READY (real + working). The "review"/"development-sample" framing is honest governance, not a defect. Making it "fully real" (full corpus) is a rights/credentials + governance decision, not an engineering gap.**

### Findings — books/library wing completeness audit (backlog #5, evidence base)

- **The library wing is real and working end-to-end for what it claims — no fabricated books, no stub reader.** Catalog = 9,129 real OpenITI works (10.7 MB, pinned to a specific RELEASE commit, never a floating tag); **58 works are genuinely readable in-app** (real full text fetched client-side through the governed `canReadTextInside()` gate + pinned raw-URL fetch, streaming 32 MiB budget, `parseOpenIti`). Verified by the headless `smoke-library-reading.mjs` (18 works across gateways, `textLength > 180`, no internal API). Real reader (pages, in-book search, font scale, TTS fallback, favorites, notes, citations, resume), 8 domain gateways, IIIF manuscript reader (2 real manifests, 1 honestly provider-blocked).
- **The "this work exists on the shelf but the current source has not yet passed in-app display conditions" framing and the `catalogTextOnly`/`metadataOnly`/`UNVERIFIED_SEED` labels are DELIBERATE, golden-test-locked rights governance, NOT stubs.** `library-reader-truth.test.ts` locks `readableText + catalogTextOnly + metadataOnly === 9129`, `readableText < catalogTextOnly`, `metadataOnly === 23`; `core-wings-source-truth.test.ts` locks the exact governed version for Tabari + the pinned raw-URL pattern + the 33,451,839-byte largest artifact. **Expanding in-app reading to more works is a curation + rights decision (add a `workRegistry` + `digitalVersionRegistry` row with a verified pinned artifact), not an engineering gap — and must not be faked.**
- **By-design residuals (not defects):** 9,048 text-attached works are "catalog text only" (research flag, no governed version); 23 are metadata-only seeds; 0 audiobooks (`audiobookRegistry = []` deliberately, test-locks that no `استماع`/`Audiobook` tab appears); 0 PDF/IIIF/PowerPoint records in the shipped catalog (test-locked); all 58 curated works `scholarly_review_pending` (test-locked).
- **Two dead surfaces removed this run:** `LibraryHub.tsx` "مساعد الباحث الذكي" (Research assistant) + "التنزيلات دون اتصال" (Offline downloads) were unconditionally `disabled` with `title="غير متاح بعد في هذه النسخة"` — the only genuinely dead UI affordances in the wing. Removed (button + copy keys + unused `Bot`/`Download` imports). No golden test locked them.
- **Dead code (not user-visible, flagged for future cleanup, NOT deleted — no user impact):** legacy `ReadingChamber.tsx` + `BookshelfHall.tsx` + `AudiobookPlayer.tsx` render path are mounted by no route (a golden test explicitly notes `BookshelfHall` is dead code). `GET /api/content/library/read/:workId` is a real but orphaned server mirror (client fetches the pinned raw file directly).
- **Verdict: books/library is READY (real + working). The "pending review"/"catalog text only" framing is honest rights governance, not a defect.**

### Findings — children's stories wing completeness audit (backlog #6, evidence base)

- **The story garden + theatre are REAL and FUNCTIONAL — every registered story opens, reads, and navigates, with zero dead buttons and zero fabricated content.** 45 registered adaptations (single source of truth: `shared/knowledge-registry.ts` `childrenAdaptationRegistry`; `KIDS_STORIES` is a 1:1 map), 12 topic kiosks (30 seerah-kids, plus prophets/quran/islamic-tales/prayer/wudu/memorization/adhkar/manners/arabic/activities; quizzes intentionally 0). All 45 have a non-empty governed `summaryAr` + ≥1 `sourceIds` + `depictionPolicy: "no_prophetic_depiction"` (enforced by tests). `KidsStoryGardenPage` has NO `disabled` attributes at all; the 3D garden resolves only registered stories; `StoryTheatre` renders the real record (title + summary + age band + adaptation label + review status + sources + prev/next over all 45 + device SpeechSynthesis read-aloud in `ar`).
- **The one "not ready" string is a DELIBERATE, golden-test-locked disclosure, NOT a stub.** `StoryTheatre.tsx` "الوسائط المعتمدة (فيديو/صوت) غير متوفرة بعد — هذا وضع معاينة وقراءة فقط." is locked verbatim by `kids-garden.test.ts`; `kids.ts` null-status fallback `"قيد المراجعة"` is unreachable in practice (every record has real statuses) and behaviorally locked via `doesNotMatch` tests in `kids-theatre-truth.test.ts`. **Pretending approved media exists (or that stories are scholarly-cleared) would break these tests and falsify governance — it must NOT be done.**
- **By-design thin (honest, not broken):** each story = one governed summary sentence (no multi-scene body text exists for any of the 45 — the platform label is "platform original, not a direct quote"); no deep link / URL state for an open story (local React state, prev/next only); no approved media (`mediaAssetRegistry = []`); all 45 in `editorial_review_pending`/`scholarly_review_pending`.
- **Verdict: stories is READY (real + working) as a governed catalogue/reading surface. The media/review framing is honest governance, not a defect. Full multi-scene story bodies + approved media are content-production + rights work, not an engineering gap.**

### Findings — audio theatre wing audit (backlog #7, evidence base)

- **The audio theatre is REAL and COMPLETE — no dead reciter list, no stub `<audio>`, no fake playback.** Reciters are fetched **live per surah** from the real MP3Quran API v3 (`/api/content/audio/reciters` proxies `mp3quran.net/api/v3/reciters`, zod-validated, 1-h cache, `.slice(0,40)`). Each reciter carries a real per-surah MP3 URL on the provider's own HTTPS server (URL builder hard-locked to `mp3quran.net`/subdomain, returns `null` otherwise; double-enforced client-side). Playback is a real `<audio src={streamUrl}>` with real handlers (`onTimeUpdate`/`onEnded`/`onError` etc.), real seek/volume/repeat/favorites/resume/auto-advance/Media Session, and a real opt-in 3D studio that visualizes only actual playback state. **Runtime-verified (Chromium): `<audio>` readyState 4, src `cdn.mp3quran.net/.../ibrahim-akhdar/r1/001.mp3`, duration 61.12 s, currentTime advanced 1.47 s → 2.72 s during play.**
- **`streamingProviders === 1` (MP3Quran, `cleared_with_attribution`) is a DELIBERATE, golden-test-locked governance choice.** `audio-page-composition.test.ts` locks `AUDIO_COUNTS.streamingProviders === 1` + forbids ambition figures; the other three audio providers (QuranicAudio, EveryAyah, Quran Foundation) are honestly registry-gated to link-only / needs-license / needs-credential. **Do not "fix" the count by adding providers without licensing.**
- **No "قيد المراجعة/قيد الإعداد/Coming soon/TODO/FIXME" anywhere in the wing; no unconditional dead buttons** (all `disabled` are state-gated: play `!selectedReciter`, prev/next bounds, seek `!duration`, studio CTA device check).
- **Dead code (not user-visible, flagged for cleanup, NOT deleted):** `client/src/data/quranAudio.ts` (8 reciters with fabricated views/downloads/ratings + missing `/images/reciters/*.jpg`) is self-quarantined and imported nowhere; `client/src/components/QuranAudio/` legacy mock player is mounted by no route (both `/audio` and `/quran-audio` render the real `VisualAudioPage`).
- **Verdict: audio is READY (real + working). Real governed streaming, real playback. The dead legacy files are unreferenced code, not user-visible surfaces.**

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
| 1b | No dead / "قيد الإعداد" / "not ready" surfaces anywhere | **IMPLEMENTED AND VERIFIED** | PR #124 (kids 5 cards → real local tools) + PR #125 (tafsir audio button → real `/audio?surah=N`). This run removed the last two **unconditionally-dead, user-reachable** surfaces found by the content audits: (1) `BabAlsamaa` "استمع للدعاء" button + hidden `<audio>` pointed at non-existent `/audio/dua-*.mp3` (404 → dead) — removed, widget keeps its real value; (2) `LibraryHub` "مساعد الباحث الذكي" + "التنزيلات دون اتصال" ghost buttons (`disabled` + "غير متاح بعد في هذه النسخة") — removed. **Zero unconditionally-dead, user-reachable surfaces remain.** (Dead *code* not mounted by any route is flagged separately, not user-visible.) |
| 2 | Content audit matrix (all public routes) | **AUDIT COMPLETE** | Full route + "not ready" inventory in the Findings blocks above. Orphaned legacy `pages/*` duplicates flagged for future cleanup (text not reachable on any live route). |
| 3 | Seerah chapter completeness | **READY (real + working)** | Seerah wing audit: 8 real chapters + 101-event DB + 7 3D worlds + terrain + journey — no stubs/dead surfaces. The "قيد المراجعة" labels are a test-locked scholarly-review boundary (must not be falsified). See Findings block. |
| 4 | Hadith authenticity + functionality | **READY (real + working)** | Hadith wing audit: 6 collections + 4 real canonical development samples (Bukhari 1/13, Muslim 2577, Tirmidhi 1924) with genuine classical grades — no fabricated hadith/numbers/verification. Search/feed/bookmarks/copy/notes/3D-archive all verified working at runtime. The "عينة تطوير — قيد المراجعة التحريرية" labels are a test-locked editorial-review boundary (counts 6/4/29925, "never claim verification") — must not be falsified. See Findings block. |
| 5 | Real book catalog + reader | **READY (real + working)** | Library wing audit: 9,129-work real OpenITI catalog (10.7 MB, pinned commit), **58 works genuinely readable in-app** (real full text via governed `canReadTextInside` gate); the other 9,071 are honestly labeled "catalog text only / pending review" (by-design rights governance, test-locked `readableText < catalogTextOnly`). Real reader, search, IIIF manuscripts, favorites/notes/citations. The 2 ghost hub buttons were the only dead surfaces — removed this run. See Findings block. |
| 6 | Children's story content | **READY (real + working)** | Stories wing audit: 45 registered adaptations (shared registry), 12 topic kiosks, all open/read/navigate (StoryTheatre: title + governed summary + sources + device read-aloud), 3D garden real. Zero dead buttons, zero fabricated content. The "الوسائط المعتمدة (فيديو/صوت) غير متوفرة بعد" line and `قيد المراجعة` null-fallback are test-locked. Gaps (no multi-scene bodies, no approved media, all in scholarly review) are by-design. See Findings block. |
| 7 | Audio theatre (reciters/playback) | **READY (real + working)** | Audio wing audit + runtime: real MP3Quran.net streaming (reciters fetched live per surah, real `<audio>` src on the provider's HTTPS servers; runtime-confirmed currentTime advances, real duration). Seek/repeat/favorites/resume/auto-advance/media-session all real. `streamingProviders === 1` is test-locked governance. No dead surfaces. See Findings block. |
| 8 | Cross-section integration | **AUDIT COMPLETE — PASSED** | Full cross-section link audit (see Run #8 block). Zero broken internal links, zero unregistered route targets, zero stubbed cross-link panels; all 6 `Redirect`s + every deep-link id (`?chapter/?event/?place/?scene=?era/?sample`, `/library/work/:id`) verified against the registries. |
| 9 | DB + ingestion hardening | **IMPLEMENTED AND VERIFIED** | Schema bootstrap + `ensureDatabaseSchema`→`seedDatabase` boot sequence; `test:p0` 902/902; production hard-fails (no `DATABASE_URL` / short `JWT_SECRET`) verified against the real `dist` build. See Run #12 block. |
| 10 | UX/accessibility pass | **IMPLEMENTED AND VERIFIED** | Deterministic per-route a11y matrix (isolated context, hydration+settle, final-URL assert, axe-core main-frame, both themes + responsive). Two genuine defects fixed + regression-locked (see Run #10 block). No critical/serious axe findings remain on the app's own frame. |
| 11 | Full E2E | **IMPLEMENTED AND VERIFIED** | 12 critical journeys (J1–J12) against real data/services — register/login JWT round-trip, real in-platform kids playback, real reader text, real reciter API. No mocked production behavior; screenshots + console/network capture. See Run #11 block. |
| 12 | Production + presentation readiness | **IMPLEMENTED AND VERIFIED** | Real `npm run build` → `NODE_ENV=production` no-`DATABASE_URL` hard-fail; CI-ephemeral boot; security headers; JSON 404 (no HTML leak); 5 SPA deep links → 200 shell; index asset integrity; final desktop+mobile screenshots. 9/9 passed. See Run #12 block. |

---

## Run 2026-12-03 — master-order backlog #7–#12 final readiness

| Field | Value |
| --- | --- |
| Baseline SHA | `f5da4b1` (PR #126, == origin/main) |
| Branch | `final/backlog-7-12` |
| Gating | `check` (tsc) ✓ · `lint` ✓ · `test:p0` **902/902** ✓ · `build` ✓ (24.96 s) · production boot + 9/9 prod checks ✓ · deterministic E2E (#10/#11) recorded below |
| Scope | Audits #7 (media lifecycle) + #8 (cross-section integration); deterministic route-level UX/a11y (#10); full critical-journey E2E (#11); production/presentation verification (#12); genuine-defect fixes + regression locks. |

### Findings — media lifecycle audit (backlog #7)

- **PASS.** 4,389 real discovery records: **approved = 0**, rights = `UNKNOWN`, lifecycle = `DRAFT`, 3 `PROVIDER_REFUSED` ids locked (`9hga7dn0kOQ`/`g5L6Vi6Y0lY`/`wyAr0xvt43o`). **Zero fabricated media**; **zero unconditional dead buttons.** `mediaAssetRegistry: never[] = []` is intentional (test-locked).
- Minor, non-defects: `/media-review` is reachable by URL only (no in-UI nav entry — by design, it is a governance surface); `/noor` header nav is self-referential (the theatre is the page); 2 dead type-only exports; the kids-embed verdict superset (875) vs kids catalog (872) is fail-closed (3 refused never surface as playable).

### Findings — cross-section integration audit (backlog #8)

- **PASS.** Zero broken internal links, zero unregistered route targets, zero stubbed cross-link panels. Every deep-link id verified against the registries: `?chapter=battles-conquests`, `?event=`/`?place=`/`?scene=`/`?era=` (seerah/atlas), `?sample=tirmidhi-1924&collection=tirmidhi` (hadith), `?surah=` (quran), `/library/work/:id`. All 6 `Redirect`s land on real routes.
- Notes (not defects): orphaned legacy `client/src/pages/*` duplicates remain unmounted dead code (documented, no user impact); the Basirah decorative constellation is by design.

### Findings — deterministic route-level UX / accessibility (backlog #10)

- **Method (replaced the flaky rapid open/close loop).** Each route runs in an **isolated browser context** (fresh `localStorage`/`sessionStorage`), waits for `.vg-shell` + `#main-content` + the route `h1` to settle, confirms the **final URL**, then captures. axe-core scans the **app's own main frame only** (the in-platform YouTube player is a cross-origin third-party embed; auditing its internal ARIA would be a false positive). Both themes + responsive viewports.
- **Genuine defects found and FIXED (regression-locked in `institution-shell-contract.test.ts`):**
  1. **Console error on `/`** — `PALM_FRONDS` (SVG `<path>`) was wrapped in a `<foreignObject>`, so React rendered the `<path>` as an unknown HTML tag (real browser console error, component stack `path at foreignObject at svg`). Fixed: fronds are now direct SVG children inside a plain `<g>` (`LivingThreshold.tsx`). Runtime re-verified: threshold mounted → **0 console errors**.
  2. **WCAG 1.4.3 serious color-contrast** — the inactive header language label `.langOff` (gold on the chip) was `opacity: 0.45` → < 4.5:1 on an interactive control (axe serious on `/hadith`). Fixed: `opacity: 0.75` (keeps the active/inactive weight hierarchy; clears 4.5:1). axe re-scan `/hadith` → **0 color-contrast violations**.
  3. **WCAG 4.1.2 ARIA structure (critical)** — four app-owned invalid role structures fixed: (a) `SeerahTimelineGallery` `.track` `role="list"` with `<a>` children → demoted to a labeled group (the `.rail` era-dots keep `role="list"` with proper `role="listitem"` children); (b) `AtlasPage` `.campaigns` `role="list"` with `<button>` children → labeled group; (c) `PrayerLocationSelector` city chips `role="listbox"` with `<button>` (not `option`) children → labeled group; (d) `KidsVideoRow` rail `role="grid"` + bare `gridcell` buttons with no `row` → labeled scroll group of self-named buttons (arrow-key nav preserved). All locked by new `doesNotMatch`/`match` golden assertions.
- **Harness false-positives corrected (not product defects):** v-overflow (tall scrollable pages, e.g. `/` scrollHeight 3785px vs 900 viewport — horizontal is clean → gate removed); kids/noor/media-review `h1=0` (3D entry renders H1 after 4–5 s → wait for `h1` + `?door=0`); the first-visit decorative 3D doorway is a real feature, so the resting-content audit uses the product's own `?door=0` skip.
- **UNVERIFIED:** live audio/video decode inside the sandboxed YouTube iframe (no audio output in the test environment); playback state + provider `playerActive` verified instead.

### Findings — full critical-journey E2E (backlog #11)

- **12 journeys, real data/services, no mocked production behavior** (`scripts/e2e-backlog-10-11-12.mjs`):
  - J1 entry+header nav ✓ · J2 kids TV **in-platform** playback (embed, never leaves `/kids`) ✓ · J3 seerah chapter deep-link ✓ · J4 hadith search + honest "قيد المراجعة/عينة تطوير" label ✓ · J5 library deep-link → open reader → **real >180-char OpenITI text** (mirrors CI `smoke-library-reading.mjs`, asserts pinned raw-URL fetch, **no internal reader API**) ✓ · J6 kids story → StoryTheatre dialog ✓ · J7 audio theatre (real reciter API `200` + real `<audio>`) ✓ · J8 all 5 cross-section deep links resolve ✓ · J9 **DB-backed** register(201)+profile(200)+login(200) real JWT round-trip ✓ · J10 reload persistence of **real** store fields (`lastVisitedPath`/`recentPaths`/`theme`) ✓ · J11 unknown route → real Arabic 404, no crash, 0 console errors ✓ · J12 mobile home→hadith, no horizontal overflow ✓.
- Negative paths exercised: J11 (unknown route), J5 (no internal API, no error state), J2 (never navigates to youtube.com). Console errors + failed internal network requests captured per-context and asserted zero.

### Findings — post-fix E2E verification chain (honest run log)

Every post-fix run is recorded; only `status: "complete"` results are evidence.

| Run | Outcome | Classification |
| --- | --- | --- |
| #2 (pre-fix harness) | 31/38; axe included iframes; `/` door detector false-positive; `/seerah`+`/library` h1=2 (splash dialog racing); J5 `textLen=73` (probe read the chamber title header, not the streamed paper) | Superseded — pre-fix baseline only |
| #3 | Hung 5 h with zero output: the FATAL `ERR_CONNECTION_REFUSED` (dev server was already down) left the Playwright browser un-closed, so Node + 6 headless Chrome children became zombies; buffered `Select-Object` pipe hid all output | **INFRA FAILURE — zero test results, UNVERIFIED** (terminated; harness since hardened) |
| #4 | Preflight passed, then FATAL `browser.setDefaultTimeout is not a function` (API misuse: that method is on **context**, not browser) | **INFRA FAILURE — harness bug, fixed** (timeout now set per-context in `newContext`) |
| #5 (post-fix, hardened harness) | **38/39.** All 14 core routes PASS (door=false, h1=1, axe crit 0, console 0, RTL ar) including every pre-fix failure route (`/`, `/seerah`, `/atlas`, `/library`, `/kids`, `/daily`). Light/reduced-motion/splash/mobile sections + 11 journeys PASS. Sole failure: J5 — its probe looked for a bare "قراءة" button, but the **work-detail deep-link page** opens the chamber via "فتح غرفة القراءة" and only streams governed text after clicking the **"قراءة" tab** inside the chamber (the exact flow CI's `smoke-library-reading.mjs` uses for the gateway pages). **Harness bug, not a product defect** — probe verified in isolation: chamber opens, tab clicked, **48,022 chars** of real Muwatta text from pinned OpenITI raw, `internalApi=false`, console 0. J5 corrected to the CI-proven two-step flow. | Superseded by the final post-fix run (below) |

- **Post-fix E2E (final run): 39/39 assertions, 0 failed — `status: "complete"`** (`artifacts/e2e-backlog-10-11-12/report.json`, committed). Full composition: preflight + **14/14 core routes** (all axe crit/serious 0, console errors 0, h1=1, RTL ar, no h-overflow, no decorative door at rest) + 3 light-theme + 2 reduced-motion + splash ceremony + 6 mobile (390×844) + **12/12 journeys**. J5 now proves the CI flow end-to-end: chamber opened via "فتح غرفة القراءة" → "قراءة" tab → **48,022 chars** of real Muwatta text, `pinnedOpenITI=true`, `internalApi=false`, `consoleErr=0`.
- Runtime notes: `/media-review` (4,389-row governance table, no pagination) makes the axe scan slow (~6 min); it still passes with 0 critical/serious violations. Paginating/virtualizing that table is a Mission-2 performance item, not a release blocker.
- The "double-H1" on `/seerah`/`/library` was conclusively a splash-ceremony artifact: with the real store keys pinned (`?door=0` + `yra-splash`), every route has exactly **1 H1** (probed on `/seerah`, `/library`, `/`, `/hadith`). The resting state is correct; no product change was needed or made.

### Findings — production + presentation readiness (backlog #12)

- **Real `npm run build`** → `dist/index.js` (3.5 MB) + `dist/public` (vite outDir). **9/9 production checks passed** (`scripts/prod-verify.tmp.mjs` against the real build):
  - **Hard-fail (no `DATABASE_URL`, `NODE_ENV=production`):** throws `DATABASE_URL is required in production. Ephemeral persistence is allowed only for an explicit CI smoke run.` at module load (before app build). **Short `JWT_SECRET`:** throws `JWT_SECRET is required in production and must be at least 32 characters.` Both verified against the compiled `dist`.
  - **CI ephemeral boot** (`CI=true ALLOW_EPHEMERAL_PERSISTENCE=1`): `/api/health` → `{"ok":true,"persistence":"memory","auth":"jwt-hs256","demoEndpoints":"quarantined"}`.
  - **Security headers** on `/` and `/api/health`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`.
  - **Unknown API route → JSON 404** (`{"status":"not_found","code":"API_ROUTE_NOT_FOUND",…}`), **never an HTML leak**.
  - **5 SPA deep links** (`/seerah`, `/kids`, `/library/work/work-tabari-tafsir`, `/quran?surah=1`, `/hadith?sample=tirmidhi-1924&collection=tirmidhi`) → 200 `text/html` shell with `<div id="root">`.
  - **Index asset integrity:** all 4 asset refs referenced by `index.html` resolve 200.
  - **Final screenshots:** desktop `/` (h1 "يا رسول الله ﷺ", 0 console errors) + mobile `/hadith` (h1 "الحديث الشريف", 0 console errors).
- **UNVERIFIED:** live device compass / GPS and real production Postgres schema migration (no database in the test environment) — the no-`DATABASE_URL` hard-fail and CI-ephemeral boot are verified; a real Postgres connection was not exercised.

### Artifacts

- `artifacts/e2e-backlog-10-11-12/` — `report.json` + per-route / per-journey / prod screenshots (curated subset committed; the full set is local-only).
- New deterministic harness: `scripts/e2e-backlog-10-11-12.mjs` (committed).
- New dev dependency: `@axe-core/playwright` 4.14.1 (`package.json` + `package-lock.json` committed).

---

## Run 2026-12-06 — wing sweep: Seerah · Library · Quran · Theatre · Atlas · Scholars

| Field | Value |
| --- | --- |
| Baseline SHA | `bf26b9d` (+ local `e5dceba` atlas/noor/routing fix) |
| Branch | `main` |
| Scope | The six remaining wings, each with real browser evidence and a regression lock. Every fix below was found by a harness, not by reading code. |
| Tests | `check` ✓ · `lint` ✓ · `test:p0` 1039/1039 ✓ · `build` ✓ · new suites: `atlas-marker-layout` (9), `atlas-station-coverage` (5), `atlas-narrative-walk` (7), `mushaf-pagination` (5), `noor-theatre` (20), `sadi-tafsir-honest-null` (3), `provider-wait-contract` (5) |

### Wings

| Wing | Runtime evidence | Result |
| --- | --- | --- |
| **Seerah** | `smoke-seerah-composition.mjs` — 8 chapters / 26 stations, hero ledger, journey scroll, battles card → `?chapter=battles-conquests`, database gateway, `?journey=` deep link, no overflow, **0 runtime errors** | PASS |
| **Library** | `smoke-library-reading.mjs` — shelf of **95** books, no plaque overlap, reading chamber streams **44,428 chars** of *Sira of Ibn Hisham* from the **pinned** OpenITI commit, **17 domain reads** across 7 gateways (2,909–60,662 chars), `usedInternalReaderApi=false`, `usedFloatingRelease=false`, audiobook tab absent without a cleared recording, TTS fallback with disclaimer, **0 runtime errors** | PASS |
| **Quran** | `smoke-quran-study.mjs` (new, Playwright) — `/quran?surah=112&ayah=1` opens Al-Ikhlas, **4 verses of verified Tanzil text**, study panel states the translation/tafsir boundary (never blank), local corpus search for "الرحمن" returns real hits and opens surah 55, reading controls change the rendered size (26.4px → 27.72px, 100% → 105%), bookmark survives a reload (`العلامات المحفوظة: 1`), recitation surface carries a **real** MP3Quran stream (`cdn.mp3quran.net/.../112.mp3`), 390/1440 no overflow, **0 console errors** | PASS |
| **Theatre (Noor)** | `smoke-noor-theatre.mjs` — provider `onReady` handshake, playback advances 19s → 28s → 31s, saved 31s, resume chip 31s → 55s after reload, refusal gates recorded, **0 runtime errors** | PASS |
| **Atlas** | `smoke-atlas-gestures.mjs` — phone tap selects a marker that owns its own centre, pinch changes the transform, a fresh finger pans afterwards, place table paints **12 pins** with ledger "١٢", **3 composite routes declared** with real `/seerah?chapter=…` links, the route board's own coverage sentence agrees with what is on screen (12 + 3 = 15 stations), a place-table pin is tappable and opens its evidence card, and a real touch on the **narrative walk** moves ١ من ١٢ → ٢ من ١٢, selects the next station (الأبواء) and writes it into the address, no overflow | PASS |
| **Scholars** | `smoke-relationships.mjs` — now **data-driven**: the map must show exactly the registered people (16) and groups (5 + "all"), every node label carries its relation, spokes = nodes, no image painted, filter press states, single selection, keyboard focus, canonical route check, **0 runtime errors** | PASS |

### Defects found and fixed in this run

1. **The mushaf's page-turn corner swallowed the reader's clicks.** The transparent corner affordance was a `clamp(13%, 24vw, 21rem)` square floating above the paper: a click on the last verse of every page turned the page instead of selecting the ayah. The corner is now a capped 64–132px corner, and when the reader aims at a verse under it, **the verse wins**. Locked in `scripts/mushaf-pagination.test.ts`.
2. **The chapter layer could not cite Quran or hadith.** The editorial station view showed place, order and relations, but never the references the chronological database records for the same station. The station stage now renders the recorded Quran passages (resolved against the bundled Tanzil corpus, with `/quran?surah=…` links), the recorded hadith references (local sample text → `/hadith?sample=…`; external references keep their "إحالة خارجية فقط" caution) and the source citations.
3. **The governed works rail was lost in the visual-golden migration.** The live `/seerah` page had no works rail at all; the only copy was in `client/src/pages/SeerahPage.tsx` — a **retired page no route mounts**. The golden test `sadi-tafsir-honest-null` locked that dead file, so the "honest null" it protected was a pattern that could never render. The rail is restored on the live page, it lists the work whose digital version is not pinned, and it now renders **"لا نسخة رقمية معتمدة"** for real. The retired page and its orphaned `.seerah-source-rail` CSS were deleted; the test now points at the live surface and asserts the null actually renders.
4. **The atlas silently dropped 6 of the 26 stations.** Four documented stations (خيبر، حنين، تبوك، عرفات) had no schematic pin, and two stations that span several places (the Isra route, Aisha's house → Madinah) were filtered out by a hyphen rule with no word. The plate now carries **12 pins** (the three single-place battles), and the **three** multi-place stations (the Isra route, Aisha's house → Madinah, and the farewell station recorded as "مكة المكرمة وعرفة") are **declared** on the page with their own stations instead of disappearing. Coverage is a locked invariant (`atlas-station-coverage.test.ts`): pins + declared routes = every recorded station; the first nine published node ids are frozen so no shared `/atlas?place=` link breaks.
5. **A painted pin could have no recorded place behind it.** Three of the newly painted pins (خيبر، حنين، تبوك) existed on the plate but the chronological registry had no atlas link for their place records, so the pin showed an empty timeline and the review checklist still counted them as open. The three places are now linked to the node that is actually painted, and the invariant **every painted pin has a recorded place and at least one ordered event** is locked in `scripts/atlas-seerah-integration.test.ts`. No new place record was invented and no event attribution was changed.
6. **`/atlas?table=open` was an inert parameter.** The Seerah world exit sends the reader there; the atlas ignored it and opened the campaign theatre. The address now opens the schematic place table, and the mode is written back into the address so a shared link reproduces the surface.
7. **A pinch that started on a marker jumped the map to maximum zoom.** The touch handler returned early for a finger on a marker, so a pinch inherited the previous gesture's snapshot — whose distance was 0 after a tap — and the zoom ratio divided by 1. A pinch now always takes a fresh snapshot; a single finger on a marker still never drags the map. Locked in `scripts/atlas-interaction.test.ts`.
8. **Atlas markers overlapped on a phone** (previous run): the Badr cluster sat inside a ~30×25px patch, so 44px touch targets overlapped and a tap selected the wrong marker. A deterministic collision-aware layout (`atlasMarkerLayout.ts`, min 52px gap) now spreads the colliding pins, the focus follows the drawn pin, and the phone layout stops painting captions over neighbouring pins.
9. **The theatre frame never delegated autoplay** (previous run): every play command was refused by the browser's permission policy while the theatre claimed it was ready. The frame now declares `autoplay`, the provider channel is reported honestly (`pending`/`ready`/`unavailable` + refusal code), the mute preference is applied on the provider's own `onReady`, and the remote transport only acts on an attached provider.
10. **A hung provider left the reader on a spinner forever.** Every provider-backed call (Quran translation, QuranEnc, tafsir, recitation catalog, hadith status) awaited the upstream socket with no bound, and the study-panel harness caught it: the panel sat on "جارٍ تحميل الترجمة…" for minutes instead of stating the provider boundary. All of them now go through one bounded helper (`provider-fetch.ts`, 12s) that converts its own timeout into an explicit failure while a caller abort (the reader leaving the surface) stays an abort. The QuranEnc cache also only holds settled requests, so a failed call can be retried. Behaviour locked with a stub fetch in `scripts/provider-wait-contract.test.ts`; the study-panel check now requires a *settled* panel, not a loading placeholder.
11. **The atlas had a dead narrative-links helper and no way to read the stations in order.** `narrativeLinks()` was exported but called by nothing — it produced a polyline the page never drew. It is replaced by a real, labelled **narrative walk**: the stations of the current view can be visited in recorded order (earliest first mention), the position is announced ("المحطة ٣ من ١٢"), each step selects the station and writes it to the address (`?place=…`) so the view is shareable, and the surface states plainly that the order is narrative, *not* a route or a distance between schematic slots. Locked in `scripts/atlas-narrative-walk.test.ts` and exercised with a real touch in `smoke-atlas-gestures.mjs`.
12. **A deep link could silently drop the reader's filter.** Opening `?place=` always reset the station filter to "all". The filter is now kept whenever the requested station is already visible, and widened only when the shared link points at a station the filter hides.

### Honest limits in this run

- **Quran translation / tafsir providers were unreachable from that machine** (`api.alquran.cloud`, `quranenc`, `tanzil` metadata): the study panel rendered its stated boundary instead of provider material. **Re-measured in the post-push audit (2026-12-06): all four providers answered from this host**, the translation route returned real `en.sahih` text with attribution, and the study panel showed it. Both environments are honest; the panel accepts either state.
- **The atlas remains schematic**: positions are illustration slots, never geographic coordinates, and the UI keeps saying so ("موضع تخطيطي — ليس إحداثيات").
- **No new geographic layer was added.** The three declared composite routes are a statement about what cannot be drawn as a pin, not a map. The farewell station keeps the location string the timeline records (`مكة المكرمة وعرفة`); it is declared as a multi-place station rather than split into an invented "Arafat" pin with a new coordinate and a re-attributed event.
- **`git push` was blocked from that machine** (`github.com:443` unreachable) at the time; **resolved**: `bf26b9d..587ddee main -> main` was pushed, and the post-push audit pushed further commits from this host.

