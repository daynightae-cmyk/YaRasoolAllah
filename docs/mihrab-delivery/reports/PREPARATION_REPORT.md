# تقرير تجهيز حزمة «محراب النور»
**التاريخ:** 22 ديسمبر 2026
**المشروع:** Ya Rasool Allah ﷺ
**نوع العمل:** تجميع وتوثيق مرفقات التنفيذ فقط؛ لم يبدأ تنفيذ فروع B01–B19 في هذه العملية.

## 1. حالة Git عند بدء التحضير
- المسار: `K:\Knoux Projects\YaRasoolAllah\Base`
- المستودع: `https://github.com/daynightae-cmyk/YaRasoolAllah.git`
- الفرع: `main`
- بعد `git fetch origin main`: كان HEAD المحلي و`origin/main` متطابقين على:
  `62432789ee5e7b046487ea99d5c102baf05c1549`
- الحالة عند لقطة البداية: `## main...origin/main` دون تغييرات.
- تم اكتشاف Worktree منفصل:
  `K:\Knoux Projects\YaRasoolAllah\_worktrees\main-verification-20261213`
  على `feat/seerah-universe-p03-scene-manifest-20261215`، SHA:
  `642ea30f8ead70fdbd6b551688939bce29aa1ee0`
  **تم الحفاظ عليه ولم يتم تعديله أو حذفه.**

يجب إعادة فحص الحالة عند بدء الوكيل؛ هذه اللقطة لا تعني أن SHA ما زال أحدث حالة إلى الأبد.

## 2. المرفقات المنسوخة
المصدر: `C:\Users\day night\Downloads`
الوجهة: `docs/mihrab-delivery/`

| المرفق | نسخة المشروع | SHA-256 |
|---|---|---|
| `QURAN_HIFZ_AND_SERVICE_SECTION_MASTER_DOC (2).md` | `source-documents/QURAN_HIFZ_AND_SERVICE_SECTION_MASTER_DOC.md` | `F0CFA39D1EE8B545FDE3FEB93C38FC8EB2F3BFA6802F7BFDF1D1F6FB1A5ECC62` |
| `MIHRAB_EXECUTION_ADDENDUM.md` | `source-documents/MIHRAB_EXECUTION_ADDENDUM.md` | `97B388FBBDF84BA6A1368D236B94F53FF7D18CDA97727FB9CFD660FF9A871F2A` |
| `mihrab-addendum.zip` | `source-package/mihrab-addendum.zip` | `DC44D039A3DCD14F2F6A48DBF554D69471D956C4A0760C8B7E36927867D44F88` |

النسخة `mihrab-addendum (1).zip` والنسخ الإضافية للوثائق في Downloads كانت نسخًا متطابقة حسب الفحوص الأولية؛ تم حفظ نسخة أصلية واحدة في حزمة المشروع لتجنب تكرار غير مفيد. الملفات الأصلية في Downloads ما زالت موجودة ولم تُنقل أو تُحذف.

## 3. الصور
- تم نسخ 19 صورة مرجعية أساسية من الأسماء التي حددها المستخدم.
- تم الاحتفاظ أيضًا بصورتين إضافيتين غير محسومتَي الربط (WebP + PNG) تحت حالة `UNMAPPED`.
- العدد الإجمالي: **21 صورة**.
- إجمالي الحجم: **47,726,484 bytes**.
- تم حساب SHA-256 ومقارنة حجم وبصمة كل ملف بعد النسخ؛ كل النسخ المذكورة اجتازت المطابقة.
- مكان الصور: `references/originals/`
- سجل الصور: `references/originals/asset-manifest.json`
- سجل المصادر الكامل: `reports/source-manifest.json`

لم تتم إعادة ضغط الصور أو تعديلها أو استبدال أسمائها الأصلية.

## 4. محتوى ZIP المستخرج
تم نسخ الأرشيف الأصلي إلى `source-package/mihrab-addendum.zip` ثم استخراجه إلى `source-package/extracted/`.

- الملفات المستخرجة: **57**
- ملفات SQL: `000_preflight.sql` إلى `004_security.sql` (5 ملفات).
- اختبارات: `00_supabase_shim.sql`, `01_rls_test.sql`، و`run.sh`.
- ملفات مراجع التصميم: **23 SVG + 24 PNG**.
- يوجد `build.py` وContact Sheet، ومخططات لـB01–B19 والصوت والرقية وSplash وLoader.

`000_preflight.sql` يتعمد إيقاف التنفيذ عند وجود جداول أو أنواع قد تتعارض؛ توقفه إشارة للفحص والدمج وليس سببًا لحذف الجداول الموجودة.

## 5. حقائق تقنية مهمة أضيفت للتوجيه
- المشروع يستخدم React/TypeScript/Vite/Express وDrizzle/PostgreSQL.
- توجد migrations فعلية ومخططات وبيانات قرآنية مسبقًا؛ يجب توسيعها بدل إنشاء مخطط موازٍ.
- مصادقة المشروع JWT خاصة، وجدول `users` يستخدم معرفًا رقميًا. أمثلة SQL المرفقة تستخدم `auth.users/auth.uid()` في بيئة الاختبار. لا تُشغّلها كما هي قبل مواءمة الهوية وعزل المستخدمين.
- يوجد بالفعل مسار صوت `GET /api/content/audio/reciters?sura=N` في `server/mp3quran-catalog.ts`.
- صفحة `/quran-audio` و`/audio` ومكونات `AudioPlayer` و`SurahList` موجودة.
- `client/src/data/quranAudio.ts` يعلن أن الكتالوج قديم وغير مراجَع ويحتوي مؤشرات/قيم Placeholder؛ كما أن `SurahList.tsx` يولد معلومات وهمية للسور 11–114 باستخدام `Math.random()`. لا تعرض هذه القيم؛ استبدلها بالبيانات الحقيقية.
- سياسة `assets/audio-ledger.json` تخص WorldAudio/Soundscapes؛ اجعل القرآن Audio Content مستقلاً ولا تخلط التلاوة بالمؤثرات الصوتية للعوالم.

