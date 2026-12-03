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
| 8 | Cross-section integration | NOT STARTED | |
| 9 | DB + ingestion hardening | NOT STARTED | |
| 10 | UX/accessibility pass | NOT STARTED | |
| 11 | Full E2E | NOT STARTED | |
| 12 | Production + presentation readiness | NOT STARTED | |
