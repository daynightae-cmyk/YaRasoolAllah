# PROGRESS — Mihrab Al-Noor B01–B19 execution ledger

> Updated after each branch. Status vocabulary: `VERIFIED` (built, tested, audited, committed), `IN_PROGRESS`, `OPEN`, `BLOCKED`.

## Execution ledger

| Branch | Name | Route | Reference original | Generated desktop/mobile | Functional tests | Visual audit | Commit | Status |
|---|---|---|---|---|---|---|---|---|
| Hub | واجهة القسم | `/mihrab` | `واجهة القسم.webp` | — | `mihrab-hub-facade.test.ts` (10) | `artifacts/mihrab/hub-facade-*.png` PASS | `a8981401` | VERIFIED |
| B01 | محراب الحفظ | `/mihrab/hifz` | `محراب الحفظ_ جلسة النور اليومية.png` | — | ledger + audit | `artifacts/mihrab/audit/mihrab_hifz-*.png` PASS | `392d1d7c` | VERIFIED |
| B02 | قلاع السور | `/mihrab/fortress` | `design-refs/b02-fortress.png` | BLOCKED (image gen) | audit | `artifacts/mihrab/audit/mihrab_fortress-*.png` PASS | `b2b69226` | VERIFIED (layout) |
| B03 | نهر التكرار | `/mihrab/hifz/river` | `design-refs/b03-river.png` | BLOCKED (image gen) | audit | `artifacts/mihrab/audit/mihrab_hifz_river-*.png` PASS | `b2b69226` | VERIFIED (layout) |
| B04 | أطلس المتشابهات + مقارنة الآيات | `/mihrab/hifz/atlas` | `أطلس المتشابهات القرآنية الفاخر.png` + `واجهة مقارنة الآيات القرآنية.png` | — | `mihrab-atlas.test.ts` (8) + `quran-mutashabihat.test.ts` (9) | `artifacts/mihrab/audit/mihrab_hifz_atlas-*.png` PASS | `392d1d7c` | VERIFIED (comparison = compare grid + diff/recall actions; pending dedicated deep-link audit) |
| B05 | معمل التجويد | `/mihrab/hifz/tajweed` | `واجهة معمل التجويد الفاخرة.png` | BLOCKED (image gen: openrouter credits exhausted; NVIDIA flux3 returned a blank 6KB frame — deleted) | `tajweed.test.ts` (10) + `mihrab-tajweed.test.ts` (9) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_hifz_tajweed-*.png` PASS 1672/1280/1200/768/390 | (this commit) | VERIFIED |
| B06 | خريطة المعنى والتدبّر | `/mihrab/hifz/meaning` | `لوحة خريطة المعنى القرآنية.png` + `خريطة المعنى والتدبّر القرآني.png` | BLOCKED (image gen) | `mihrab-meaning.test.ts` (9) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_hifz_meaning-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B07 | فلك الختمة | `/mihrab/hifz/khatma` | `لوحة فلك الختمة القرآنية.png` | BLOCKED (image gen) | `quran-juz.test.ts` (5) + `mihrab-khatma.test.ts` (8) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_hifz_khatma-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B08 | حلقة العائلة والمعلّم | `/mihrab/hifz/circle` | `لوحة حلقة العائلة والمعلّم.png` | BLOCKED (image gen) | `family-circle.test.ts` (3 server) + `mihrab-circle.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_hifz_circle-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B09 | درع النور | `/mihrab/fortress/shield` | `لوحة درع النور اليومية.png` | — | `mihrab-shield.test.ts` (8) | `artifacts/mihrab/audit/mihrab_fortress_shield-*.png` PASS 5 viewports | `e8053652` | VERIFIED (audit re-run) |
| B10 | الوعي والرقية | `/mihrab/fortress/ruqyah` | `لوحة الوعي بالرقية الشرعية الإسلاميّة.png` | BLOCKED (image gen) | `mihrab-ruqyah.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_fortress_ruqyah-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B11 | المواقيت والقبلة | `/mihrab/service/times` | `لوحة مواقيت الصلاة والقبلة الإسلامية.png` | BLOCKED (image gen) | `mihrab-times.test.ts` (8) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_times-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B12 | طريق الصلاة | `/mihrab/service/prayer` | `لوحة طريق الصلاة التعليمية الإسلامية.png` | BLOCKED (image gen) | `mihrab-prayer.test.ts` (8) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_prayer-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B13 | الصيام والتقويم | `/mihrab/service/calendar` | `لوحة رفيق الصيام والتقويم الهجري.png` | BLOCKED (image gen) | `hijri.test.ts` (6) + `mihrab-calendar.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_calendar-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B14 | ميزان الزكاة | `/mihrab/service/zakat` | `لوحة ميزان الزكاة الإسلامية.png` | BLOCKED (image gen) | `zakat.test.ts` (8) + `mihrab-zakat.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_zakat-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B15 | مكتبة الموثوق | `/mihrab/service/library` | `مكتبة الموثوق الإسلامية الفاخرة.png` | BLOCKED (image gen) | `mihrab-library.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_library-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B16 | مصباح الليل | `/mihrab/fortress/night` | `مصباح الليل_ نوم وسكينة.png` | BLOCKED (image gen) | `mihrab-night.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_fortress_night-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B17 | مصحف للجميع | `/mihrab/service/accessibility` | `لوحة مصحف للجميع بإتاحة وكرامة.png` | BLOCKED (image gen) | `mihrab-access.test.ts` (6) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_accessibility-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B18 | بداية الطريق | `/mihrab/service/begin` | `لوحة بداية الطريق الإسلامية التعليمية.png` | BLOCKED (image gen) | `mihrab-begin.test.ts` (8) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_begin-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| B19 | بطاقات النور | `/mihrab/service/cards` | `لوحة بطاقات النور الإسلامية.png` | BLOCKED (image gen) | `mihrab-cards.test.ts` (7) + `mihrab-audit.mjs` | `artifacts/mihrab/audit/mihrab_service_cards-*.png` PASS 5 viewports | (this commit) | VERIFIED |
| Audio | المكتبة الصوتية | `/mihrab/audio` | — | — | pending audit | — | — | OPEN (audit) |

## B05 — معمل التجويد (this commit)

- Route: `/mihrab/hifz/tajweed` (registered in `App.tsx`, `shared/app-routes.ts`, `public-shell.ts`, `content-language.ts` `arabic_only`, hub wing link).
- Files: `client/src/visual-golden/pages/MihrabTajweedPage.tsx`, `mihrab-tajweed.module.css`, `shared/tajweed.ts`, `scripts/tajweed.test.ts`, `scripts/mihrab-tajweed.test.ts`, `scripts/mihrab-audit.mjs`.
- Data: verbatim verse from `getQuranVerse` (Tanzil Uthmani-min). Rule layer computed by `analyzeTajweed` (deterministic; ghunnah, idgham, ikhfa, iqlab, qalqalah, madd) — segments are indices over the untouched text. Reference work named: «التحديد في الإتقان والتجويد» (أبو عمرو الداني — OpenITI).
- Functions: surah/ayah picker + prev/next, legend with live counts (filter/dim), hide-colors toggle (role=switch), governed recitation stream (MP3Quran, `preload=none`, no autoplay), speed 0.75–1.5 (`playbackRate` + `preservesPitch`), A–B markers + loop, reciter picker, local-only recording (MediaRecorder, consent, revoked on leave, never uploaded), articulation zones schematic (abstract geometry), letter-of-day speech, quiz derived from the verse's marks with local practice counts.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/tajweed.test.ts scripts/mihrab-tajweed.test.ts` 19/19; `node scripts/mihrab-audit.mjs /mihrab/hifz/tajweed B05` AUDIT PASS (5 viewports, 0 overflow / 0 small targets / 0 tiny text / 0 errors).
- Remaining issues: generated reference images blocked (see below). Dedicated mobile comparison screenshot pending.

## B06 — خريطة المعنى والتدبّر (this commit)

- Route: `/mihrab/hifz/meaning` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub wing link).
- Files: `client/src/visual-golden/pages/MihrabMeaningPage.tsx`, `mihrab-meaning.module.css`, `scripts/mihrab-meaning.test.ts`.
- Data: verbatim verse via `getQuranVerse`; governed التفسير الميسر via `/api/content/quran/tafsir?surah=` (QuranEnc, with attribution + rights link); topic search is a normalised literal search over the local `UTHMANI_VERSES` corpus (display untouched).
- Honesty: no lexical lexicon is ingested — the page says so and never invents a root/gloss; the meaning panel points to the governed tafsir.
- Functions: every verse word is a button (gold highlight), pronunciation via speechSynthesis, levels 4–6/7–9/10–12 switch presentation (kids → word only; young → +tafsir; teens → + open reflection prompt), topics (الرحمة/الصبر/الشكر/النور) + literal search + smart chips, results jump to the verse or open the mushaf, daily verse «ابدأ الرحلة».
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-meaning.test.ts` 9/9; `node scripts/mihrab-audit.mjs /mihrab/hifz/meaning B06` AUDIT PASS (5 viewports).

## B07 — فلك الختمة (this commit)

- Route: `/mihrab/hifz/khatma` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub wing link).
- Files: `client/src/visual-golden/pages/MihrabKhatmaPage.tsx`, `mihrab-khatma.module.css`, `shared/quran-juz.ts`, `scripts/quran-juz.test.ts`, `scripts/mihrab-khatma.test.ts`.
- Data: 30-juz standard Madanī boundaries pinned against the corpus by tests; progress only from the visitor's localStorage (`yra-mihrab-khatma-v1`).
- Functions: 30 orbit lantern buttons (lit = completed, current highlighted) + 30-juz grid; ring «X من 30» + bar + remaining; five templates (سور قصار، جزء تبارك، الأربعون يومًا، سورة الكهف أسبوعيًا، وضع رمضان) with pages/day = ceil(604/days); three modes (حفظ/قراءة/استماع); pause/resume; «تسجيل إنجاز الجزء N»; reset; calm family goal (no ranking); local reminder toggle + time + check.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/quran-juz.test.ts scripts/mihrab-khatma.test.ts` 13/13; `node scripts/mihrab-audit.mjs /mihrab/hifz/khatma B07` AUDIT PASS (5 viewports).

## B08 — حلقة العائلة والمعلّم (this commit)

- Route: `/mihrab/hifz/circle` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub wing link).
- Files: `client/src/visual-golden/pages/MihrabCirclePage.tsx`, `mihrab-circle.module.css`, `server/family-circle.ts`, `server/create-app.ts` (mount), `scripts/family-circle.test.ts`, `scripts/mihrab-circle.test.ts`.
- Backend: `/api/mihrab/circle` GET/POST, `/join`, `/consent`, `/settings`, `/submissions`, `/review`, `/report?format=csv|json` — all behind `authenticateToken` (cookie session or bearer). JSON store under `data/` (outside git, `FAMILY_CIRCLE_FILE` override). Server enforces: teacher/child links stay `pending` until parent consent; teacher sees nothing before consent; consent only by parent; child submission only after consent; review only by approved teacher; report only by parent/approved teacher. Covered by 3 server tests (401 anonymous, pending gating, submit→review→report CSV).
- UI: sign-in gate → onboarding (create circle / join with code) → role panels (invitation + copy code + consent buttons, teacher panel, parent panel, family focus/note/pause, report CSV + print, child submission form, submissions list + review note + encouragement chips). Disclosure: «التطبيق معين للأسرة والمعلم، وليس بديلًا عن التلقي والمشافهة».
- Checks: `npm run check` exit 0; `npx tsx --test scripts/family-circle.test.ts scripts/mihrab-circle.test.ts` 10/10; `node scripts/mihrab-audit.mjs /mihrab/hifz/circle B08` AUDIT PASS (5 viewports).

