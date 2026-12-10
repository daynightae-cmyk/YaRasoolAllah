# 03 — الإنتاج وAPI والبيانات (Production, API & Data)

**الهدف:** فصل «ما يعمل» عن «ما يبدو أنه يعمل». كل رقم هنا من مسبار مباشر
على `https://www.yarasoolallah.it.com` بتاريخ 2026-12-10.

---

## 1. مصفوفة API الإنتاج

| المسار | الحالة | الحجم/الزمن | الحكم |
|---|---|---:|---|
| `/api/health` | **200** | 113B · 0.5–1.8s دافئ | يعمل، لكنه **ضحل** (لا يفحص DB فعلًا) |
| `/api/content/surahs` | **200** | 24,508B · 0.8–5.1s | 114 سورة — يعمل |
| `/api/content/hadith/collections` | **200** | 3,475B | ست مجموعات — يعمل |
| `/api/content/hadith/bukhari/records?limit=1` | **200** | 1,993B | سجل عينة — يعمل |
| `/api/content/hadith/muslim/records?limit=1` | **200** | 1,099B | سجل عينة — يعمل |
| `/api/content/hadith/search?q=الله` | **200** | 4,224B | نتائج من **4 عينات** فقط |
| `/api/content/hadith/search?q=رسول` | **200** | 1,144B | نتائج محدودة |
| `/api/content/hadith/search?q=النبي` | **200** | 1,099B | نتيجة واحدة |
| `/api/content/hadith/search?q=صلاة` | **200** | `[]` (2B) | لا نتيجة — ليست عطلًا تقنيًا |
| `/api/content/hadith/search?q=محمد` | **200** | `[]` (2B) | نفس السبب |
| `/api/content/quran/translations?surah=1&language=en` | **200** | 818B | يعمل |
| `/api/content/quran/tafsir?surah=1` | **200** | 4,502B | يعمل |
| `/api/content/quran/translation?sura=1&translation=en` | **404** | — | **عقد مفقود في المصنع العام** |
| `/api/content/library/search?q=fiqh` | **200** | 1,384B | يعمل |
| `/api/content/knowledge` | **200** | 12,345B | يعمل، لكنه ليس 34k حديثًا |
| `/api/auth/methods` | **200** | 176B | passkey/biometric/password true · **google false** · phone true · **sms none** |
| `/api/auth/google/start` | **501** | — | غير مهيأ |
| `/api/auth/google/callback` | **302** | — | يعيد التوجيه لخطأ تهيئة |
| `/api/prayer-times/:city` | **410** | — | عزل legacy مقصود |
| `/api/daily-verse` | **410** | — | عزل legacy مقصود |
| `/robots.txt` | **200** | 23B | `User-agent: * / Allow: /` |
| `/sitemap.xml` | **404** | — | SEO ناقص |
| `/manifest.webmanifest` | **200** | 745B | PWA manifest موجود |
| `/data/library-catalog.v1.json` | **200** | **10,775,801B** | بلا ضغط، `max-age=0` |

---

## 2. سبب كل عطل (Root Cause)

### 2.1 `/api/content/quran/translation` = 404

- المسار مسجّل في `server/create-app.ts` عبر `registerQuranEncTranslationRoutes`.
- `server/create-public-content-app.ts` **لا يستورد ولا يسجّل** هذا المسار.
- `/api/content/*` يمر عبر `api/public.ts` → `createPublicContentApp`.
- الاختبار `quranenc-translations.test.ts` يختبر الدالة/التطبيق الكامل، لا المصنع العام.

**الحكم:** عقد موجود في الكود، غائب في الإنتاج. إصلاحه في §2 من `02`.

### 2.2 بحث الحديث يعيد `[]` لبعض الكلمات

- `/records` يعيد سجلات من DB، و`validate:sources` يعلن **4 review-pending hadith samples**.
- البحث في `PostgresStorage.searchHadith` يستخدم `ILIKE` على 4 حقول.
- لا يوجد في DB فهرس 34,153؛ الفهرس الكبير في العميل (`HadithCorpusShelf`) وليس في قاعدة البيانات.

**الحكم:** البحث **يعمل** لكنه يبحث في 4 سجلات. المشكلة بيانات/مصدر حقيقة، لا regex.
الحل: إما استيراد الفهرس إلى DB مع FTS/`pg_trgm`، أو خدمة البحث من فهرس ثابت مع
`total/indexed/source` صريح، أو توثيق أن البحث «عينة تطويرية» في الواجهة.

### 2.3 Google OAuth = 501

- `/api/auth/methods` يعلن `google.enabled=false`.
- `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` غير موجودين في بيئة الإنتاج.
- `GOOGLE_REDIRECT_URI` يمكن اشتقاقه، لكن يجب تسجيله في Google Cloud Console:
  `https://www.yarasoolallah.it.com/api/auth/google/callback`.

