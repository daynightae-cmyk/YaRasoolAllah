# تقرير الأوديت الشامل — Ya Rasool Allah ﷺ — 2026-12-13

**نطاق الأوديت:** القرّاء والصوتيات · البيانات · السرعة · البصريات والـShell · النواقص · الفروع والإنتاج · صفحات الموقع العام. أُجري على HEAD `647482b2` (فرع `feat/seerah-living-rebuild-20261212`) + live probes على الإنتاج.

---

## 0) ملخص تنفيذي (الحكم في سطر)

المنصة **حيّة وبنيتها قوية جدًا** (InstitutionShell موحّد، ~2000 اختبار p0، typecheck نظيف، CI أخضر تاريخيًا)، لكن:

- 🔴 **P0 قاتل في الإنتاج الآن:** كل مسارات `/api/content/*` على `https://www.yarasoolallah.it.com` ترجع **HTTP 500** (سور القرآن، الحديث، الحالة). الموقع يخدم HTML فقط دون أي بيانات حية عبر الـgateway.
- 🔴 **P0:** 3 فروع دُمجت رسميًا (PR #140/#141) لكن local main/main الفروع لم تُحذف/تُحدَّث — و**10 ملفات staged غير مُcommitted** في worktree `shell-unification` (عمل Sources/Library/Anees بصري) سيفقد.
- 🔴 **P0 أمني سابق:** GitHub PAT ظهر في تصدير محادثة قديم — يجب التدوير (لم يُثبت التدوير).
- 🟠 **P1:** القرآن الصوتي بث surah-granular فقط؛ لا تزامن آية-بآية، لا تحميل offline، لا وضع حفظ/تسميع، لا fallback بين القرّاء.
- 🟠 **P1:** صفحتان على الـshell القديم (`/dashboard`, `/bab-alsamaa-settings`) + ~10 صفحات legacy ميتة + نظامان متوازيان للثيمات واللغات.

**القرار:** إصلاح الـ500 أولاً قبل أي شيء بصري. لا يصح إعلان «مكتملة» حتى ذلك.

---

## 1) الفروع والمستودع (Reconciliation)

| الفرع | الحالة |
|---|---|
| `main` = `origin/main` = `71dbc69c` "Unify the institution shell across every wing (#141)" | متزامن ✅ |
| `feat/institution-shell-20261212` | مُدمج PR #141 → حذف آمن |
| `feat/kids-yra08-noscroll-20261212` | مُدمج PR #140 → حذف آمن |
| `feat/liberate-sources-library-anee-20261213` | identical لـmain لكن **worktree فيها 10 ملفات staged غير محفوظة** (SourcesPage tsx/css، AneesCompanion، Library hub/shelf/collections/chips css، LibraryPage tsx/css، sources-vault-composition test) → **commit الآن على فرع مسمى** |
| `fix/google-oauth-default-redirect` | commit واحد غير مُدمج `5b84378c` (20 behind) |
| `fix/vercel-api-entry-extension` | commit واحد غير مُدمج `74d35743` (21 behind) — **محتمل أنه سبب/علاج الـ500** |
| `recovery/visual-noscroll-20261211` | commitان غير مُدمجين (wip one-viewport) |
| `rescue/wip-one-viewport-202611` | subset من recovery → حذف بعد تأكيد |
| `feat/seerah-living-rebuild-20261212` (الحالي) | 2 commits متقدمة على main: إعادة بناء hub السيرة + 10 محطات + ambient policy مع test مانع |

## 2) الإنتاج (Production)

- `GET /` → 200 (Vercel edge) ✅ · `/sitemap.xml` → 200 ✅ · `/robots.txt` → 200 ✅
- `GET /api/content/status`, `/api/content/hadith/status`, `/api/content/quran/surahs` → **500 ❌❌❌**
- مرجع تاريخي: آخر نشر موثّق على `666ab7b1…` (لم يُعاد التحقق؛ لا Vercel credentials).
- **السبب المرجّح:** إما تعطل الـ`/api/public` serverless (env/DB connection) أو تراجع من دمج #141. فرع `fix/vercel-api-entry-extension` (الصريح لـESM entry) لم يُدمج أبدًا.

## 3) أوديت القرّاء (القارئين) والصوتيات — تفصيل كامل

### 3.1 البنية الحالية
- **الرئيسية live:** `server/mp3quran-catalog.ts` → `GET /api/content/audio/reciters` بروكسي ديناميكي لـ`mp3quran.net/api/v3/reciters` (zod-validated، cache 60 دقيقة/سورة، rate-limit 1/1.5s، cap **40 قارئًا**، أسماء بالعربية).
- **نمط الرابط:** `<server>/<surahNNN>.mp3` — hostname مقصور صرامة على `mp3quran.net` (server + client allowlist مزدوج في `quran-recitation.ts`).
- **التشغيل:** `<audio>` native streaming مباشرة من CDN — بث فقط، **صفر تحميل/كاش** (الـgovernance يمنع ادعاء التحميل حتى تُراجع الحقوق).
- **الموجود الجيد:** resume بموضع دقيق (سورة+قارئ+ثانية)، MediaSession، تكرار السورة، سرعة في QuranPage، تتابع تلقائي للسورة التالية، رسائل خطأ عربية صادقة.
- **النص:** Hafs Uthmani فقط (Tanzil 1.1، 114/6236، SHA-256 موثّق). **لا Warsh/Qaloon نصًا، لا word timings، لا verse timings.**
- **الترجمات:** en.sahih / fr.hamidullah / ur.jalandhry (alquran.cloud) + QuranEnc editions. **التفسير:** الميّسر فقط live؛ الكلاسيكية (Tabari/Ibn Kathir/Qurtubi…) metadata عبر OpenITI فقط.
- **قائمة معزولة ميتة:** `client/src/data/quranAudio.ts` — 8 قرّاء بـviews/ratings مُختلقة وروابط archive.org، غير مستوردة في أي مكان → حذف أو مراجعة حقوق كاملة.

### 3.2 نواقص القرّاء (كلها موثقة بمسارات)
1. **لا تزامن آية-بآية** (الملف `NNN.mp3` كامل فقط؛ برومبت المرجع للمالك يطالب صراحة بـverse sync) — لا highlight للآية الحالية.
2. **لا وضع حفظ (Hifz):** التكرار ثنائي (السورة كلها) — لا تكرار آية، لا A-B loop، لا عدّاد تكرار.
3. **لا offline audio:** لا Cache API، لا service-worker، لا ملفات صوت في المستودع.
4. **Cap 40 قارئًا** (`mp3quran-catalog.ts` L117) — لا تصفح كتالوج كامل، لا بحث/فلترة بالقرّاء أو الرواية، لا سِيَر قرّاء.
5. **لا فلترة بالرواية** — نص الشاشة Hafs دائمًا؛ تشغيل Warsh/Qaloon صوتيًا فوقه **بلا أي تحذير**.
6. **لا fallback chain** بين القرّاء عند فشل البث (خطأ يدوي فقط).
7. **السرعة في AudioPage = 1 ثابتة** (L345) — موجودة في QuranPage فقط.
8. **لا queue/playlist، لا قرّاء مفضّلون؛** Auto-advance بنفس الترتيب الكانوني فقط.
9. **EveryAyah/QuranicAudio قفلها governance** (`needs_license_review`) — إضافة آية-بآية تتطلب عمل حقوق لا كودًا فقط.
10. **No bitrate exposed، لا قسم juz/hizb jump داخل سورة طويلة، لا tajweed audio، لا dual-reciter compare.**

## 4) أوديت الصفحات والـShell وUI

- **Shell موحّد:** `visual-golden/components/shell/InstitutionShell.tsx` — sidebar 14 wing، Ctrl+K palette، Splash، WorldBackdrop، AmbientSound، per-wing theming، RTL كامل، reduced-motion. **~93% تغطية.**
- **Design system:** CSS custom-properties كامل (`visual-base.css`): obsidian/gold/parchment، glass tokens، خطوط Amiri/Cairo/Noto Naskh. Glassmorphism منتشر وبصريات عالية الجودة.
- **الصفحات المستقلة (bare):** `/access`, `/content-management`. **Legacy shell:** `/dashboard`, `/bab-alsamaa-settings`. **Legacy dead files:** ~10 صفحات في `client/src/pages/` غير مستوردة (HomePage, QuranPage, IslamicKnowledgePage, WomenInIslamPage, WhoIsMuhammadPage, PropheticDayPage, PrayerGuidePage, QiblaCompassPage, DigitalTasbihPage, FivePillarsPage).
- **نظاما ثيمات متوازيان:** shell `data-theme` (الحقيقي) vs `contexts/ThemeContext` Tailwind-dark (legacy فقط). **نظاما لغات متوازيان:** `LanguageContext` JSONs vs `visual-golden/lib/i18n.ts` + dict مهجور في `client/src/locales/`.
- **الأقسام الجديدة:** سيرة (5 مسارات + 3D terrain + عالم شخص أول) state=review؛ أطفال (Story Garden 45 قصة حقيقية، كتالوج فيديو معتمد = 0 بالسياسة)؛ مشكاة/نور (1154 سطر، 7 بوابات مراجعة، **0 وسائط معتمدة → لا شيء يُشغّل**)؛ عبادات (حقيقية ومحلية؛ البوصلة UNVERIFIED على hardware).
- **i18n:** واجهة ar/en/fr/ur موجودة لكن **المحتوى نفسه عربي-hardcoded** — الترجمة الفعلية للمحتوى غير موجودة (فرصة تنافسية عالمية).

## 5) السرعة والأداء

- `review-gates` chunk = **805.61KB gzip** (P1 موثق سابقًا) — QuranPage 86KB وKidsPage 60KB وAtlasPage 64KB كصفحات lazy (جيد) لكن الـchunk المشترك ضخم.
- لا code-splitting على مستوى 3D (three.js 0.187 في bundle الرئيسي) — يُفحص.
- Transfer الفعلي على `/kids` **غير مقيس**. لا Lighthouse/WebVitals baseline مأخوذة هذه الجلسة (نقطة أوديت مفتوحة).
- Headers سليمة: immutable للـhashed assets، 1h للبيانات و3D.

## 6) الأمان والحوكمة

- PAT مُسرّب في تصدير محادثة قديم → **تدوير فوري مطلوب**.
- Branch protection على main (contexts quality+verify) موثقة.
- `كلمة مرور PostgreSQL.txt` **في جذر المستودع غير مشفّرة في git** — تحقق من `.gitignore` وإزالة/تدوير.
- CORS/HSTS/legacy-410 موثقة سابقًا كخضراء.

## 7) نواقص عامة إضافية

- `/api/content/hadith` بحث العميل = 34,153 مقابل DB = 4 عينات (فجوة صدق قائمة).
- 0/206 سيرة موقّعة بشريًا · 0 وسائط حقوقية · Basirah صفحة نحيفة · `/media-review` نحيفة.
- **لا صفحات موقع عام كاملة** (About/Privacy/Contact/Terms) — الحرية تعتمد على `/sources` فقط؛ ضروري عالميًا (AdSense/app stores).

---

# 🧭 البرومبت الهندسي الشامل للمطور — MASTER EXECUTION PROMPT v2 (2026-12-13)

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