## B10 — الوعي والرقية الشرعية (this commit)

- Route: `/mihrab/fortress/ruqyah` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub wing link).
- Files: `client/src/visual-golden/pages/MihrabRuqyahPage.tsx`, `mihrab-ruqyah.module.css`, `scripts/mihrab-ruqyah.test.ts`.
- Data: Quranic verses (الفاتحة، آية الكرسي، خواتيم البقرة، الإخلاص، الفلق، الناس) fetched verbatim via `getQuranVerse`, never hard-coded; narrated hadith adhkar disclosed as pending verification; no diagnosis, no healing promise, no red (amber warnings).
- Functions: «مزيد من التفاصيل» definition expand, «عرض الأذكار» reader with verse list + read-aloud (speechSynthesis) + link to mushaf + local reading history (`yra-mihrab-ruqyah-v1`), «نصائح صحية», «ميزان الاحتيال», authorities by country chips (مصر/السعودية/الإمارات/المغرب), parents' tips expand.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-ruqyah.test.ts` 7/7; `node scripts/mihrab-audit.mjs /mihrab/fortress/ruqyah B10` AUDIT PASS (5 viewports).

## B11 — مواقيت وقبلة (this commit)

- Route: `/mihrab/service/times` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabTimesPage.tsx`, `mihrab-times.module.css`, `scripts/mihrab-times.test.ts`.
- Reuse: the governed `loadPrayerTimes` (AlAdhan) + cache + `computeNextPrayer` + `qiblaBearing` + `compassCardinal` + `gpsLocation` services and the institution store (`locationId`, `customLocation`, `calc`, `notifyPrayers`) — one prayer authority, not a parallel one.
- Functions: compass (SVG dial, Kaaba centre, needle from qiblaBearing; device heading via `deviceorientationabsolute` when exposed), qibla card (degrees, cardinal, distance to the Kaaba, link to /qibla-compass), city catalog + «استخدام موقعي الحالي» (geolocation on explicit click with denied/error states), method chips (أم القرى/الهيئة المصرية/رابطة العالم الإسلامي), school (الشافعي/الحنفي), five prayer cards + next-prayer countdown + Hijri date + honest offline-cache note, calibration, adhan permission switch (Notification.requestPermission), approximate location card. Provider errors show retry, never synthesized times.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-times.test.ts` 8/8; `node scripts/mihrab-audit.mjs /mihrab/service/times B11` AUDIT PASS (5 viewports).

## B12 — طريق الصلاة (this commit)

- Route: `/mihrab/service/prayer` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabPrayerPathPage.tsx`, `mihrab-prayer.module.css`, `scripts/mihrab-prayer.test.ts`.
- Data: `client/src/data/prayerGuideData.ts` (10 governed steps, legacy baseline, review pending — disclosed) + `worship-tools` helpers (`sanitizePrayerProgress`, `prayerProgressPercent`, `neighbourPrayerStepId`, `groupPrayerSteps`) + shared ledger `yra-prayer-guide-progress-v1`; الفاتحة text from the local corpus (`getQuranChapterVerses(1)`), never hard-coded.
- Functions: current step panel (first incomplete step, prev/next, counter, listen via speechSynthesis, mark complete, provenance note), step list with filters (الكل/الفرائض/السنن), six cards (تعلّمت الوضوء ring, أركان الصلاة, الواجبات والسنن, أذكار الصلاة with Fatiha listen, المصادر expand, إعادة المسار), quiz built from the dataset order, sections list, progress bar.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-prayer.test.ts` 8/8; `node scripts/mihrab-audit.mjs /mihrab/service/prayer B12` AUDIT PASS (5 viewports).

## B13 — رفيق الصيام والتقويم الهجري (this commit)

- Route: `/mihrab/service/calendar` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabCalendarPage.tsx`, `mihrab-calendar.module.css`, `shared/hijri.ts`, `scripts/hijri.test.ts`, `scripts/mihrab-calendar.test.ts`.
- Data: Umm al-Qura calendar via runtime `Intl` (`islamic-umalqura`) — `hijriParts`, `hijriMonthView` (Saturday-first grid, 29/30 days), `daysUntilRamadan`, `sunanForHijri`, `HIJRI_MONTHS`; unit tests pin real conversions (2025-03-01 = 1 Ramadan 1446, 2025-06-26 = 1 Muharram 1447, 2026-02-18 = 1 Ramadan 1447). Disclosure: month starts can differ by local sighting/authority.
- Functions: today Hijri card + fast-today log (localStorage `yra-mihrab-fasting-v1`), month grid with prev/next + today highlight + Ramadan tint, authority select, 5 sunan tiles (today's applicable highlighted), Ramadan countdown, family Ramadan checklist + progress, quick-info links (كتمة/درع/أعمال/صيام).
- Checks: `npm run check` exit 0; `npx tsx --test scripts/hijri.test.ts scripts/mihrab-calendar.test.ts` 13/13; `node scripts/mihrab-audit.mjs /mihrab/service/calendar B13` AUDIT PASS (5 viewports).

## B14 — ميزان الزكاة (this commit)

- Route: `/mihrab/service/zakat` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabZakatPage.tsx`, `mihrab-zakat.module.css`, `shared/zakat.ts`, `scripts/zakat.test.ts`, `scripts/mihrab-zakat.test.ts`.
- Engine (`shared/zakat.ts`): nisab basis = silver (595 g) for Hanafi, gold (85 g) for Maliki/Shafi'i/Hanbali; zakat = 2.5% of (cash + gold·price + silver·price + trade goods − debts) when net ≥ nisab; negative/NaN inputs cleaned; unit-tested (8 cases incl. below-nisab, debts clamp, gold/silver valuation).
- UI: hero with the golden scales + «معين حسابي لا فتوى»; five asset inputs (cash, gold g, silver g, trade goods, debts); school radios (الحنفية/المالكية/الشافعية/الحنابلة); user-entered dated gold/silver prices + date input; detailed result (إجمالي الأموال، مقدار النصاب، صافي المال، «زكاة مستحقة تقريبًا» bar or below-nisab note); references/tips/important cards; localStorage `yra-mihrab-zakat-v1`.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/zakat.test.ts scripts/mihrab-zakat.test.ts` 15/15; `node scripts/mihrab-audit.mjs /mihrab/service/zakat B14` AUDIT PASS (5 viewports).

## B15 — مكتبة الموثوق (this commit)

- Route: `/mihrab/service/library` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabLibraryPage.tsx`, `mihrab-library.module.css`, `scripts/mihrab-library.test.ts`.
- Data: the real governed catalog `client/public/data/library-catalog.v1.json` (9,129 works / 10,695 editions / 13,679 digital versions) through `loadFullLibraryCatalog` + `normalizeCatalogSearch` + `workMatchesCatalogQuery`.
- Functions: search form + category chips (العقيدة/الفقه/الأخلاق/السيرة/الأسرة/الكل — real catalog categories), result cards with title/author/category/death/source, «عرض التفاصيل» → `/library/work/<id>` (real reader route), «المصدر الأصلي» → `work.sourceUrl` when present, load-more, error state + retry, authorities directory by country + link to /sources, source-review counters from the payload (`catalog.counts`) and rights notice.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-library.test.ts` 7/7; `node scripts/mihrab-audit.mjs /mihrab/service/library B15` AUDIT PASS (5 viewports).

## B16 — مصباح الليل (this commit)

- Route: `/mihrab/fortress/night` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «حصن اليوم» wing link).
- Files: `client/src/visual-golden/pages/MihrabNightPage.tsx`, `mihrab-night.module.css`, `scripts/mihrab-night.test.ts`.
- Functions: real 1-second timer ring (15/30/45/60 min), at zero: `audio.pause()` + `speechSynthesis.cancel()` + history entry; volume fades to zero in the last 15 s; gradual screen-dim overlay tied to remaining time; «تلاوة قرآنية هادئة — سورة الملك» via the governed MP3Quran stream (user-started, `preload="none"`, no autoplay) + reciter select; «أذكار النوم» corpus verses (2:255, 112, 113, 114) read via speechSynthesis + readable `<details>`; pause/reset/stop; local history (`yra-mihrab-night-v1`).
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-night.test.ts` 7/7; `node scripts/mihrab-audit.mjs /mihrab/fortress/night B16` AUDIT PASS (5 viewports).

## B17 — مصحف للجميع (this commit)

- Route: `/mihrab/service/accessibility` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabAccessPage.tsx`, `mihrab-access.module.css`, `scripts/mihrab-access.test.ts`.
- Functions: surah picker + ayah navigation «آية X من N» from `getQuranChapterVerses`; cream mushaf page with the verbatim verse; real toggles (font size 24–56 px applied live, comfortable line spacing, high-contrast ink/surface pair via `.contrast`, screen-reader announcement `aria-live`, keyboard arrows + space, switch-style toggles, haptic `navigator.vibrate`); helper language select; reading modes (القراءة فقط / القراءة مع الاستماع); transport (إعادة التلاوة، السابق، تشغيل/إيقاف speechSynthesis، التالي، القراءة الصوتية); localStorage `yra-mihrab-access-v1`.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-access.test.ts` 6/6; `node scripts/mihrab-audit.mjs /mihrab/service/accessibility B17` AUDIT PASS (5 viewports).

## B18 — بداية الطريق (this commit)

- Route: `/mihrab/service/begin` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabBeginPage.tsx`, `mihrab-begin.module.css`, `shared/beginner-path.ts`, `scripts/mihrab-begin.test.ts`.
- Data: seven stations (معنى الشهادتين، الطهارة، الصلاة، الحروف العربية، أقصر السور، الأذكار، أخلاق المسلم), glossary (12 terms), FAQ (5), 28 Arabic letters, short surah list — all in `shared/beginner-path.ts`; the short-surah text and Fatiha come from the corpus; translations come from QuranEnc via `getQuranTranslation(112, lang)` with Türkçe disclosed as unavailable at the source.
- Functions: journey card (progress bar + current stage + counter X/7), station path buttons, station panel (bullets, letters grid, short-surah reader, «أتممت المرحلة», «المرحلة التالية» which completes + advances, reset), glossary search + expand, language chips + «عرض الترجمة», FAQ expand — persisted in `yra-mihrab-begin-v1`.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-begin.test.ts` 8/8; `node scripts/mihrab-audit.mjs /mihrab/service/begin B18` AUDIT PASS (5 viewports).

## B19 — بطاقات النور (this commit)

