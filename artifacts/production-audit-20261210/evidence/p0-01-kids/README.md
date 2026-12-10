# P0-01 — إنهاء chunk الـ12MB على `/kids` (دليل تنفيذ)

**التاريخ:** 2026-12-10 · **الفرع:** `main` · **الأساس:** `a0cb18e4`

---

## 1. المشكلة المقيسة (قبل)

البناء الإنتاجي السابق (`HEAD a0cb18e4`) كان يُحمّل عند الدخول إلى `/kids`:

| المورد | البايت المنقول |
|---|---:|
| `media-discovery.generated-CXFLVRUp.js` | 12,320,009 |
| `index-DFZTtwPJ.js` | 1,381,314 |
| `KidsPage-Kz-prsKp.js` | 168,830 |
| `kids-9LcN50fs.js` | 168,037 |
| `vendor-react` + `vendor-query` + `StoryTheatre` + `quranService` | ~265,000 |
| **إجمالي JS عند أول تحميل** | **14,310,901 (14.31MB)** |

السبب: `KidsPage` → `MediaLibrarySection` (static import) → `media-discovery.generated.ts`
(13,143,281B مصدر) عبر `services/kids-media/catalog.ts`.

> ملاحظة: هذا القياس أُخذ على خادم static محلي يخدم `dist/public` **بلا ضغط**، أي
> مطابق لسلوك Vercel للملفات الثابتة — الرقم ليس مضخّمًا بضغط مفقود.

---

## 2. ما نُفّذ

### 2.1 فصل كتالوج المسرح عن سجل المراجعة (جذر المشكلة)

- `scripts/build-kids-video-catalog.ts` (جديد) يشتق قائمة التشغيل النهائية **مرة واحدة**
  من السجل المحكوم ويكتب:
  - `services/kids-media/catalog-data.generated.ts` = **667,856B**
    (869 فيديو + 5 قنوات، كلها embeddable)
  - `services/kids-media/catalog-count.generated.ts` = عدد مشتق (112B)
- `services/kids-media/catalog.ts` أصبح وحدة runtime خفيفة: يعيد تصدير البيانات
  المولّدة + التسميات + `buildKidsVideoRows`، **ولا يستورد** السجل 13MB.
- `services/kids-media/catalog-derive.ts` يحتفظ بالاشتقاق الأصلي كمرجع للـscript/الاختبار
  فقط (غير مستورد من أي كود عميل).
- `scripts/kids-video-catalog.test.ts` (جديد) يثبت:
  - البيانات المولّدة = الاشتقاق المحكوم (byte-for-byte، ويفشل عند الجمود)،
  - `KIDS_VIDEO_COUNT == KIDS_VIDEO_CATALOG.length`،
  - `catalog.ts` لا يذكر `media-discovery.generated` إطلاقًا.

### 2.2 تحميل كسول صريح — لا نقل للميزة إلى مسار آخر

- `MediaLibrarySection` بقي في `/kids` لكنه خلف `lazy()` + `Suspense`،
  ويُركَّب فقط بعد ضغط زر **«افتح المكتبة»** (`data-visual="kids-media-open"`).
- بوابة زجاجية صادقة (`kids-media-gate`) تشرح أن المكتبة تُفتح عند الطلب
  للحفاظ على خفة الصفحة (لا حجب للميزة، ولا ادعاء أداء).
- CSS جديد: `.mediaGate` / `.mediaGateIcon` / `.mediaGateBody` / `.mediaGateButton` /
  `.mediaGateLoading` مع `min-height:44px`، تصميم 390px، واحترام
  `prefers-reduced-motion`.

### 2.3 مسرح النور أيضًا لا يُحمَّل قبل فتح عالم القصص

- `KidsTVRoom` أصبح `lazy()` ويُركَّب فقط حين `world === "stories"`،
  مع إبقاء `<div id="kids-tv-room">` في DOM ليبقى `openTvRoom()` يعمل.

---

## 3. القياس بعد التنفيذ

