# 00 — Executive Summary (2026-12-11)

**المشروع:** Ya Rasool Allah ﷺ — منصة معرفية إسلامية متعددة الأسطح.
**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**Baseline:** `main` = `origin/main` = `6654aa3b972933a1479f4528b939a9595525b297`،
شجرة tracked نظيفة، 0 stashes، 3 فروع بعيدة فقط (main + إصلاحان مكافئان).
**CI على HEAD:** Quality Gates `48684137153` = success، Visual Golden Verify
`48684137187` = success.
**الإنتاج:** `https://www.yarasoolallah.it.com` يخدم فعليًا (health 200،
persistence=postgres، 114 سورة، 6 مجموعات حديث، password/passkey/biometric مفعّلة وGoogle/phone معطّلان).
**آخر نشر موثّق تاريخيًا:** `dpl_Gz1uYjQE3LeAFQM8qwyKYoneeG7x` على
`666ab7b1…` — **لم يُعد التحقق منه** لغياب Vercel credentials.

## الحكم في سطر

المنصة **حيّة وتخدم محتوى حقيقيًا**، لكنها **ليست جاهزة لإعلان «مكتملة/موثقة»**
ولا لإغلاق P0 المتبقي: المرجع البصري الجديد للأطفال لم يُنفّذ بعد، لا سكرول
لم يُعمَّم، الحديث الكامل غير متاح عبر الـAPI، 0/206 سيرة موقّعة بشريًا،
0 أصل وسائط حقوقي، والمطابقة البصرية coarse (68.4–81.1) وليست pixel parity.

## ما تم إثباته اليوم (وليس ادعاء)

| المجال | الدليل |
|---|---|
| Git | HEAD == origin/main؛ لا PRs مفتوحة؛ الفرعان البعيدان patch-equivalent (`git cherry main` = `-`) |
| حماية main | contexts `quality`,`verify`؛ force-push/delete ممنوعان؛ `strict=false`, `enforce_admins=false` |
| جودة main | check PASS، test:p0 PASS، build PASS، lint 0 errors/1 warning، validate:sources PASS |
| جودة فرع الـWIP | بعد إصلاحين: 9/9 focused، **1,166/1,166** p0، check/build/lint PASS، مدفوع إلى origin |
| إنتاج | health/auth/surahs/ayahs/collections/status/knowledge/sitemap/robots 200؛ Google 501، phone disabled، daily-verse 410 |
| صدق الحديث | `fullCorpusAvailable=false`، `localSampleCount=4`، `scope=local_development_samples` |
| مراجع | 11 golden معتمدًا؛ 01–10 مطابق بايت لـRAR و`K:\New Folder`؛ 11 مطابق بصريًا لـOWNER_PACK `08_children` |
| بيانات | 114/6,236 قرآن مع تحقق 31/31؛ 34,153 حديثًا في فهرس العميل؛ 9,129 عملًا مكتبيًا metadata-only؛ 206 سيرة |
| staging | `_data-staging` 346 ملفًا / 113,087,158B؛ 341/341 SHA manifest متحقق |
| أمان أساسي | لا أسرار في المستودع؛ HSTS مفعّل؛ legacy demo endpoints = 410؛ CORS native محكم |

## القرارات الحاكمة الجديدة

1. **توجيه المالك 2026-12-11 (صريح):** صورة
   `YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` هي مرجع `/kids` «تمامًا»،
   وكل قسم **بلا سكرول**، والمرجع هو القسم كاملًا والمحتوى داخل بلوكاته.
   هذا يسحب البساط من REF-11 (البوابة الهادئة) بالنسبة لـ`/kids` مع حفظه
   كسجل معتمد تاريخي — وليس حذفًا.
2. **الحالة الفعلية تعلو على التقارير:** كل ادعاء تاريخي غير قابل لإعادة
   الإثبات اليوم موسوم `BLOCKED_VERIFICATION` أو `UNVERIFIED`، لا PASS.
3. **لا دمج للـWIP قبل قرار بصري:** الفرع أخضر تقنيًا لكن الـhome composition
   مختلف عن المعتمد 01؛ يبقى على فرع مسمّى ومدفوع.

## أخطر 10 نتائج

| # | النتيجة | الخطورة | الدليل |
|---|---|---|---|
| 1 | `/kids` لا يطابق توجيه المالك الجديد، والمرجعان متعارضان (MAD 76.03) | P0 | mapping + owner directive |
| 2 | main يخالف «بلا سكرول»: home 3080px، ghazawat 6047px، relationships 1320px | P0 | before-report.json |
| 3 | الحديث الكامل غير متاح: DB = 4 عينات، search(q=mercy)=[]، client = 34,153 | P0 | production probes |
| 4 | 0/206 سجل سيرة موقّع بشريًا | P0 | review:seerah |
| 5 | 0 أصل وسائط حقوقي + 0 كتاب صوتي rights-cleared + OpenITI NC-SA محجوب | P0 | validate:sources / PR-67 |
| 6 | SHA نشر الإنتاج غير مُثبت هذه الجلسة | P1 | no token/project.json |
| 7 | المطابقة البصرية coarse فقط، ولقطتا hadith/kids غير صالحتين | P1 | parity report |
| 8 | `review-gates` 805.61KB gzip؛ transfer الفعلي على /kids غير مقيس | P1 | build log |
| 9 | GitHub PAT ظهر في تصدير محادثة قديم؛ يجب تدويره | P0 | session export (القيمة لا تُطبع) |
| 10 | 503 متقطع أول استدعاء لبحث المكتبة ثم 200 | P1 | probe 19:03Z |

## قرار الإطلاق

- **الإعلان «منصة مكتملة»:** **NO-GO**.
- **الاستمرار كمنصة حيّة مع إفصاحات صادقة:** مسموح ومُثبت حاليًا.
- **نشر تغييرات runtime جديدة:** مشروط بـCI أخضر + إثبات deployment SHA +
  تصريح المالك. لا نشر في هذه الجلسة.

## الخطوة التالية الواحدة

تنفيذ `/kids` على مرجع YRA 08 بتكوين no-scroll، مع قياسات viewport
(1920/1440/1366/1024/768/430/390/375/360) ولقطات before/after/overlay/verdict،
ثم عرض النتيجة للمالك قبل أي دمج. بالتوازي: تدوير الـPAT وإغلاق فجوة بحث
الحديث بصدق (إما ربط الفهرس الكامل أو وسم local-only بلا مواربة).