- Route: `/mihrab/service/cards` (App.tsx, app-routes, public-shell, content-language `arabic_only`, hub «اليوم والعبادات» wing link).
- Files: `client/src/visual-golden/pages/MihrabCardsPage.tsx`, `mihrab-cards.module.css`, `scripts/mihrab-cards.test.ts`.
- Functions: verse fetched from the corpus and verified before any export/share (export/share disabled until verified), live arch card preview (verse + reference plate «سورة X — الآية N» always drawn), kind (آية/ذكر/دعاء), 5 backgrounds, 6 ink colours + contrast slider, font size 24–56, «معاينة البطاقة», real PNG export via canvas `toDataURL` download, share via Web Share files API with honest fallback, saved cards gallery in `yra-mihrab-cards-v1` (restore/delete), «ملاحظة مهمة» disclosure.
- Checks: `npm run check` exit 0; `npx tsx --test scripts/mihrab-cards.test.ts` 7/7; `node scripts/mihrab-audit.mjs /mihrab/service/cards B19` AUDIT PASS (5 viewports).

## Blockers (external, recorded)

- **Image generation**: `generate_image` → OpenRouter "Insufficient credits"; `nvidia-visual.cjs flux3` → HTTP 200 but a blank 6 KB JPEG (deleted). Generated desktop/mobile reference images for branches are therefore **BLOCKED** until a working image provider is available. Original owner references are used for the visual audit instead.
- **Backend for B08 family circle**: server-side role checks/RLS require the project's auth + DB context; will implement API validation with the existing auth middleware when B08 is built.

## Update 2026-12-25 — painted hero plates from the owner artwork set

The owner supplied `ya rasoollallah.zip` (21 PNG masters). Every master was
inspected for the religious guardrails (no generated Arabic text, no human
figure, no logo). Accepted masters were converted to WebP by
`scripts/mihrab-artwork-build.mjs` and recorded with SHA-256 in
`ARTWORK_MANIFEST.json`.

- **Wired (15 hero plates)**: HUB, B01, B03, B04, B05, B07, B08, B09, B10, B11,
  B12, B14, B15, B16, B18 via `MihrabPlate` (absolute, `z-index: 0`, scrim,
  `aria-hidden`, `onError` removes itself so the flat SVG fallback returns).
- **Borrowed bands**: B06 uses a band of `cards/card-lotus.webp` and B13 uses a
  band of `cards/card-crescent.webp` (`position="50% 22%"` shows the crescent) —
  interim reuse until dedicated plates arrive, recorded in `ARTWORK_PROMPTS.md` §4.
- **Wired (5 card backgrounds, B19)**: `cards/card-arches|dome|lantern|lotus|crescent.webp`
  appended after the 5 gradient backgrounds (ids 5..9) so saved cards keep their
  ids; canvas export draws the plate with `cover` + scrim before the verse.
- **Rejected / cropped for the no-generated-script rule**: `a9903dc7` (closed
  mushaf cover medallion calligraphy) not shipped; the open book in `97659545`
  (library) cropped out — the plate is the top 48 % of the master.
- **Still missing (flat SVG for now)**: B02 `fortress-city`/`fortress-gate`,
  B17 `access-hero-parchment`, HUB `hub-verse-scroll`.
- Audit re-run on all 21 mihrab routes × 5 viewports: **all PASS**
  (0 overflow, 0 targets < 48px, 0 text < 14px, 0 console errors, one h1).
- Details and the full mapping: `ARTWORK_PROMPTS.md` §4 + `ARTWORK_MANIFEST.json`.

## Update 2026-12-25 (2) — mobile overlap sweep + UI face + companion dock

Owner directive: no section may overlap or clip on a phone; every section is one
clean block with its icon/art; the UI face must be better; the sources vault
must feel like a steady 3D library with the sources on its shelves.

- **Sources page overlap (root cause):** `.composition` was locked to one desktop
  viewport (`height: 100%; overflow: hidden; 4 fixed rows`), and the ≤1100px
  media query only relaxed `.page`, not `.composition` — on 390×844 the hero,
  the four stats widgets, the six action cards and the records table all
  crammed into ~700px and overflowed into each other. Fix: the mobile query now
  unlocks `.composition` itself (`height: auto; grid-auto-rows: auto;
  overflow: visible`), lets stat panels keep their content (`white-space:
  normal` on lead/note), gives action cards a 48px touch floor, keeps the
  records table in its own bounded 416px scroll, and hides the floating
  `treasuryEnter` (it duplicated the in-flow hero CTA and covered the ledger
  corner). Verified: 0 clipped containers, 0 horizontal overflow at 390.
- **The 3D sources vault was already built and is wired** (`/sources` →
  `SourcesTreasury3D` over `InteriorScene3D`: card-catalog cabinets with brass
  plates + ring pulls, open drawers, manuscript desk, verification shield;
  governed records stay real DOM). Verified rendering on a 390 viewport with
  0 console errors — no new 3D scene was needed.
- **Mihrab hero controls over painted plates:** the hifz stage now uses the
  `strong` scrim, and on phones its three lanterns sit in one ordered block
  with a calm dark veil; the hub niche lanterns row gets the same calm
  gradient band (desktop: a barely-visible floor band, mobile: the main
  readability win). No text or art is painted into any image — the plates stay
  decorative and every label stays DOM.
- **Anees companion vs the mobile nav:** the companion parked on top of the
  shell's fixed bottom dock on every non-kids route (it only knew
  `data-world-dock`). It now measures `data-shell-dock` too, parks above the
  highest dock, and the idle figure-eight is clamped to the same safe
  corridor, so it never crosses the nav while wandering. Kids routes keep the
  separate KidsShell (no adult dock) — unchanged.
- **UI face:** body + `.font-tajawal` now resolve to **IBM Plex Sans Arabic**
  (already served locally from `/fonts`, so no CDN dependency) with Tajawal as
  offline fallback. Display/Quran faces (Aref Ruqaa, Reem Kufi, Amiri, Cairo,
  Scheherazade) are untouched.
- **Gates:** `npm run check` exit 0; mihrab suite 166/166; `npm run test:p0`
  1485/1485 exit 0; `npm run build` exit 0; eslint on the two changed TSX files
  0 errors; 390-viewport captures (home, library, sources, kids, mihrab hub,
  mihrab hifz, values-kids, quran) show no overlapping sections and the
  companion clear of the nav; 1440-viewport captures of the touched pages show
  no desktop regression.
- **Disk:** build leftovers cleaned for the owner's space request - removed 392
  old session dirs (>48h) + 2 586 loose temp files under the approved
  `D:\Temp\opencode` working area (~7.7 GB) and the repo's regenerable `dist/`
  (255 MB, untracked). `ocdb` (session database) and the protected reference
  packs were preserved.

## Update 2026-12-25 (3) — /sources opens in the 3D hall

Owner directive: the treasury itself becomes the default scene of the wing —
entering /sources lands inside a 3D hall instead of on a painted hero.

- **Hall-first view model:** `SourcesView = "treasury" | "registry"`, resolved
  by `initialSourcesView()`: `?view=registry` / `?treasury=0` / `?source=` /
  `?q=` land on the registry; `?treasury=1` (station log + world rail) opens
  the hall; default `auto` = hall on a capable device, registry on
  reduced-motion or a low-capacity device (same rule as the Library arcade —
  the hall stays one explicit tap away via the hero CTA). Every switch is
  reflected in the URL (`treasury=1` / `view=registry`) so refresh, back and
  shared links reopen the same surface. WebGL failure falls closed to the
  registry (`onUnavailable` → `applyView("registry")`).
- **Full-bleed stage:** `#main-content:has(.pageTreasury)` pins the shell's
  content column to the viewport (flex chain through `.vg-page-enter`), so the
  treasury stage resolves a real height without hand-measured offsets: the
  shared interior's fixed card height gives way to the stage (desktop 1184×794
  at 1440×900; phone 390×649 at 390×844 — measured in the browser). The
  registry composition keeps its state in the DOM but leaves the layout while
  the hall is open.
- **Record card:** stays the governed DOM record (same honesty lines, same
  drawer filter over the real registry, same inspection links). On wide
  screens it docks beside the hall as an in-flow HUD item (inline-end, under
  the exit buttons) so it never covers the badge, station note, travel rail
  or disclosure (measured: 0 rect intersections at 1440×900, 1280×720 and
  390×844). On phones it folds into one titled line and opens as a sticky-head
  sheet; the record details come first, the drawer filters last, and the
  drawer chips stay reachable even when a drawer is empty.
- **Companion:** new generic `[data-anees-yield]` marker lets a surface that
  owns the viewport (only when the marker actually has a box) fade the
  companion out; the phone hall uses it, the desktop hall parks Anees in the
  empty top-right art under the badge. On the phone registry the hero seat
  moved into the ledger's empty left half so it no longer sits on the title.
- **Phone graphics budget:** `InteriorScene3D` now computes a handset budget
  (coarse pointer + viewport < 720px → `pixelRatioCap: 1`, 30fps cadence,
  shadows off) passed through the existing `ThreeRuntime` opt-in options — no
  new renderer, the runtime still owns adaptive resolution. Verified on 390px:
  `data-three-pixel-ratio=1.00`, `frame-interval=33.3`, quran/audio/treasury
  scenes all `running` with 0 console errors.
- **Escape:** the interior shell now also listens on `window` for Escape (the
  hint already promised it) and skips events owned by the overlay card or any
  open dialog/input, so leaving the hall works even after the entry button
  unmounts.
- **Removed duplication:** the floating `.treasuryEnter` button was deleted
  (its media-query hide never won the cascade and it covered the ledger
  corner); the single hero CTA carries `data-visual="sources-treasury-enter"`.
- **New contract test:** `scripts/sources-hall-first.test.ts` (6/6).
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on the three changed TSX files;
  mihrab suite 166/166; `npm run test:p0` 1485/1485; `npm run build` exit 0.
- **Still blocked:** the 4 remaining hero plates (`hub-verse-scroll`,
  `fortress-city`/`fortress-gate`, `meaning-hero`, `access-hero-parchment`).
  Re-probed the NVIDIA FLUX 3 helper on 2026-12-25: HTTP 200 but an identical
  6 428-byte blank black JPEG (same SHA-256) for two different scene prompts -
  the provider is unusable for artwork until it returns real frames or the
  owner supplies masters.

## Update 2026-12-26 — phone/tablet sweep: real overflow breaks + Seerah image budget

A fresh sweep of 27 routes at 390×844 (phone), 1024×768 and 768×1024
(tablet/laptop) found real layout breaks that no earlier pass had covered.

- **`/prophetic-day` was broken on every phone.** The page grid had an
  implicit `auto` column and `.main` used `margin: 0 auto` — a grid item with
  auto margins is sized to fit-content, which resolved to the day's
  min-content (683 px) and clipped the hero, the alcove and every card from
  the left. Fix: `grid-template-columns: minmax(0, 1fr)` on the page, hero
  and `.main` (`width: 100%` + `justify-self: center`), `min-width: 0` on the
  copy/main, wrapping alcove header + nav, and a ≤560 px phone block for the
  alcove gutters (cartouche, principle, application, prompt, nav, read
  toggle). Verified: hero 390/390, no element wider than the viewport.
- **`/basirah` overflowed on phones.** `.desk`'s single column was `1fr`
  (= minmax(auto, 1fr)); the surface's min-content (404 px) widened the whole
  desk to 441 px and cut the search box, chips and result cards. Fix:
  `minmax(0, 1fr)` on `.desk` / `.resultCard` (≤900 px), `.lanes` and
  `.resultList`, `min-width: 0` on `.surface`, `.rail`, `.lane` and the
  search input. Verified: no element wider than 390.