**الحكم:** BLOCKED بانتظار إعداد المالك + إصلاح تخزين الهويات (§5 في `02`).

### 2.4 SMS = none

- `phone.enabled=true` و`smsProvider=none`.
- OTP يُنشأ لكن لا يُسلَّم في الإنتاج (قد يُطبع في logs في dev).
- هذا **وعد واجهة غير مطابق للواقع** إن ظهر خيار الهاتف للمستخدم.

**الحكم:** إما إعداد Twilio (SID/Token/From) أو تعطيل phone في `methods` والواجهة
مع رسالة صادقة.

### 2.5 الكتالوج 10.7MB

- ملف ثابت واحد، بلا gzip/br، و`Cache-Control: max-age=0`.
- 2.0–2.5s لكل طلب، ويزيد مع شبكة الجوال.
- لا يوجد `ETag` مفيد إن كان الملف يتغير كثيرًا.

**الحكم:** P0 أداء. التقسيم + الضغط + الكاش في §4 من `02`.

---

## 3. الأداء: أرقام لا انطباعات

### 3.1 بناء الإنتاج (Vite)

| Chunk | الحجم | gzip | ملاحظة |
|---|---:|---:|---|
| `review-gates` | **10,540.62KB** | 805.61KB | يُحمَّل على `/kids` |
| `index` | 1,335.22KB | 381.16KB | أساسي في كل صفحة |
| `quranCorpus` | 668.14KB | 266.63KB | يُجرّ إلى الأطلس/السيرة |
| `LivingSeerahWorld` | 348.58KB | 112.53KB | lazy جيد |
| `KidsPage` | 164.13KB | 47.54KB | مقبول |
| CSS | 321.10KB | — | يحتاج فحص unused |

### 3.2 المتصفح (Chromium desktop، cache-disabled)

| المسار | LCP | DOM | نقل | فك تشفير |
|---|---:|---:|---:|---:|
| `/` | 4,156ms | 871 | 511KB | 6,275KB |
| `/kids` | **4,264ms** | 3,546 | 517KB | **17,057KB** |
| `/atlas` | 2,404ms | 1,178 | 511KB | 5,079KB |
| `/seerah/world?scene=madinah-walk` | 3,124ms | 542 | 504KB | 2,629KB |

> Desktop، جهاز تطوير، شبكة غير مُقيّدة. على 4G mobile توقّع أسوأ 1.5–3×.
> العتبة المقترحة: LCP ≤ 2.5s على mobile، وINP ≤ 200ms، وCLS ≤ 0.1.

### 3.3 الكاش والضغط

| المورد | `Content-Encoding` | `Cache-Control` | الحكم |
|---|---|---|---|
| `/data/library-catalog.v1.json` | **لا** | `max-age=0, must-revalidate` | سيئ |
| `/assets/*.js|css` | غير مؤكد (HEAD) | `max-age=0` | سيئ للأصول المهشّرة |
| `/visual-golden/art/*.webp` | لا | `max-age=0` | يحتاج نسخًا مهشّرة أو versioning |
| API | لا (JSON صغير) | `no-store` | مقبول للبيانات الحساسة، لكن ليس للقراءات العامة |

---

## 4. البيانات: مصفوفة الحقيقة

| المجال | الرقم | المصدر | الحكم |
|---|---:|---|---|
| سور القرآن | 114 | `/api/content/surahs` | يعمل |
| صفحات/آيات | غير مقيسة في هذه الجلسة | DB/seed | يحتاج تحققًا مستقلًا |
| حديث في DB | **4 عينات** | `validate:sources` + `/records` | عينة تطويرية |
| حديث في العميل | **34,153** | `client/public/data/hadith/index.json` → `totals.hadiths` (6 مجموعات) | فهرس ثابت، لا API |
| كتب المكتبة | **9,129** | `library-catalog.v1.json` | يعمل |
| كتب رقمية | **9,106** | OpenITI | يعمل |
| كتب غير متحققة | **23** | `UNVERIFIED_SEED...` | تحتاج source URL |
| غير مصنّفة | **4,898** | `UNCLASSIFIED_OPENITI` | 53.7% من الكتالوج |
| عربي/فارسي | 8,755 / 351 | الكتالوج | يعمل |
| أغلفة كتب | **0 حقل غلاف** | بنية الكتالوج | الغلاف زخرفي مولّد |
| سيرة (سجلات) | **206** | `review:seerah` | 0/206 موقّع |
| سيرة (تقني مفتوح) | 459 | `review:seerah` | 47 سجلًا بعناصر مفتوحة |
| مصادر محكومة | 21 | `validate:sources` | يعمل |
| حقوق | 13 | `validate:sources` | يعمل |
| أعمال في السجل | 59 | `validate:sources` | يعمل |
| نسخ رقمية | 150 | `validate:sources` | يعمل |
| سياسات مزوّدين | 20 | `validate:sources` | يعمل |
| تكييفات أطفال | **45** | `validate:sources` | يعمل |
| كتب صوتية مرخّصة | **0** | `validate:sources` | لا تدّعِ مكتبة صوتية |
| أصول وسائط «cleared» | **0** | `validate:sources` | لا تشغيل داخلي بلا حقوق |

