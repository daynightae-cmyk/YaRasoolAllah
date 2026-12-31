# Final visual review — all public routes (2026-12-28)

Generated: 2026-12-28T04:37:11.899Z · base: http://127.0.0.1:3039

## Method

- Script: `scripts/visual-review.mjs` (Playwright, real dev server, Arabic locale `ar-SA`).
- Routes: every static public route declared in `client/src/App.tsx` (dynamic routes, admin surfaces and redirects excluded).
- Viewports: desktop 1440×900 and phone 390×844.
- Per route × viewport: HTTP status, `h1`, document/main horizontal overflow, broken images, console/page errors, the real scroll container, plus a screenshot in `artifacts/final-visual-review/`.
- Honesty: anything below is measured in the running app — no estimated numbers.

## Summary

- Routes checked: **71** × 2 viewports = **142** checks.
- Clean checks: **137/142**.
- Flagged checks: **5**.
- Horizontal overflow: **1** checks.
- Broken images: **0** checks.
- Console/page errors: **4** checks.
- Missing h1: **5** checks.
- Non-200 responses: **0**; navigation failures: **0**.

## Flagged checks

| Route | VP | Status | Overflow (doc/main) | Broken imgs | Errors | Detail |
|---|---|---|---|---|---|---|
| `/access` | 390 | 200 | 0 / 19 | 0 | 0 | - |
| `/noor` | 1440 | 200 | 0 / 0 | 0 | 1 | console: Failed to load resource: the server responded with a status of 404 () |
| `/noor` | 390 | 200 | 0 / 0 | 0 | 1 | console: Failed to load resource: the server responded with a status of 404 () |
| `/calendar` | 1440 | 200 | 0 / 0 | 0 | 1 | console: Error fetching prayer times: GeolocationPositionError |
| `/calendar` | 390 | 200 | 0 / 0 | 0 | 1 | console: Error fetching prayer times: GeolocationPositionError |

## Per-route result matrix