- **`/audio` select overflow.** The riwaya `<select>` in `.readingFilter`
  sized itself to its longest option (449 px). Bounded to its panel
  (`width/max-width: 100%`, `min-width: 0`, ellipsis).
- **Cut texts restored:** the adhkar landing's honesty `.scope` note is no
  longer clamped to two lines (it was cut mid-sentence), and the
  `/mihrab/service/prayer` card now shows the complete Fatiha from the
  certified mushaf (the 4.2em `overflow: hidden` clamp is gone).
- **Seerah first paint −1.6 MB on phones.** The explore rail rendered ten
  cards that all shared the viewport's vertical band, so `loading="lazy"`
  fetched all ten chapter plates (~2.2 MB) at once. New `RailImage`
  (IntersectionObserver, honours the rail's own clipping) loads art only for
  cards inside the visible window: measured on 390 — before scroll 0 rail
  images, rail in view 4 loaded, after scrolling the rail the next ones load;
  page image transfer dropped from ~2.3 MB to ~650 KB.
- **Tablet/laptop sweep:** 1024×768 and 768×1024 across the same routes show
  no document overflow — only decorative SVG glows / cover-fit plates inside
  their clipped containers.
- **Remaining by design (not defects):** `.portalName` two-line clamp in the
  library gate tiles, the ayah preview `textClamp` with its "open in mushaf"
  link, the horizontally scrollable quran mode tabs, and the horizontal
  chapter/sundial strips (scroll affordance, not clipping).
- **New contract test:** `scripts/responsive-layout-contract.test.ts` (5/5).
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `SeerahPage.tsx`; mihrab suite
  166/166; targeted suites 112/112; `npm run test:p0` 1485/1485; `npm run
  build` exit 0.

## Update 2026-12-26 (2) — procedurally rendered 3D plates for the five plate-less heroes + fully local UI font

Every section the owner flagged now opens on a real scene: the five pages that
still had no hero plate (the hub verse leaf, B02 fortress, B06 meaning, B13
calendar, B17 accessibility) received plates rendered as actual 3D scenes in
the project's own pipeline — not generated raster art and not flat SVG.

- **New 3D plate pipeline:** `scripts/mihrab-3d-plates.lab.js` (Three.js scene
  builders: parchment scroll + inkwell + lantern; night fortress city with a
  luminous river and glowing paths; the fortress gate with warm portal glow;
  the meaning desk parchment; the accessibility mushaf parchment; the calendar
  crescent-and-lanterns sky) bundled by `scripts/mihrab-3d-plates.mjs`
  (esbuild -> headless Chromium WebGL with UnrealBloom + RoomEnvironment ->
  1600x900 PNG -> ffmpeg libwebp). Renders are reproducible and recorded with
  SHA-256 in `docs/mihrab-delivery/ARTWORK_3D_MANIFEST.json` (webgl=true).
  Religious guardrails hold: no Arabic text, no human figures, no logos in any
  plate - all labels stay DOM.
- **Wiring:** `MihrabMeaningPage` (meaning-hero replaces cards/card-lotus),
  `MihrabCalendarPage` (calendar-hero replaces cards/card-crescent),
  `MihrabFortressPage` (fortress-gate behind the page title + fortress-city
  behind the citadel stage), `MihrabAccessPage` (access-hero-parchment behind
  the hero), `MihrabHubPage` (hub-verse-scroll as a quiet multiply-blend
  watermark inside the verse leaf's gold ring). All previous SVG fallbacks
  stay in the DOM; `MihrabPlate` still removes itself on load failure.
- **UI face fully local:** IBM Plex Sans Arabic 400/500/600/700 (arabic+latin
  subsets, OFL licence already shipped) now served from `/fonts` via
  `unicode-range` @font-face in `index.css`; IBM Plex removed from the Google
  Fonts CDN links in `index.html`. Site typography no longer depends on the
  network and verified in-browser: `document.fonts.check` true for 400/600/700.
- **Contract updated:** `mihrab-artwork.test.ts` now covers the 3D manifest
  (size + RIFF/WEBP + sha fields), the no-orphan rule across both manifests,
  and the new wiring (meaning/calendar/fortress/access/verse-leaf plates);
  card plates stay reserved for B19 cards. Suite 167/167.
- **Visual audit (real runtime):** dev server 3039, Playwright at 1440x900
  and 390x844 across `/mihrab`, `/mihrab/fortress`, `/mihrab/hifz/meaning`,
  `/mihrab/service/accessibility`, `/mihrab/service/calendar`: plates load,
  scrims read, no phone overflow, no cut text.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on the five touched pages;
  mihrab suite 167/167; `npm run test:p0` 1485/1485; `npm run build` exit 0.

## Update 2026-12-27 — /relationships opens on its own 3D desert-camp scene

A sweep of /atlas, /relationships, /library, /basirah, /prophetic-day and
/quran at 1440x900 and 390x844 (0 px overflow in every case) found one hero
still reading as a flat dark block: «الشخصيات والعلاقات» had only a CSS
gradient header.

- **New 3D plate `family-camp`** (`buildFamilyCamp` in
  `scripts/mihrab-3d-plates.lab.js`): a four-sided canvas tent lit by a
  campfire, ember glow, stone fire ring, lantern on a pole, rolling dunes and
  a star field — no human figures, no text, no logos. 1600x900, WebP,
  recorded in `ARTWORK_3D_MANIFEST.json` (7 plates now).
- **Wired:** `RelationshipsPage` places `<MihrabPlate name="family-camp"
  scrim="strong">` inside its header; the header content lifts to z-index 1.
- **CSS Modules gotcha fixed:** a bare `.mh-plate` inside `:not()` is
  localized and stops matching, which pulled the plate into normal flow
  (giant hero). The header now resets the plate explicitly through
  `:global(.mh-plate)` (absolute, inset 0, z-index 0) and lifts children with
  `.head > *`. Verified in the running app at 1440 and 390: plate loads,
  title and lede read over the strong scrim, no overflow.
- **Contract:** `mihrab-artwork.test.ts` gains a guard for the relationships
  hero plate and the `:global(.mh-plate)` reset; suite 168/168.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `RelationshipsPage.tsx`;
  mihrab suite 168/168; `npm run test:p0` 1485/1485; `npm run build` exit 0.

## Update 2026-12-27 (2) — /daily-verse rebuilt on the house identity

A sweep of the remaining top-level and secondary routes (/seerah, /hadith,
/daily, /who-is-muhammad, /sunnah, /character, /sources, /home, /tafsir,
/quran-audio, /books, /digital-library, /five-pillars, /women-in-islam,
/prayer-guide, /24-hours, /islamic-knowledge) showed every one of them on the
emerald/gold house identity — except `/daily-verse`, which was still the
legacy light template (white cards, blue/purple gradients, emoji, Tailwind
slate text). Rebuilt its whole surface, logic untouched:

- **New 3D plate `dawn-verse`** (`buildDawnVerse`): a stone mihrab arch with
  gold trim framing a horizon of domes and minarets at sunrise, two lanterns
  in the arch corners, and an open mushaf (red cover, cream pages, gold
  illumination strips) on a low wooden kursi in the foreground. 1600x900,
  WebP, recorded in `ARTWORK_3D_MANIFEST.json` (8 plates now).
- **New skin** `client/src/visual-golden/pages/DailyVersePage.module.css`:
  emerald night panels, gold-edged cards, Amiri/Aref Ruqaa display type,
  re-skinned Radix tabs, selects, inputs and switches (gold pill when on,
  dark pill when off, RTL slide), widget previews restyled, responsive
  2-column -> 1-column at 1080 px, phone tab grid 2x2.
- **Page rewrite (markup only):** every state, handler and contract string
  kept — `getDailyVerse` + `dailyVerseDayKey` query, share actions
  (WhatsApp/Telegram/copy/share), `data-honesty="no-reward-claim"` block,
  contacts CRUD in localStorage, share stats, tabs, QR download, assistant
  boundary wording («مساعد تعليمي… ليس مفتياً ولا مصدرًا معتمدًا»), all
  Switch `aria-label`s. Buttons became real `<button type="button">` and the
  QR «تحميل الصورة» became a real download link; widget CTA links home, and
  the assistant CTA links to `/basirah`. Added an explicit note that the
  widget preview is illustrative (activation happens in the mobile app).
- **Verified in the running app** (Playwright, dev 3039): plate loads,
  overflow 0 px at 1440/768/390, all four tabs switch and render (share,
  widget, settings screenshots), verse reads from the local corpus, Arabic
  text (no mojibake — one PowerShell encoding slip was caught and fixed with
  a UTF-8 Node merge).
- **Contract:** `mihrab-artwork.test.ts` gains a `/daily-verse` guard (plate
  + skin + `:global(.mh-plate)` reset + legacy shell absent); suite 169/169.
- **Targeted tests:** daily-verse-honesty + assistant-authority-boundary +
  multilingual-closure + public-shell-routes 52/52.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `DailyVersePage.tsx`;
  mihrab suite 169/169; `npm run test:p0` 1485/1485; `npm run build` exit 0.

## Update 2026-12-28 — /bab-alsamaa-settings rebuilt on the house identity and moved into the visual shell

A sweep of the last unvisited routes (/daily-reminders, /digital-tasbih,
/audio, /24-hours, /sunnah, /character, /islamic-ai-management,
/al-mufti-al-mubeen, /bab-alsamaa-settings, /access, /login, /home) left
exactly one page on the legacy template: «إعدادات باب السماء» was still the
purple/indigo Tailwind card layout and still rendered inside the old
`AppLayout` instead of the institutional shell.

- **New 3D plate `heavens-gate`** (`buildHeavensGate`): a pointed stone arch
  with a gold trim band and carved lintel, two brass-studded golden leaves
  swung open on a warm flood of light, a lit threshold with low steps, a lamp
  on either side and a star field above — no text, no figures. 1600x900, WebP,
  recorded in `ARTWORK_3D_MANIFEST.json` (9 plates now).
- **New skin** `client/src/visual-golden/pages/BabAlsamaaSettingsPage.module.css`:
  emerald night panels, gold-edged cards, Aref Ruqaa display type, re-skinned
  tabs, selects, time inputs, switches (gold pill when on / dark when off, RTL
  slide), mood bars and dominant-mood panel; 2-col -> 1-col at 1080 px, phone
  tab grid 2x2.
- **Page rewrite (markup + UX only):** every hook and contract kept —
  `useBabAlsamaa` toggle (real Notification permission flow, with an inline
  notice when the browser denies instead of `alert`), frequency + quiet-hours
  save, notification-type switches, random / emotional / night mode switches,
  notification test + open-gate, analytics (visits by source, last visit,
  usage history, notification history, clear), mood distribution + tips +
  open-gate recommendation, JSON export/import backup, reset settings, clear
  all data (inline status notes instead of `alert`/`confirm`; all data
  clearing now also keeps the notification settings in sync).
- **Shell move:** `/bab-alsamaa-settings` is now a canonical visual path
  (`public-shell.ts`), the route renders inside `VisualRoute` in `App.tsx`,
  and `INTENTIONAL_APP_LAYOUT_PATHS` keeps only `/dashboard`. Contract test
  `public-shell-routes.test.ts` updated (11/11 with sitemap contract).
- **Live refresh:** `useBabAlsamaa` now dispatches
  `bab-alsamaa-analytics-updated` on `openBab` / `clearHistory` and the
  analytics hook listens for it plus a 60 s poll, so the hero counters and
  history update immediately after opening the gate or clearing data
  (verified: manualOpens 0 -> 1 without reload).
- **Verified in the running app** (Playwright, dev 3039): plate loads, 0 px
  overflow at 1440 / 768 / 390, all four tabs render (notifications,
  analytics, mood, advanced), open-gate persists analytics + lastOpened,
  quiet hours save to `spiritual-notifications-settings`, reset restores
  23:00–06:00, no console errors.
- **Contract:** `mihrab-artwork.test.ts` gains a `/bab-alsamaa-settings` guard
  (plate + skin + `:global(.mh-plate)` reset + legacy shell absent +
  VisualRoute); suite 170/170.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `BabAlsamaaSettingsPage.tsx`
  and `useBabAlsamaa.tsx`; mihrab suite 170/170;
  `public-shell-routes` + `sitemap-contract` 11/11; `npm run test:p0`
  1485/1485; `npm run build` exit 0.

## Update 2026-12-28 (2) — inner details for the long sections: /seerah selected-station overlap fix + reader motion

A visual pass over the two longest sections (/quran, /seerah) at 1440 and 390
found one real layout defect and two motion opportunities.

- **Fixed: `/seerah` overlapped its own sections when a station was selected.**
  The hub is contracted as a one-viewport composition (`height: 100dvh`,
  `overflow: hidden`, five fixed rows with `minmax(0, fr)`), but choosing a
  station (`?event=`) injects the full `eventStage` detail (1072 px tall) as a
  sixth grid child. On 1440x900 the detail overlapped the explore rail and
  the page could not scroll (document height 937 vs content 1657). Fix: when
  `selectedEvent` is set the page root gets `pageScroll`
  (`grid-template-rows: none; grid-auto-rows: auto; height: auto;
  overflow: visible; overflow-x: clip`, also inside the 760 px phone block).
  The default hub keeps its one-viewport composition byte-for-byte.
  Verified: 1440 doc height 900 -> 2268 with zero overlap (journey band 441–615,
  chapter detail 624–2017, explore rail 2027–2217); 390 scrolls the full
  2748 px inside the shell's `main` scroller (previously clipped at 844).
- **Motion, /quran:** the mushaf sheet unfolds once per surah
  (`key={chapterNumber}` on the root section + `mushafUnfold` 520 ms
  perspective rise) and the active ayah gets a single 900 ms gold breath
  (`ayahMark`). Both are explicitly disabled under reduced motion
  (`anim: none` verified in-browser via `reducedMotion: "reduce"`).
- **Motion, /seerah:** a chapter switch replays a soft 420 ms
  `chapterReveal` on the four detail columns (`key={chapter.id}`), also
  disabled under reduced motion.
- **Verified in the running app** (Playwright, dev 3039): surah 1 -> 2
  re-runs `mushafUnfold`; chapter chip switches to `?chapter=secret-public-dawah`
  and re-runs `chapterReveal`; no console errors; 0 px horizontal overflow on
  both pages at 1440 and 390.
- **Contracts:** `seerah-page-composition.test.ts` gains the `pageScroll` and
  `chapterReveal` guards; `mushaf-pagination.test.ts` gains the unfold +
  ayah-mark guards (including the reduced-motion switches). Targeted suites
  56/56.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `SeerahPage.tsx` and
  `QuranMushafBook.tsx`; `npm run test:p0` 1485/1485; `npm run build` exit 0.

## Update 2026-12-28 (3) — deeper detail pass: /mihrab/hifz stage, /quran study tools, companion parking

Three measured defects found and fixed in the long-form sections, plus the
reader chrome polish.

- **`/mihrab/hifz` — the first lantern hid behind the session card.** The
  session card overlays the inline-start side of the stage (`position:
  absolute`, `width: min(350px, 32%)`), but the lantern row was centred across
  the full stage width. Measured overlap at 1440 / 1280 / 1181 px. Fix: at
  `min-width: 1181px` the stage reserves the card column
  (`padding-inline-start: calc(min(350px, 32%) + clamp(16px, 2.4vw, 34px) + 8px)`).
  Verified: 0 overlaps at 1440 / 1280 / 1181, 0 px horizontal overflow.
- **`/mihrab/hifz` — on phones the «خطة جلسة اليوم» card fell after the week
  strip.** A leftover `order: 2` pushed it below the strip and stat tiles
  (measured card top 1086 > strip 571 at 390). Removed; the card now follows
  the stage immediately (card top 571, strip 1181) by DOM order.
- **Anees parked on the header on desktop (all pages).** `measureHome` read
  any `[data-shell-dock]` rect even when the mobile nav is `display: none`;
  a hidden dock reports `top: 0`, so the companion computed the bottom as
  blocked and parked at `y: 12` — on `/quran` that sat over the section tabs
  (a tap on «التدبر» opened Anees instead of switching tabs). Fix: skip docks
  with a zero rect (`rect.width <= 0 || rect.height <= 0`). Verified at 1440
  (Anees bottom-right at y 700), 1280 (602), 390 (649); all section tabs now
  switch (pressed state changes for every tab).
- **`/quran` study tools — native white selects inside the night chamber.**
  The two translation pickers (and every other select on the page) rendered
  with OS chrome (`appearance: auto`) on Windows/Chromium. Skinned: dark fill,
  gold border, gold chevron on the inline end, dark option list colours, focus
  ring. Verified in the study tab screenshot.
- **Contracts:** `responsive-layout-contract.test.ts` gains four guards (hifz
  stage reservation + no explicit order, companion zero-rect dock skip, quran
  select chrome); 8/8.
- **Gates:** `npx tsc --noEmit` 0; eslint 0 on `AneesCompanion.tsx`,
  `QuranPage.tsx`, `MihrabHifzPage.tsx`; mihrab + responsive + shell +
  sources-hall suites 194/194; `npm run build` exit 0.

## Update 2026-12-28 (4) - gate restoration + /digital-tasbih horizontal overflow root cause

- **Gates restored on `main` (`1c860ae3`):** enrolled
  `scripts/mihrab-3d-plates.mjs` in the Playwright browser-globals eslint block;
  `smoke-visual-golden.mjs` selects the shell `<header>` outside the sidebar
  `<aside>` (the sidebar logo area is now a `<header>`); `useLeafFit` re-measures
  on the mushaf `animationend` (the 520 ms unfold transform scaled the rects and
  left the 768px leaf ~3.6 px overfull). Quality Gates + Visual Golden Verify
  green on `1c860ae3`; full golden smoke 48/48 locally.
- **`/digital-tasbih` overflow (frozen finding, now fixed in `7dad7c1b`):**
  `.aurora` bleeds `-2rem` each side, and `overflow-x: hidden` made `.page` a
  scroll container 32px wider than its client width (1184 vs 1216 at 1440), so a
  focus jump could shift the deck and clip «أذكار المسبحة» at the right edge; on
  phones the rotated bead slots added ~13px. Fix: the aurora lives inside its
  own `.backdrop { overflow: hidden; z-index: -1 }` (same box, same paint),
  `.page` uses `overflow-x: clip` (never a scroll container), and at ≤640px
  `.orb { overflow: clip; overflow-clip-margin: 22px }` keeps the halo and bead
  slots inside the page padding. Contract locked in `scripts/worship-tools.test.ts`
  (16/16).
- **Verified** on the production build at 1440 / 1024 / 768 / 390:
  `scrollWidth == clientWidth`, `scrollLeft` stays 0 even when assigned,
  `#tasbih-presets` stays fully inside the page, preset selection + counter work,
  0 console errors; `tasbih-390-ltr` golden case passes.
- **Gates:** `tsc` 0; eslint 0 on the changed files; `worship-tools.test.ts`
  16/16; `npm run build` exit 0; CI on `7dad7c1b` — Quality Gates success,
  Visual Golden Verify success.

## Update 2026-12-29 (1) - owner structural phase: kids sidebar, mihrab one-block, atlas no-scroll, reader bridge + production ESM fix

Four owner-directed structural changes landed, plus two production defects the
CI exposed. All verified against the production build and pushed to `main`.

- **Kids worlds sidebar (`8f48c693`)** - the children's pages now carry a
  child-owned sidebar: a fixed rail at >=1180px and a drawer with scrim below,
  listing the worlds from `WORLD_LIST` only. It is not the adult
  `InstitutionSidebar`; the T-004 separation contract (with the new sidebar
  assertions) passes 39/39. Verified at 1440 (rail at x=0, w=244, active
  state, navigation) and 390 (drawer open, Escape close).
- **Mihrab one no-scroll block (`de1b09a7`)** - `MihrabWorkspace` wraps every
  `/mihrab*` route in `VisualRoute`: it measures the real shell-available
  height (same technique as Home), hosts a persistent section rail and an
  internal scroll pane, and section moves swap content inside the block. The
  hub is rewritten as a 4-row contained facade. Verified at 1440:
  `docH == innerH == 900`, hub exactly 767/767 in the pane, zero document
  scroll, section swap and deep links render inside the same workspace;
  facade + T-005 link contracts hold.
- **Server-side reading desk (`6ec8a78f`)** - `/api/content/library/read/
  :workId?full=1` now serves cleared `TXT_MARKDOWN` editions indexed from the
  pinned 9,129-work catalog (`OPENITI_RELEASE_COMMIT
  cfc4157a3cf2054c0888f133970a4eaa3e22e58c`); the client tries the server
  first and falls back to a direct pinned fetch for curated registry works.
  In-app readable works: 58 -> 9,106. The chamber opens straight to the text
  for readable books, carries a labeled back button, and
  `/library/work/:workId` deep links auto-open once per visit. Verified:
  Diwan `JK007501-ara1` -> 18 paragraphs ready, back label رجوع, unknown id
  -> 404; 95/95 library test files pass.
- **Atlas one-block restructure (`3da7b4f1`)** - the map stage now owns the
  frame and never scrolls: absolute stage in a fixed-height block, and the
  reference content (hero ledger, era rail, detail board, events deck) opens
  in overlay sheets above a sheet dock inside the same block. Verified at
  1440 and 390: `docH == innerH`, stage top 77/73 with every sheet open,
  every scroll attempt moves nothing, Esc closes sheets, no horizontal
  overflow, zero console errors; 73/73 atlas contract tests pass.
- **Production ESM defect (scheduled probe, fixed in `ebcea88d`)** - the
  scheduled Production Content Probe caught `/api/content/*` 503ing on
  `www.yarasoolallah.it.com`: `Cannot find module '/var/task/
  shared/quranChapters'`. Vercel serves the content function as plain ESM,
  whose loader does not resolve extensionless relative specifiers the way the
  local esbuild bundle does. 25 shared-module imports + 34 server test imports
  now carry explicit `.js` extensions; `scripts/vercel-esm-imports.test.ts`
  locks the contract into `test:p0`; the seerah-p03a graph walker maps `.js`
  specifiers to `.ts` sources like the bundler. Full P0 suite 1491/1491.
- **Reading-chamber governance labels (fix in `6e22f0be`)** - text-first
  opening hid the governed rights/format labels in the details tab and broke
  the `library-reader-1440-ltr` golden case. The reading identity now carries
  "Rights state: Cleared with attribution" and "Format: Structured digital
  text" from the actually-loaded version (catalog record while loading); the
  stale `/library` evidence anchors in `content-language.ts` follow the fields
  to their new lines. Full 48-case visual-golden smoke suite passes locally.
- **State:** `main == origin/main == 6e22f0be`. Quality Gates + Visual Golden
  Verify running on `6e22f0be` (both failed on `3da7b4f1` for exactly the two
  defects fixed above; local equivalents green). Deploy Production still
  skipped (no Vercel credentials) - production deploy NOT VERIFIED; the ESM
  fix is the commit that should heal the next Production Content Probe run.

## Update 2026-12-29 (2) - library smoke contract accepts the server desk + production probe healed

- **Library smoke contract (`cc14c846`)** - the browser gate's two delivery
  assertions were written against the pre-server-desk world and now rejected
  the governed server reading desk (and vice-versa). Both gates A-D accept the
  server desk **or** a direct pinned fetch as delivery, but still require the
  pinned `OPENITI_RELEASE_COMMIT` proof (`rawUrlIsPinned`) and reject floating
  releases; the threshold dismissal now polls instead of one best-effort
  click. Verified: full library smoke 17 domain reads (gates A, B, C, D, I, J,
  K, P, N incl. the 7 MB `openiti_work_0310Tabari.Tarikh` served in ~3 s),
  every read `usedInternalReaderApi: true` and `rawUrlIsPinned: true`, 0
  runtime errors.
- **Production healed and VERIFIED** - Deploy Production ran on `cc14c846`
  (success) and carried the ESM fix (`ebcea88d`) to
  `www.yarasoolallah.it.com`. `npm run probe:prod` against the live alias:
  all 4 governed content routes (`/api/content/status`, `/api/content/
  quran/surahs` 114 items, `/api/content/hadith/status`, `/api/content/
  audio/reciters`) answered 200 - the 503s from the scheduled probe are gone.
- **CI:** Quality Gates + Visual Golden Verify + Deploy Production all green
  on `cc14c846`.

## Update 2026-12-29 (3) - account-backed personal-state sync (first backend/data slice)

A signed-in visitor's institution store (theme, language, favorites, notes,
journey, reading progress, tasbih, prayer location/calculation) used to die
with the device. It is now mirrored to the account: a new device recovers the
exact personal state on sign-in, and every local change follows the account.

- **Table (`migrations/0021_user_state.sql`)** - one `user_state` row per
  user (`user_id` PK, opaque `state` jsonb, `updated_at`); RLS deny-all for
  anon/authenticated, matching the 0006/0019/0020 posture. Mirrored in
  `server/schema-bootstrap.ts`; `schema-bootstrap-contract.test.ts` covers
  both. (It is the table the original author declared in `shared/schema.ts`
  as `user_progress`-era intent but never migrated or wired; this slice ships
  it as an opaque document mirror instead.)
- **Storage + API (`server/storage.ts`, `server/routes.ts`)** -
  `getUserState`/`saveUserState` on MemStorage and PgStorage (upsert on the
  PK); `GET /api/user/state` (empty account -> `{state:null}`) and
  `PUT /api/user/state` behind `authenticateToken`, body validated as a
  bounded plain object (<= 64 fields; the client's sanitizers stay the source
  of truth for the blob's shape). Contract: `server/user-state-sync.test.ts`
  (real HTTP: anonymous -> 401, exact round-trip incl. the write clock, per-
  user isolation, over-large document rejected not stored) - enrolled in
  `test:p0`.
- **Body limit (`server/create-app.ts`)** - the API app's JSON body limit
  32kb -> 64kb, because the full personal-state document (40 favorites,
  50 notes, 40 journey, reading entries) can exceed 32kb when genuinely full;
  the public-content app keeps 32kb.
- **Store (`client/src/visual-golden/lib/institution/store.ts`)** - new
  `lastLocalWriteAt` clock that only meaningful writes advance (visit
  telemetry `recordVisit`, panel switches and recovery do not);
  `storeSnapshot()` (exactly the persistable slice), `applySyncedState()`
  (sanitized recovery that preserves this device's own `visits` and adopts
  the account's clock) and `subscribeInstitution()` (non-React subscription),
  plus `currentCalcMethod()`.
- **Sync hook (`client/src/visual-golden/lib/account-sync.ts`, mounted in
  `AppContent` inside all providers)** - on sign-in: pull the account and let
  the newer side win (blob's `lastLocalWriteAt`, row `updatedAt` fallback,
  500 ms skew tolerance); an empty account is seeded from the device; on
  every local change: debounced push while the session is live; on sign-out:
  mirror stops, local state preserved. A write-clock gate (opened at app
  start, closed when reconciliation resolves or the session is confirmed
  anonymous) keeps a fresh device's one-time legacy theme seeds from looking
  like user writes newer than the account.
- **Prayer-method unification (`client/src/hooks/usePrayerTimes.ts`)** - the
  card's `prayer-method-id` preference and the institution's `calc.method`
  now agree: the card seeds from the shared convention when it has no own
  choice (e.g. after account recovery) and every card change writes both
  (the synced blob carries `calc.method`); an institution method outside the
  card's five-option list (e.g. Gulf) is never clobbered.
- **Verified (local, production build):** `npm run check` 0; eslint 0 on all
  touched files; `npm run test:p0` 1495/1495; `npm run build` 0; full
  visual-golden smoke 48/48 (evidence in `artifacts/visual-golden-smoke/`).
  Two-device runtime proof (Playwright, real session cookies): device A with
  seeded personal state signs in -> the account mirrors theme, favorites,
  notes, tasbih, prayer location and the write clock; device B with an EMPTY
  local store, same account -> recovers all of it, keeps its own device-local
  visit history, and its own visit merges into the account. 16/16 probe
  checks, 0 page errors.
- **Production:** the table is created automatically by
  `ensureDatabaseSchema()` at server boot (the serverless path runs no shell
  migrations) on the next Deploy Production of this commit; the mirror itself
  is fail-soft on the client (a network hiccup never loses local state).
- **Production (VERIFIED):** Deploy Production ran on `e26ed39a`
  (success, including the deployment-serves-the-verified-commit and health
  checks — the server boots through `ensureDatabaseSchema()` and fails
  closed if any migration statement errors, so `user_state` is live on the
  production database). `GET /api/user/state` on the live alias answers
  `401 {"message":"Access token required"}` for anonymous calls — the new
  route is mounted and correctly gated; `npm run probe:prod` all 4 content
  routes 200.
- **CI:** Quality Gates (4m3s) + Visual Golden Verify (3m42s) green on
  `e26ed39a`.
- **State:** `main == origin/main == e26ed39a`. Committed on `main` with
  explicit paths only; the 2 tracked deletions and all untracked owner
  artifacts remain untouched.

## Update 2026-12-29 (4) - account mirror extended: khatma plan + both kids ledgers ride the same blob

The two personal stores outside the institution store now follow the
signed-in account too, as sections of the same `/api/user/state` document
(no new endpoint; the same last-meaningful-write reconciliation governs
the whole blob):

- **`mihrabKhatma`** (`yra-mihrab-khatma-v1`) - the khatma plan/progress.
  `account-sections.ts` sanitises with exactly the khatma page's load
  rules; the page dispatches `yra:mihrab-khatma-updated` on every save and
  re-reads on the event, so an account recovery lands live in the orbit
  without a reload. The section joins a push only when this device actually
  recorded a plan.
- **`kidsProgress`** - both live children ledgers ride together:
  - `worlds`: Kids Worlds V2 (`yra-kids-worlds-progress-v1`), sanitised by
    its own `sanitizeProgress`. Gallery artwork `data` is deliberately NOT
    synced (one item can carry 240KB; thirty can never fit the document) -
    ids/kinds/timestamps travel, artwork bytes stay on the creating device,
    and recovery reattaches local artwork by id while preserving locally
    created items the account does not know yet.
  - `legacy`: core completion markers (`yra-kids-progress-v1`), still
    consumed by the legacy kids pages, sanitised by the canonical
    `readKidsProgress` guard and restored through the same key + update
    event.
  A ledger joins the push when it holds meaningful data or was written this
  session (a deliberate clear propagates like any other write).
- **Wiring** - khatma/kids writes advance the shared write clock via the new
  `markPersonalStateWritten()` and push debounced exactly like institution
  changes; recovery applies the sections right after the institution
  snapshot, each through its own sanitizer, and a section the account does
  not carry leaves the local store untouched.
- **Body limit** - `PUT /api/user/state` gets a route-level 512kb JSON
  parser (mounted before the global 64kb parser, which still governs
  every other route): a full kids ledger (2,000 events) is legitimate
  personal state, not an attack. The <=64-field document gate is unchanged.
- **Verified (local, production build):** `npm run check` 0; eslint 0 on
  all touched files; `npm run test:p0` 1496/1496 (incl. the extended
  round-trip carrying both sections and a ~77KB section-sized body accepted
  on this route while the global limit stays 64kb); visual-golden smoke
  48/48. Two-device runtime proof (Playwright, real session cookies):
  device A seeded with the khatma plan + both kids ledgers -> the account
  mirrors all three (gallery data stripped to metadata); clean device B
  recovers everything - khatma lantern 3 lit in the real DOM, kids
  dates/badges/memorised intact, gallery empty because artwork bytes never
  travel - then B's own khatma toggle (real click) and kids event push back
  to the account with the legacy section intact. 15/15 probe checks, 0 page
  errors.
- **Production (VERIFIED):** Deploy Production ran on `38145754` (success,
  after Quality Gates + Visual Golden Verify). `GET /api/user/state` on the
  live alias answers `401 {"message":"Access token required"}` for anonymous
  calls - the section-carrying blob is deployed behind the same gate;
  `npm run probe:prod` all 4 content routes 200.
- **CI:** Quality Gates (6m50s) + Visual Golden Verify (3m38s) green on
  `38145754`.
- **State:** `main == origin/main == 38145754`. Committed on `main` with
  explicit paths only; the 2 tracked deletions and all untracked owner
  artifacts remain untouched.

## Update 2026-12-29 (5) - kids core backend: child profiles/progress/points/badges server-backed (0022)

The third kids ledger - the CORE store (`client/src/core/local-store.ts`),
designed from the start to be server-backed when a parent signs in - now
has its backend. The worlds/legacy ledgers keep riding the account blob;
the core store gets real tables because its rows are append-only ledgers
with integrity rules (points/badges must be server-granted), not a document.

- **Migration 0022 (`0022_kids_core_native.sql`)** - 0018 was written
  against Supabase Auth (`auth.users`/`auth.uid()`); this platform's
  accounts are `public.users` integers, so the 0018 tables could never be
  written by the app (verified: no code path ever read/wrote them). 0022
  replaces them with platform-native equivalents in one DO block (drop +
  recreate): `parent_id integer -> public.users(id)`, `favorites.content_id`
  text, `progress_events` UNIQUE(child, world, activity, kind) - the client
  store's idempotency key - and a partial unique index on
  `points_ledger.source_event_id` so a retried award can never
  double-credit. RLS deny-all per the 0006/0019/0020/0021 posture; mirrored
  in `schema-bootstrap.ts` (contract test green, incl. the idempotency
  allowlist - drops ride a DO block, `gen_random_uuid()` is PG13+ core).
- **Server (`server/kids-core.ts` + `server/pg-kids-core.ts`)** - the
  family-circle pattern: Pg store fail-closed in postgres mode, JSON-file
  store for dev/CI. Parent-scoped routes: profile CRUD, progress append/
  list (idempotent), points append/list+total, badge definitions + earned
  list, favorites CRUD, recently-played touch/list, missions by day.
  POST progress is the grant point: the server appends the points ledger
  row and evaluates badge criteria itself, returning `pointsAwarded` +
  `newBadges`. There is deliberately NO client-facing badge-award route.
  Contract: `server/kids-core.test.ts` (real HTTP: 401s, parent isolation
  404s, exactly-once grants across retries, validation bounds) in `test:p0`.
- **Shared badge core (`shared/kids-badges.ts`)** - catalog + criteria
  evaluation single-sourced: `rewards-data.ts` re-exports it as
  `REWARDS_BADGES` and `badges-engine.ts` delegates to it, so the client
  display evaluation and the server grant can never drift.
- **Client bridge (`client/src/core/kids-core-sync.ts`, mounted next to
  `useAccountSync`)** - local-first, server-authoritative: on sign-in it
  adopts/creates the server child profile, remaps the visitor-local
  history into that identity (`remapLocalChildIds`), pull+merges server
  ledgers (union by stable id, server rows win; pure helpers in
  `kids-core-merge.ts`, tested), then pushes local-only rows; every
  `yra:core-progress-updated` write pushes missing rows debounced and
  converges with a pull. Profile edits PATCH. Fail-soft: offline keeps
  the local ledgers fully usable. New additive local-store writers
  (`replaceProgressEvents`/`replacePointsLedger`/`replaceEarnedBadges`)
  keep the pinned core-store contract intact.
- **Verified (local, production build):** `npm run check` 0; eslint 0;
  `npm run test:p0` 1504/1504; visual-golden smoke 48/48. Three-device
  runtime proof (Playwright): device A with a visitor-seeded core store
  signs in -> the server profile is created from it, local history remaps
  into the server identity, both events push exactly once (total 10),
  first-step granted server-side; clean device B adopts the same child
  and pulls everything down, earns a third quran completion locally ->
  pushed, total 15, quran-bridge granted server-side and merged down;
  clean device C converges to the same truth from the server alone.
  16/16 probe checks, 0 page errors.
- **Production note:** 0022 applies at boot via `ensureDatabaseSchema()`
  on the next Deploy Production (schema_migrations-gated, transactional);
  the drop+recreate only touches tables no code path ever wrote.
- **Production (VERIFIED):** Deploy Production ran on `ecc59945` (success,
  after Quality Gates 6m52s + Visual Golden Verify 3m0s). The deployment
  boots through `ensureDatabaseSchema()` fail-closed, so 0022 applied
  cleanly to the production database (the drop+recreate only touched
  tables no code path ever wrote). Live alias: anonymous
  `GET /api/kids/profiles`, `/api/kids/badges` and `/api/kids/missions` all
  answer `401 {"message":"Access token required"}` - the routes are mounted
  and gated on the new deploy; `npm run probe:prod` all 4 content routes 200.
- **CI:** Quality Gates (6m52s) + Visual Golden Verify (3m0s) green on
  `ecc59945`.
- **State:** `main == origin/main == ecc59945`. Committed on `main` with
  explicit paths only; the 2 tracked deletions and all untracked owner
  artifacts remain untouched.

## Update 2026-12-29 (6) - mihrab hifz backend (0019 mh_* user cluster) + tool-doc mirror

The mihrab user-state cluster from 0019 is now server-backed, and a real
client bug died with it: the hifz/river pages grafted `hifzLedger` onto the
institution store's localStorage blob as a side-field, which every store
save silently erased.

- **Ledger home fixed** - `hifzLedger` is now a real institution-store
  field (`sanitizeHifzLedger` on hydrate/apply/write), so the account
  mirror carries it and saves can no longer erase it. Hydration migrates
  the old graft seamlessly (it reads the same blob). Pages (hifz, river,
  hub facade) read/write through the store hooks; the facade contract test
  now pins the store selector. Older account blobs without the field can
  never wipe a device's ledger on recovery (presence-guarded apply);
  `scripts/institution-hifz-ledger.test.ts` pins the field contract.
- **`mh_hifz_*` backend** (`server/mihrab-hifz.ts` +
  `pg-mihrab-hifz.ts`, family-circle pattern, fail-closed Pg): parent-
  scoped child profiles (unique nickname per parent -> 409), hifz items
  (idempotent upsert), reviews (idempotent by client_id; the SERVER
  applies the SRS transition in `server/mihrab-srs.ts` - ease/interval/
  stage/due are computed server-side, never client-supplied; a client_id
  spent on another child is a 409), game sessions. No migration needed:
  0019 was already platform-native. Contract `server/mihrab-hifz.test.ts`
  in `test:p0`.
- **Hifz bridge** (`mihrab-hifz-sync.ts`) - push-out archive: marks become
  whole-surah items (mastered propagated after the SRS transitions, so
  the claim survives them), sessions become reviews (client_id = the
  session's stable id, quality 4 = a completed stage step). The
  ledger/blob stays the display truth; the mh rows are the durable
  child-scoped record. Fail-soft offline.
- **Tool documents** - the small per-tool stores (accessibility prefs,
  begin, fasting, cards, night, ruqyah history, tajweed practice counts,
  zakat, prayer-path progress) now ride the account blob as the
  `mihrabTools` section, written back under their own keys on recovery
  (each page's own loader sanitizes on read). Tajweed recordings stay
  device-local by the page's own rule - only counts sync.
- **Deliberately not built here:** 0019's governed-content tables
  (registry, recitation sources/tracks, adhkar, service content, ruqyah
  evidence) need a seeding/governance decision - their static TS catalogs
  are today's governed sources; next slice. 0019's circle-member /
  campaign / teacher-link tables were superseded by the shipped 0020
  family-circle system and are not duplicated; mh_child_profiles (mihrab)
  and child_profiles (kids core, 0022) likewise remain separate systems
  serving separate surfaces.
- **Verified (local, production build):** `npm run check` 0; eslint 0;
  `npm run test:p0` 1511/1511; visual-golden smoke 48/48. Two-device
  runtime proof (Playwright): device A carrying the OLD graft shape plus
  tool docs signs in -> the graft migrates into the store and blob-syncs,
  tool docs ride along, the bridge creates the mh child, the session
  became exactly one review (SRS applied once, repetitions=1), and the
  mastered mark lands stage=mastered; clean device B recovers the ledger
  (hifz page shows surah 1 mastered in the real DOM) and the tool docs,
  reviews stay exactly 1 across devices, and B's un-mark syncs via the
  blob while the mh item keeps its additive mastered stage (documented).
  11/11 probe checks, 0 page errors.
- **Production (VERIFIED):** Deploy Production ran on `5d8c08dc` (success,
  after Quality Gates + Visual Golden Verify). Live alias: anonymous
  `GET /api/mihrab/children` answers `401 {"message":"Access token
  required"}` - the routes are mounted and gated on the new deploy (the
  0019 tables already existed in production via bootstrap; no migration
  was needed this slice). `npm run probe:prod` all 4 content routes 200.
- **CI:** Quality Gates + Visual Golden Verify green on `5d8c08dc`.
- **State:** `main == origin/main == 5d8c08dc`. Committed on `main` with
  explicit paths only; the 2 tracked deletions and all untracked owner
  artifacts remain untouched.

## Update 2026-12-29 (7) - governed content backend (0019 adhkar/ruqyah/registry)

The last 0019 governed-content tables (adhkar, ruqyah evidence, registry) are now server-backed and consumed by the shield and ruqyah pages.

- Catalogs (`shared/mihrab-content.ts`) - single source: `SHIELD_DHIKR_CATALOG` (8 verified references), `RUQYAH_VERSES_CATALOG` (6 keys, 7 intent rows), `RUQYAH_INTENTS`, `MIHRAB_REGISTRY_SEED`, `RegistrySeedEntry`. Rows carry surah:ayah references only -- verse text is never stored; clients fetch verbatim via `getQuranVerse` from the local corpus.
- Server (`server/mihrab-content.ts` + `pg-mihrab-content.ts`, family-circle pattern): `MihrabContentStore` contract, `JsonMihrabContentStore` deriving answers from the shared catalogs (dev/CI), `PgMihrabContentStore` fail-closed in postgres mode with idempotent catalog upserts (0019 already exists in production -- no migration). Routes: `GET /api/mihrab/adhkar?category=` (public, verified rows only), `GET /api/mihrab/ruqyah?intent=` (public, verified rows only), `GET /api/mihrab/registry?kind=&status=` (signed-in, governance view). Mounted in `server/create-app.ts` via `registerMihrabContentRoutes`.
- Client consumption: `MihrabShieldPage` and `MihrabRuqyahPage` now fetch from `/api/mihrab/adhkar` and `/api/mihrab/ruqyah` (credentials same-origin) and fall back to the shared catalog offline/anonymous; identical rows render either way. `account-sections.ts` lists `yra-mihrab-shield-v1` / `yra-mihrab-ruqyah-v1` so device-local checkmarks persist.
- Shield-store (`shield-store.ts`) stays device-local per its contract -- no backend change needed.
- Tests: `server/mihrab-content.test.ts` (real HTTP: anonymous registry 401, seed parity 8 adhkar + 7 ruqyah verified rows, category & intent filters, registry = 8 adhkar + 6 ruqyah keys + 1 recitation API asset + 9 service pages = 24 entries), enrolled in `test:p0` (`package.json`); `scripts/mihrab-shield.test.ts` / `scripts/mihrab-ruqyah.test.ts` re-anchored to read canonical reference pins from `shared/mihrab-content.ts` instead of the page files.
- Verified (local, production build): `npm run check` 0; eslint 0 on all touched files; `npx tsx --test server/mihrab-content.test.ts scripts/mihrab-shield.test.ts scripts/mihrab-ruqyah.test.ts` 18/18; `npm run build` 0; production probe 6/6 PASS (public adhkar 200 x8, shield renders + catalog fallback when API blocked, public ruqyah 200 x7, fortress bricks light from migrated store ledger).
- CI (GitHub, on `c402fb55`): Quality Gates success, Visual Golden Verify success, Supabase Preview success, scheduled content probe success, Deploy Production success (2026-12-30).
- Production (VERIFIED): live alias `https://www.yarasoolallah.it.com` answers anonymous `GET /api/mihrab/adhkar` 200 x8 verified rows and `/api/mihrab/ruqyah` 200 x7 verified rows; anonymous `/api/mihrab/registry` 401 (route mounted and correctly gated); `npm run probe:prod` all 4 governed content routes 200; `tsc` 0.
- State: `main == origin/main == c402fb55` (the ledger commit above `f0c5c186`). Committed on `main` with explicit paths only; the 2 tracked deletions and all untracked owner artifacts remain untouched.

## Update 2026-12-30/31 — 3D arrival, atlas chart room, kids 3D worlds with raycast

Owner directives: the flat splash becomes a real 3D arrival; the atlas section is rebuilt from scratch (no scroll-resize); every kids section becomes a real, non-traditional 3D world with interaction inside the 3D.

- **3D arrival (`a0ccfa85`)** - shared `ceremony-scene.ts` + `CeremonyStage.tsx` on the project's `ThreeRuntime`: adult portal (extruded mihrab niche, gold trim, brass lamp on a chain, pearl, pearls arc, 22 eight-point mercy stars, star aperture), boot loader (pearls light ONLY with real boot progress; gates open on `done`), kids dawn splash (horizon, widening dawn thread, two progressive star loops). The old SVG stays mounted as the WebGL-failure fallback; all honesty rules kept (skip from first moment, session key `yra-splash`, real readiness gate, reduced motion static frame, no audio/video/figures/text-in-texture). Probe 7/7; existing contracts 29/29.
- **Atlas chart room rebuilt (`223dc3c4`)** - `AtlasPage.tsx` + `LivingAtlasPage.module.css` rewritten as one fixed screen: zero page scroll (`overflow: hidden`, `overscroll-behavior: none`), the map stage fills its own column and never resizes (measured identical after scroll attempts and after switching all 4 side-panel tabs at 1440 and 390), and the reference panels (overview, timeline, details, events) live in an independent side panel with its own scroll. All real wiring kept (deep links, narrative walk, composite routes, eras, force legend, 3D observer, immersive place view). `scripts/atlas-*.test.ts` 73/73; composition test updated for the no-scroll trigger.
- **Kids 3D worlds (`7e1b0bc0`)** - `kids-worlds/three/world-scene.ts` + `KidsWorld3D.tsx`: each of the eight worlds gets its own sculpted Three.js scene behind its gate (oasis + palms + pond; story cabinet + drawers + lantern; illuminated manuscript + stations; caravan market stalls; ornament workshop + rotating girih tile; orchard trees with glowing fruit; night sky of remembrance with crescent + lanterns + dome; trail of milestone stones to the golden star). Fail-closed to the DOM gate if WebGL fails; reduced motion (including calm night) renders one static frame; handset budget (pixelRatio 1, 30fps, no shadows); pointer parallax. Kids worlds tests 139/139.
- **Raycast interaction inside the 3D (`5b782dcc` + this commit)** - the scenes register pickable stations and the component raycasts hover + click (cursor pointer + station lean-forward highlight), calling the SAME handlers the DOM map used: quran six surah flowers; prophets eight drawers (7 + hidden); seerah seven stations; games four stalls; creative girih tile opens the colouring studio; values seven trees; sounds five azkar lanterns; rewards seven trail stones navigate to that world's route. If WebGL fails the 3D hides itself and the DOM map remains live. Runtime probes: click-reached real cards in all seven interactive worlds (quran 114, values thanks, sounds 1, prophets drawer card, seerah station card, games stall card, creative colouring) + rewards stone navigated to `/games-kids`; 0 page errors.
- **Deeper 3D mini-games (`e4336281`)** - hover `pick` is pure again and taps go through `click`, so in-scene actions fire only on a real tap: `games` has five glowing date seeds to collect (tapping all five opens the dates counting stall); `creative` shows three floating girih tiles whose colour cycles on tap (all three -> award `creation.saved` `tile:colored`). Probes: dates stall opened after five taps; `tile:colored` persisted in localStorage; all previous raycast probes + rewards navigation still green. `/kids/library` keeps its own raycast kiosks (`KidsStoryGarden3D` `onSelectKiosk`/`onHoverKiosk`) - same pattern, untouched.
- **Oasis dhikr leaves mini-game (`5f5cef65`)** - seven golden leaves float over the quran oasis; tapping each collects it; collecting all seven logs `dhikr.collected` / `leaves:7` and opens a special azkar flow. Added visual upgrades to all worlds: pulsing point-light glow at the center + subtle sparkle dust particles. Probes: 7 leaves collected + `dhikr.collected` persisted; all previous deep games + raycast checks still green.
- **GLB optimization batch integrated (`4d36f5bd` + `5c9cc1e6` + `5299c090`)** - 14 owner-supplied optimized GLBs (animals/vegetation/market/tent/palms/stones/pottery) were integrated across 8 scenes through the FULL W1 contract path: manifest + ledger entries (SHA-256 pinned), `LivingPropKind` types, 22 registry placements (desert-camp, madinah-walk, khaybar-oasis, hunayn-valley, tabuk-plain, makkah-fath, arafat-plain, madinah-closing), triangle-count gates, and the inventory/ledger/witness-eye contract tests re-pinned to 49 assets / 179 placements / 36.5 MB. A corrupted-image defect (the earlier texture-compression pass never remapped `images[].bufferView`, so GLTFLoader read geometry bytes as PNG) was found by a live `/seerah/world` probe and repaired by rebuilding the image bufferViews from the original sources and re-compressing to WebP 512px. The 14 heavier GLBs (>5 MB shipping limit) stay quarantined in `_world-experience-staging/.../incoming-optimized-dir/` with a SHA-256 ledger. Live probe: `/seerah/world` loads 9 `.opt.glb` props with 0 console errors; full-site audit 14/14 PASS; 8/8 kids 3D worlds canvas-live; `tsc`/`build` 0; asset contracts 45/45 + kids 139/139 + witness-eye 48/48.
- **Golden thread of narration — «خيط السند» (`1d7f8f6c`)** - the differentiating feature of the living-knowledge platform is live on `/who-is-muhammad/:chapter`: every reported sentence renders as a golden thread that opens into a record card (source, location, grade/ruling, original Arabic + English text) with a «خذني إلى الكتاب» deep link into the sources treasury (`/sources?source=<id>`). Governed works map to real registry ids (Bukhari/Tirmidhi → Dorar hadith reference; Ibn Hisham/Ibn Kathir/Bayhaqi → OpenITI historical texts; Quran → Tanzil); unmapped works honestly say «الكتاب قيد التسجيل في الخزانة» instead of linking false. `under_review` evidence is shown as «قيد المراجعة — بانتظار توثيقه بكتابٍ ورقمٍ محدد» and never upgraded. Live-verified: thread renders on chapter 1, opening a record shows the treasury deep link, and the deep link opens the correct source record in `/sources`. `tsc`/`eslint`/`build` 0; kids 139/139; CI green.
- **Threshold arrival — «المدخل» (`1cfc96e0`)** - `/who-is-muhammad` now opens with the vision's entrance: a silent night over the Meccan hills carrying one line — «رجلٌ غيّر وجه التاريخ. من هو؟» — with no menus and no sidebar. On the visitor's first movement dawn rises slowly and the ground is revealed, then four roads appear: «أتعرّف عليه لأول مرة» (chapter 1), «أحبّه وأريد أن أزداد» (chapter 8), «أبحث وأتحقق» (chapter 12), «أنا مع أطفالي» (/character). «تخطَّ المدخل» is available from the first moment; the arrival shows once per session (`who-is-muhammad-arrival-v1`) and deep links land straight in the journey. Reduced motion: the night is already dawn. Landscape only — stars and horizon, no figure, no halo. Live-verified: night line + «مرّر لتشرق الشمس», dawn on wheel, four roads enabled, road click navigates + sets the session flag. `tsc`/`eslint`/`build` 0; kids 139/139; CI green.
- **Chapter→place mapping (`44155079` + `cefcae90`)** - the first living-city build: each of the 12 who-is-muhammad windows now carries `worldChapterId` + `worldSceneId`, mapping every window onto one of the 14 existing walkable LivingSeerahWorld scenes (desert-camp, makkah-dwellings, makkah-lanes, hira-cave, hijrah-road, madinah-walk, arafat-plain, madinah-closing). No new 3D assets — the mapping turns every Mishkat window into a door onto a real place. The i18n English evidence anchors were repinned to their current line numbers (`cefcae90`). Live: full-site audit 14/14 PASS, 0 console errors. `tsc`/`eslint`/`build` 0; `test:p0` 0; multilingual-closure 29/29; CI green.
- **Golden thread on the narrative + mishkat doors (`29ceca08` + `fe9239ea`)** - living-city builds 2 and 3: (a) each Mishkat window is now a `ChapterGateway` door into its mapped place (`worldChapterId`/`worldSceneId`) instead of a plain link — verified live: 11 door buttons, the door opens with the 3D engine, «ادخل الفصل» lands on the chapter; (b) each narrative paragraph an evidence record supports carries a «خيط السند» marker that jumps to the thread — verified live on chapter 1: paragraphs 0/1/2 carry markers (1/3/1 records), paragraphs without evidence carry none. The i18n anchors were repinned twice as the data file grew (`cefcae90`, `fe9239ea`). `tsc`/`eslint`/`build` 0; `test:p0` 0; mishkat 6/6; multilingual-closure 29/29; kids 139/139; CI green.
- **Wing arrival — «وصول الجناح» (`c7b4ea81`)** - the living-city threshold for every wing: crossing into a wing (library, hadith, atlas, audio, sources, …) now shows the wing's facade plate, its governed name and room, a disclosure that the environment is illustrative, and one «ادخل الجناح» door (plus «تخطَّ»). Once per wing per session (`yra-wing-arrival-seen-<wing>`), skipped for reduced motion, never over the home hall (the home route IS the arrival surface) or a ceremony, and never blocking — the route content stays mounted underneath. Mounted by the institution shell for every wing route. Live-verified: library shows «المكتبة / رفوف الكتب» with the enter door, hadith shows «دار الحديث / رفوف المجموعات» over its facade; entering sets the seen flag and reveals the content. `tsc`/`eslint`/`build` 0; `test:p0` 0; kids 139/139; CI green.
- **Inner-wing 3D halls verified + library-hall scene (`1ae0d832`)** - the inner wings' walkable 3D halls are live-verified on the running build: sources treasury (4 stations, 25 rail tabs), hadith archive (4 stations), audio studio (4 stations) — each mounts its canvas, observer rail and station notes with 0 console errors, entering through its own door. A new governed `library-hall` interior scene (4 observer stations: entrance, reading table, shelf wall, mashrabiya corner) is registered in `interior-scenes.ts` for the library wing's walkable hall. Interior contract tests 49/49; `tsc`/`build` 0; `test:p0` 0; kids 139/139; CI green.
- **Atlas 3D observer verified** - the atlas wing's walkable 3D terrain observer enters through its own door («مراقبة ثلاثية الأبعاد») and mounts its canvas with 0 console errors, completing the inner-wing verification set (sources treasury, hadith archive, audio studio, atlas observer). Live-verified on the running build.
- **City square — «ساحة المدينة» (`59cc90e0`)** - the home gateway gains a fourth wings view: the nine wings as buildings seen from afar on one square. Each building carries its own accent family, a dome, an arch door and lit windows (pure geometry, no figure), with depth stepped by distance (nearer = taller/sharper, further = shorter/hazier) and a real route on every door. The caption reads «المس أي بناء لتدخله — كل جناح بيت في هذه المدينة». Live-verified: deck «الأجنحة» → view «ساحة» renders 9 doors with depth 0.00→1.00, names from the governed wing registry, 0 console errors. `tsc`/`eslint`/`build` 0; `test:p0` 0; kids 139/139; CI green.
- **Gates:** `tsc` 0; eslint 0 on all touched files; kids worlds 139/139; atlas 73/73; `npm run build` 0; CI (quality + verify + deploy + Supabase) green on each pushed commit.