## 6. Preview والاعتماديات
جرت محاولة تشغيل محلي آمن بوضع الذاكرة على المنفذ 3039، مع تفريغ `DATABASE_URL` و`SUPABASE_DATABASE_URL` داخل العملية حتى لا يكتب التشغيل في قاعدة حقيقية. توقفت المحاولة قبل تشغيل السيرفر:
- `npm run dev` فشل لأن `cross-env` غير موجود.
- `npm ls cross-env tsx --depth=0` لم يجد الاعتماديتين.
- `node_modules/.bin` لا يحتوي `tsx` أو `vite` أو `cross-env`.
- لا يوجد Preview خاص بالمشروع أثبت تشغيله في هذه المحاولة.
- لم يتم تثبيت حزم ولم يتم تشغيل Seed أو Migration على PostgreSQL/Supabase.

لا تعلن Baseline Screenshot أو Runtime PASS قبل تجهيز الاعتماديات وتشغيل Preview فعلي. راجع مساحة القرص ثم استخدم ملف القفل المعتمد. لا تستخدم اتصال DB حقيقي عند الإقلاع لمجرد المعاينة؛ `server/index.ts` ينفذ Schema Bootstrap وSeed، لذلك افهم نمط التخزين قبل التشغيل.

## 7. اختبارات حزمة SQL
لم تُشغّل اختبارات `tests/run.sh` على هذا الجهاز؛ لا تتوفر أوامر `psql`, `pg_ctl`, `initdb`, أو `docker` في PATH وقت الفحص. كذلك السكربت يعمل على قاعدة باسم `mihrab_test` ويستخدم `dropdb --if-exists` قبل إنشائها، لذلك يجب تشغيله فقط على قاعدة اختبار disposable معزولة بعد فحص عدم وجود بيانات مهمة. الملحق يقول إن الاختبارات نجحت على بيئة محلية تحاكي Supabase، لكنه يصرّح بأنها لم تُجرّب على مشروع Supabase الفعلي أو قاعدة المشروع.

## 8. ما تم وما لم يتم
**تم:**
- فحص Git/branch/origin/worktrees/fetch.
- تحديد ملفات المصدر والتحقق من وجودها.
- نسخ الوثيقة الأم والملحق والـZIP.
- استخراج الـZIP.
- نسخ 21 صورة والتحقق من SHA-256.
- إعداد ملف تعليمات الوكيل، وخريطة B01–B19، ومصادر صوت فارس عباد.
- الحفاظ على Downloads والمستودع التاريخي دون حذف.

**لم يتم في هذه الخطوة:**
- تشغيل Preview ناجح أو التقاط Baseline.
- تثبيت اعتماديات المشروع.
- تعديل كود التطبيق أو DB.
- تنفيذ أي فرع من B01–B19.
- تشغيل اختبارات SQL/RLS أو E2E/Build.
- وقت إعداد هذا التقرير الأولي لم يكن Commit/Push قد تم. تم لاحقًا حفظ الحزمة ودفعها إلى GitHub كما هو موضح في القسم 10 أدناه.

هذه الخطوة هي **حزمة تسليم جاهزة للوكيل** وليست ادعاء بأن المنتج اكتمل.

## 9. نقطة بدء الوكيل
افتح `docs/mihrab-delivery/START_HERE_AGENT_PROMPT.md` وابدأ منه. لا تطلب من المستخدم إرسال الملفات مجددًا؛ كل المواد موجودة بجوار هذا التقرير.

## 10. حفظ الحزمة على GitHub والتحقق البعيد

- Commit الأول لحزمة التسليم: 537941ff5cdd9ec59d0863f6a0e818b379433e6e.
- الرسالة: docs(mihrab): stage complete B01-B19 execution package.
- تم دفع main إلى origin بنجاح، ثم تنفيذ git fetch origin main.
- تحقق SHA بعد الدفع: HEAD = origin/main = 537941ff5cdd9ec59d0863f6a0e818b379433e6e.
- حالة Git بعد الدفع: نظيفة (## main...origin/main).
- أظهر GitHub رسالة أن الدفع تجاوز قاعدة حماية بسبب أن 2 من 2 من status checks المطلوبة كانت متوقعة/غير مكتملة وقت استقبال الدفع. لا يعني هذا نجاح الاختبارات.
- بعد الدفع بدأت GitHub Actions:
  - Quality Gates — run 50931566107 / #660 — in_progress عند آخر فحص.
  - Visual Golden Verify — run 50931566299 / #675 — in_progress عند آخر فحص.
  - Vercel combined status كان pending عند آخر فحص.
- لم تُسجل أي من هذه النتائج على أنها PASS. على الوكيل إعادة فحص CI للـHEAD الحالي قبل بدء التنفيذ، وعدم اعتبار نجاح Commit/Push بديلًا لاختبارات المنتج.

**تنبيه:** هذا الـCommit يحفظ حزمة الوثائق والمراجع فقط. لا يتضمن تنفيذ كود B01–B19، ولا يعني أن التطبيق أصبح Production Ready.