### 4.1 أغلفة الكتب — فجوة صريحة

الكتالوج لا يحتوي `coverUrl` أو `thumbnail`. `LibraryWorkDetail` يرسم غلافًا
زخرفيًا (`WorkCover` + `CoverOrnament` + `workCoverIdentity`) بالعنوان والمؤلف.
هذا **ليس غلاف الكتاب**. المطلوب:

1. إثراء الكتالوج بغلاف حقيقي من مصدر مرخّص (Internet Archive/Gallica/OpenITI
   حيث يتوفر) مع `coverSource`/`rights`.
2. عند غياب الغلاف: غلاف مولّد + وسم صريح «لا يوجد غلاف مرقمن».
3. `preview` داخل صفحة العمل: صورة الغلاف + embed للقارئ (IIIF/OpenITI/نص) أو
   رسالة «النسخة الرقمية غير متاحة» — لا زر ميت.
4. لا تُخترع أغلفة أو نصوص؛ لا تدّعِ ملكية.

### 4.2 التصنيف

4,898 عملًا `UNCLASSIFIED_OPENITI` = أكبر فئة. هذا لا يمنع القراءة، لكنه يضعف
الاكتشاف والفلاتر. المطلوب: تصنيف تدريجي بقواعد OpenITI أو وسم «غير مصنف» صريح
في الواجهة، وعدم إخفائه.

### 4.3 السيرة

- `review:seerah`: 206 سجلًا، **0/206 توقيع بشري**، 459 عنصرًا تقنيًا مفتوحًا.
- الواجهة يجب أن تقول «مسودة علمية تحت المراجعة» حيث لا توجد إحالات موقعة.
- لا يجوز استخدام كلمة «موثّق/مُحقّق/verified» لمحتوى بلا توقيع.

---

## 5. ما يمكن ادّعاؤه وما لا يمكن

### يمكن

- «المنصة تخدم 114 سورة، و9,129 عملًا مكتبيًا، و45 تكييفًا للأطفال، و21 مصدرًا محكومًا.»
- «البحث في الحديث يعمل على عينة تطويرية من 4 سجلات، والفهرس الكامل (34,153) يُعرض في العميل.»
- «5 أسطح لها verdict بصري موثق.»
- «1117 اختبارًا تمر، و0 ثغرات معروفة في تبعيات الإنتاج.»

### لا يمكن

- «34,153 حديثًا قابلة للبحث في الخادم» — غير صحيح.
- «كل الكتب لها أغلفة» — غير صحيح.
- «السيرة موثقة علميًا» — 0/206.
- «كل المراجع البصرية منفذة» — 10 reference-only.
- «الإنتاج مطابق لـHEAD» — لم يُثبت SHA النشر.
- «الحسابات تعمل» — Google معطّل، SMS none، وتخزين الهويات غير دائم.
- «المنصة جاهزة للإطلاق» — P0 مفتوحة.

---

## 6. مسبار صحة مقترح (Deep Health)

```http
GET /api/health?deep=1
200 {
  "ok": true,
  "service": "ya-rasool-allah",
  "build": { "sha": "<git sha>", "builtAt": "<iso>" },
  "db": { "reachable": true, "latencyMs": 42, "tables": 19, "migrations": 6 },
  "content": { "surahs": 114, "hadithInDb": 4, "libraryWorks": 9129 },
  "auth": { "jwt": true, "google": false, "sms": false, "passkey": true },
  "persistence": "postgres"
}
```

- لا يعيد أي سر أو DSN.
- يفصل `ok` عن `degraded` (مثل sms=false).
- يُستخدم في uptime monitor + اختبار نشر.

---

## 7. خطة إصلاح البيانات (بالترتيب)

1. **مصدر حقيقة الحديث**: قرار مكتوب + تنفيذ (DB FTS أو فهرس ثابت + API).
2. **إثراء الأغلفة** للكتب ذات حقوق واضحة، ووسم الباقي.
3. **تصنيف 4,898** أو إظهار «غير مصنف» صريحًا.
4. **توقيع السيرة**: خفض الادّعاء الآن، ثم توقيع بشري تدريجي.
5. **حذف الادّعاءات** من الواجهات التي لا تطابق البيانات (audio books، verified، إلخ).
6. **اختبارات حوكمة** تمنع ظهور «verified» بلا توقيع أو «cover» بلا مصدر.
