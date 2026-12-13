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