| Route | h1 (1440) | 1440 status · ovf · broken · err | 390 status · ovf · broken · err | Scroller | Shot (1440/390) |
|---|---|---|---|---|---|
| `/` | ✓ يا رسول الله ﷺ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / none | ok/ok |
| `/access` | ✓ مرحبًا بك فيبيتِ العلم والنور | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/who-is-muhammad` | ✓ من هو محمد بن عبد الله ﷺ؟ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/sunnah` | ✓ الحديث الشريف | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/hadith` | ✓ الحديث الشريف | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/sources` | ✓ خزانة المصادر والتحقيق | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / none | ok/ok |
| `/character` | ✓ من هو محمد بن عبد الله ﷺ؟ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/prophetic-day` | ✓ يوم النبي ﷺ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/24-hours` | ✓ يوم النبي ﷺ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/daily` | ✓ الهداية اليومية والعبادة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/quran` | ✓ القرآن الكريم | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/tafsir` | ✓ التفسير والتدبر | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/quran-audio` | ✓ عالم من التلاوة والصوت | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/audio` | ✓ عالم من التلاوة والصوت | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/audio` | ✓ المكتبة الصوتية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab` | ✓ محراب النور | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz` | ✓ محراب الحفظ | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/fortress` | ✓ قلاع السور | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/river` | ✓ نهر التكرار | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/atlas` | ✓ أطلس المتشابهات | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/fortress/shield` | ✓ درع النور | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/tajweed` | ✓ معمل التجويد | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/meaning` | ✓ خريطة المعنى والتدبّر | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/khatma` | ✓ فلك الختمة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/hifz/circle` | ✓ حلقة العائلة والمعلّم | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/fortress/ruqyah` | ✓ رُكن الوعي بالرقية الشرعية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/times` | ✓ مواقيت وقبلة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/prayer` | ✓ طريق الصلاة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/calendar` | ✓ رفيق الصيام والتقويم الهجري | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/zakat` | ✓ ميزان الزكاة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/library` | ✓ مكتبة الموثوق | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/fortress/night` | ✓ مصباح الليل | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/accessibility` | ✓ مصحف للجميع | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/begin` | ✓ بداية الطريق | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/mihrab/service/cards` | ✓ بطاقات النور | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/daily-verse` | ✓ الآية اليومية العالمية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/bab-alsamaa-settings` | ✓ إعدادات باب السماء | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/basirah` | ✓ بَصِيرَة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/digital-library` | ✓ المكتبة الإسلامية الرقمية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | timeout/ok |
| `/books` | ✓ المكتبة الإسلامية الرقمية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/seerah/database` | ✓ قاعدة السيرة الزمنية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | timeout/ok |
| `/seerah/terrain` | ✓ غزوة أحد | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/seerah/universe` | — | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/seerah/world` | — | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/seerah/aws` | ✓ قبيلة الأوس | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / none | ok/ok |
| `/seerah` | ✓ السيرة النبوية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/relationships` | ✓ الشخصيات والعلاقات | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/atlas` | ✓ الأطلس التفاعلي | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/prayer-guide` | ✓ خريطة عملية لخطوات الصلاة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/islamic-knowledge` | ✓ المعرفة الإسلامية الشاملة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/five-pillars` | ✓ الأركان الخمسة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/women-in-islam` | ✓ حقوق، أدوار، ومشاركة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/kids/library` | ✓ اثنتا عشرة بوابة حول شجرة واحدة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / window | ok/ok |
| `/kids` | ✓ عالم الأطفال الإسلامي - واحة تعلّم القرآن والسيرة والقيم | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / none | ok/ok |
| `/quran-kids` | ✓ واحة الحروف | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/prophets-kids` | ✓ خزانة الحكايات | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/seerah-kids` | ✓ المخطوطة المضيئة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / none | ok/ok |
| `/games-kids` | ✓ سوق القافلة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/creative-kids` | ✓ ورشة الزخرفة | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/values-kids` | ✓ بستان الأخلاق | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/sounds-kids` | ✓ سماء الأذكار | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / window | ok/ok |
| `/rewards-kids` | ✓ درب الإنجاز | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / window | ok/ok |
| `/children-tv` | ✓ عالم الأطفال الإسلامي - واحة تعلّم القرآن والسيرة والقيم | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | none / none | ok/ok |
| `/noor` | ✓ مسرح النور | 200 · 0 · 0 · 1 | 200 · 0 · 0 · 1 | window / main | ok/timeout |
| `/calendar` | ✓ التقويم الإسلامي | 200 · 0 · 0 · 1 | 200 · 0 · 0 · 1 | window / main | ok/ok |
| `/digital-tasbih` | ✓ اذكر الله… تطمئن القلوب | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/qibla-compass` | ✓ أينما كنت، إلى البيت الحرام | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/about` | ✓ عن الصرح | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/privacy` | ✓ سياسة الخصوصية | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/terms` | ✓ شروط الاستخدام | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |
| `/contact` | ✓ تواصل معنا | 200 · 0 · 0 · 0 | 200 · 0 · 0 · 0 | window / main | ok/ok |

## Notes

- Screenshots for every route × viewport are in `artifacts/final-visual-review/<route>-<vp>.png`; the raw JSON is `artifacts/final-visual-review/report.json`.
- Pages that host a live WebGL scene (Quran sanctuary, Noor, Seerah world, Mihrab 3D interiors) may show their loading state in a screenshot taken right after load; the metrics above are measured after `networkidle` + 1.6 s settle.
- Routes intentionally outside this sweep: admin surfaces (`/dashboard`, `/content-management`, `/media-review`), redirects (`/login`, `/home`, `/al-mufti-al-mubeen`, `/islamic-ai-management`, `/daily-reminders`, `/media-theater`) and dynamic routes (`/who-is-muhammad/:chapter`, `/library/work/:workId`).
