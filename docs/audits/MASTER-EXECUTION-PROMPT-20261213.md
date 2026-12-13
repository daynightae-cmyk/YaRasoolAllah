# البرومبت الهندسي الشامل للمطور — MASTER EXECUTION PROMPT v2 (2026-12-13)

> انسخ هذا القسم كما هو للمطور/الوكيل المنفذ. يفترض React 18 + Vite + TS + Tailwind + wouter + drizzle/pg + Vercel. التزم بالدقة: كل بند له ملفات وأرقام أسطر موثقة أعلاه.

## المرحلة 0 — السلامة (قبل أي كود بصري) [P0]

0.1 **استرجاع العمل المعلّق:** في `K:\Knoux Projects\YaRasoolAllah\_worktrees\shell-unification` (فرع `feat/liberate-sources-library-anee-20261213`) يوجد **10 ملفات staged غير مُcommitted** (SourcesPage.tsx/css، AneesCompanion، Library hub/shelf/collections/chips css، LibraryPage.tsx/css، sources-vault-composition test). أنشئ commit باسم `wip(sources-library): preserve staged liberation work` وادفع الفرع. **ممنوع حذف الworktree قبل الcommit.**

0.2 **إصلاح 500 الإنتاج:** شخّص `GET /api/content/status` = 500 على https://www.yarasoolallah.it.com. افحص: (أ) دمج PR #141 هل غيّر `api/public.ts`/gateway wiring؛ (ب) فرع `fix/vercel-api-entry-extension` (commit `74d35743` — ESM entry `.js`) جرّب دمجه؛ (ج) env vars للـVercel function (DATABASE_URL/PG)؛ (د) logs الـfunction. المطلوب: `/api/content/status` و`/api/content/quran/surahs` و`/api/content/hadith/status` = 200 مع JSON حقيقي. أضف `scripts/prod-content-probe.mjs` (curl لكل المسارات) كـCI smoke قبل أي نشر.

0.3 **أمان:** أدرِك دوران أي GitHub PAT ظهر في تصادير محادثات. انقل `كلمة مرور PostgreSQL.txt` خارج المستودع أو أضفه لـ`.gitignore` + أدِر كلمة السر. ابحث بـ`git log -p --all` عن أي أسرار أخرى.

0.4 **تسوية الفروع:** احذف الفروع المدمجة بالكامل (`feat/institution-shell-20261212`, `feat/kids-yra08-noscroll-20261212`). افتح PRs صغيرة للـ`fix/google-oauth-default-redirect` و`fix/vercel-api-entry-extension` (rebase على main أولاً). احتفظ بـ`recovery/visual-noscroll-20261211` حتى مراجعة الـwip.

## المرحلة 1 — القرّاء والصوتيات (P1 الأساسي)

1.1 **آية-بآية:** أضف provider ثانٍ معتمد-الحقوق للملفات per-ayah (نمط `NNNNNN.mp3` مثل everyayah / cdn.islamic.network، بعد اعتماد `needs_license_review → cleared_with_attribution` في `shared/knowledge-registry.ts` L1073). وسّع `mp3quran-catalog.ts` إلى `audio/ayah/:surah/:ayah/reciters`. في `QuranPage.tsx` (player L221–561) نفّذ: تشغيل متسلسل للآيات + **highlight للآية الحالية** في المصحف + scroll-into-view.

1.2 **وضع الحفظ (Hifz Mode):** تكرار آية (1–∞)، A-B loop، تكرار نطاق (آية→آية)، عدّاد، إخفاء النص تدريجيًا. مكوّن جديد `visual-golden/components/quran/MemorizationPanel.tsx`؛ persist في localStorage منظم (`yra-hifz-sessions`).

1.3 **Fallback chain:** عند `onError` جرّب القرّاء التالي المتاح لنفس السورة تلقائيًا (حد 3 محاولات) قبل رسالة الخطأ الصادقة.