نفس المنهج: بناء إنتاجي، خادم static بلا ضغط، Chromium (Playwright)، شاشة 390×844،
DPR 2، سياق جديد وذاكرة كاش باردة.

### 3.1 الدخول إلى `/kids`

| المورد | البايت المنقول |
|---|---:|
| `index-D2IDYLly.js` | 1,381,249 |
| `kids-CMDIWvPb.js` | 168,037 |
| `vendor-react-C6cnh3pn.js` | 134,266 |
| `KidsPage-C-ioAnFs.js` | 83,737 |
| `StoryTheatre-49zb0gXs.js` | 45,226 |
| `vendor-query-Da6fSt7V.js` | 44,661 |
| **إجمالي JS عند أول تحميل** | **1,900,340 (1.90MB)** |

- **انخفاض 86.7%** في JS المنقول عند الدخول (14.31MB → 1.90MB).
- `heavyRequests` عند الدخول = `[]`: لا `media-discovery` ولا `review-gates`
  ولا `KidsTVRoom` ولا أي من مورداته.
- gzip للـJS الأولي = **507.0KB** · brotli = **418.3KB**
  (أغلبها `index` وحده: 371.3KB gzip / 301.7KB br).
  **معيار الـ350KB gzip في الأوديت لم يتحقق بعد** — يحتاج تفكيك entry chunk نفسه
  (بند منفصل P0-01b، وليس له علاقة بchunk الـ12MB).

### 3.2 فتح عالم القصص (مسرح النور)

- يُطلب `KidsTVRoom-Jt2tIxAc.js` + `KidsTVRoom-BPmjJEx8.css` عند الفتح فقط.
- decoded JS يزيد ~662KB (يطابق `catalog-data.generated.ts` = 667,856B).

### 3.3 فتح المكتبة

- تُطلب `review-gates-CBJ5B0Af.js` (12,322,137B — تحمل سجل المراجعة) **بعد** الضغط
  على «افتح المكتبة» فقط، ثم يُركَّب `[data-visual="media-library"]`.
- الدخول إلى `/kids` لم يعد يدفع ثمن السجل إطلاقًا.

### 3.4 اللقطات

`evidence/p0-01-kids/`

- `kids-hub-before-media.png` / `kids-media-open.png` — من البناء **قبل** التغيير (مرجعان).
- `kids-hub-after-media-gate.png` — الصفحة الرئيسية بعد التغيير.
- `kids-stories-tv.png` — عالم القصص بعد فتحه.
- `kids-media-shelf.png` / `kids-media-shelf-open.png` — المكتبة بعد فتحها.
- `kids-media-gate.png` — البوابة قبل الفتح.

---

## 4. البوابات

| البوابة | النتيجة |
|---|---|
| `npm run check` (tsc) | ✅ pass |
| `npm run build` | ✅ pass (3m18s) — chunk منفصل 10.5MB توقف عن القدوم مع `/kids` |
| `npm run lint` | ✅ 0 errors (تحذير واحد قديم في `capture-library-parity.mjs`) |
| `npm run test:p0` | ✅ **1120/1120 pass** · 0 fail · 139 suites |

---

## 5. الحالة

- [x] لا `review-gates`/`media-discovery` في موارد `/kids` الأولى.
- [x] الكتالوج 869 حلقة لم ينقص (مولّد + اختبار تطابق).
- [x] المكتبة تعمل عند الطلب (Playwright).
- [x] `/kids` 1.90MB بدل 14.31MB.
- [ ] معيار ≤350KB gzip للـJS الأولي — **متبقٍ** (entry chunk 371KB gzip).
- [x] لا feature flag مطلوب: الميزة كاملة خلف زر واحد.

**الخلاصة:** سبب P0-01 (chunk الـ12MB على `/kids`) أُغلق نهائيًا. ميزانية الـ350KB
تتطلب عملًا مستقلًا على `index` chunk، ومسجّلة كبند تالٍ بدل ادعاء إنجاز.