1.4 **رفع الـcap:** شِل `.slice(0, 40)` من `mp3quran-catalog.ts` L117؛ أضف endpoint `audio/reciters/all` + بحث/فلترة بالاسم والرواية في UI (AudioPage + QuranPage). صفّح riwayat من اسم الـmoshaf واعرض **تحذيرًا** عند تشغيل رواية ≠ Hafs فوق نص Hafs.

1.5 **سرعة في AudioPage:** اربط `playbackRate` (L345) بـslider 0.5–2 مثل QuranPage؛ persist.

1.6 **كاش offline اختياري (بعد حقوق):** Cache API + service worker للسور المحددة "حفظ للاستماع دون نت" مع مؤشر صادق وحد حجم؛ لا تدّعِ availability إلا بعد التنزيل الفعلي.

1.7 **تنظيف:** احذف `client/src/data/quranAudio.ts` (قائمة ميتة ببيانات مختلقة) أو استبدلها بقائمة مراجعة-حقوق حقيقية.

## المرحلة 2 — توحيد الـShell والبصريات (P1)

2.1 **انقل `/dashboard` و`/bab-alsamaa-settings` إلى InstitutionShell** (أزل AppLayout من App.tsx). أعد تصميم `/dashboard` كـ"Institution Overview" بنفس نظام الglass tokens.

2.2 **احذف الـlegacy dead pages العشرة** في `client/src/pages/` بعد grep تأكيدي أنها غير مستوردة؛ وحذف `contexts/ThemeContext` و`client/src/locales/*` المهجورة بعد نقل أي مفاتيح مستخدمة.

2.3 **مطابقة المرجع للصور المعتمدة:** طبّق المرجع البصري المعتمد لكل wing من `references/` و`artifacts/visual-parity*` مع overlay diff، وحافظ على no-scroll للأقسام التي قررها المالك (kids/home) على كل الـviewports (1920/1440/1366/1024/768/430/390/375/360).

2.4 **تقسيم الـbundle:** استخرج `review-gates` من الchunk المشترك (dynamic import)، وحمّل three.js lazy داخل مشاهد 3D فقط. هدف: initial JS < 300KB gzip، وأثبت بقياس Lighthouse/WebVitals قبل/بعد في `artifacts/perf-20261213/`.

## المرحلة 3 — الموقع العام والعالمية (P1–P2)

3.1 أنشئ صفحات: `/about`، `/privacy`، `/terms`، `/contact` على نفس الـshell (AR+EN بحد أدنى)، وضيفها للـsitemap والfooter.

3.2 **ترجمة المحتوى فعليًا** لـen على الأقل في الأجنحة الرئيسية (home/who-is-muhammad/seerah hub/quran chrome) عبر `content-language.ts` بدل الـhardcoded Arabic، مع RTL/LTR سليم.

3.3 SEO: hreflang، meta/OG لكل صفحة، structured data (WebSite + Article + Person للسيرة).

## المرحلة 4 — المحتوى والصدق (P2)

4.1 اربط فهرس الحديث الكامل (34,153) بالـAPI بدل عينات الـ4 أو وسّم الصدق في UI.
4.2 ورّق سير المراجعة البشرية لـ206 سجل (review:seerah pipeline).
4.3 املأ قناة موافقة وسائط واحدة على الأقل في Noor/Kids لتفعيل البوابات.

## قواعد غير قابلة للتفاوض

1. لا دمج لنفسك؛ PR على main مع CI أخضر (check + test:p0 + lint + validate:sources).
2. كل ادعاء بصري أو أدائي مقاس بلقطة/قياس في `artifacts/` — لا نسب مئوية مخترعة.
3. الحوكمة الصادقة للحالات (`BLOCKED_VERIFICATION`, `UNVERIFIED`) تُحترم في كل UI.
4. لا حذف أو force-push لأي عمل غير مدمج؛ recovery أولاً.
5. عربي RTL أولًا، وثبات الأداء (لا blur-canvas خلفيات تكسر FPS على 768px).
