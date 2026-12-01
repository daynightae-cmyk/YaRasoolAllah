# تدقيق نسب محتوى الأطفال — 1 ديسمبر 2026

**النطاق:** `shared/knowledge-registry.ts` ← `childrenAdaptations` (29 سجل سيرة) + `childrenAttributionRejections`
**الواجهة المتأثرة:** `/kids` — قاعة أفلام السيرة النبوية (`client/src/visual-golden/pages/KidsPage.tsx`)
**السبب:** commit `4088847f` أضاف أسماء قنوات خارجية إلى بطاقات الأطفال دون أي سجل يوثّق اتفاقًا أو رابطًا أو ناشرًا.

---

## 1. الخلل

في `4088847f` أُضيف حقلان لكل سجل من سجلات سيرة الأطفال:

```ts
channelCare: "قناة نور الأطفال" | "قناة بسمة للأطفال" | "قناة سيرة الأطفال"
channelNote: "..." // صياغة رعاية
```

لا يوجد في المستودع — ولا في أي مصدر خارجي متاح — ما يثبت:

- اتفاق رعاية أو ترخيص موقّع مع أي من هذه القنوات.
- رابط قناة عام قابل للتحقق.
- سجل ناشر في `sourceRegistry` أو `digitalVersionRegistry`.
- أي ملف فيديو أو معرّف يوتيوب مرخّص (سجل `mediaAssetRegistry` فارغ، و`KIDS_VIDEO_CATALOG` فارغ).

كما أن الاسم الثالث «قناة سيرة الأطفال» لا يظهر في أي سجل مصادر داخل المشروع، ويبدو اسمًا مُصاغًا داخل الكود لا جهة حقيقية.

**الأثر:** نسبة إنتاج إلى جهات غير موجودة = ادّعاء حقوق غير صحيح، ويخالف قاعدة «لا نسب ولا رعاية مُفبركة» في المشروع.

---

## 2. الإجراء (2026-12-01)

لم يُحذف السجل التاريخي. الاستبدال تم على مستويين:

### 2.1 في الكتالوج الحيّ (ما يُعرض للمستخدم)

| قبل | بعد |
| --- | --- |
| `channelCare` + `channelNote` | `productionLabel: "platform_original"` + `productionNote` |
| شارة «رعاية قنوات» في `KidsPage.tsx` | شارة «إنتاج المنصة» مقيّدة بـ `productionLabel` |
| نص الشارة: «قناة …» | «إنتاج المنصة الأصلي — لا رعاية ولا نسبة لقناة خارجية.» |

كل أفلام السيرة الثلاثين (29 منها كانت منسوبة خطأً) تحمل الآن:

```ts
productionLabel: "platform_original",
productionNote: "إنتاج المنصة الأصلي — لا رعاية ولا نسبة لقناة خارجية.",
```

### 2.2 سجل التدقيق (ما لا يُعرض أبدًا)

`childrenAttributionRejections` تصدير جديد من `shared/knowledge-registry.ts`، من نوع `ChildrenAttributionRejection`:

```ts
export interface ChildrenAttributionRejection {
  claimedChannel: string;
  rejectedAt: string;
  reason: string;
  affectedAdaptationIds: string[];
}
```

| الادّعاء المرفوض | عدد السجلات | سبب الرفض |
| --- | --- | --- |
| قناة نور الأطفال | 11 | لا اتفاق موقّع ولا رابط قناة ولا سجل ناشر؛ النسبة غير قابلة للتحقق. |
| قناة بسمة للأطفال | 7 | لا اتفاق موقّع ولا رابط قناة ولا سجل ناشر؛ النسبة غير قابلة للتحقق. |
| قناة سيرة الأطفال | 11 | اسم قناة غير موجود في أي سجل مصادر؛ النسبة غير قابلة للتحقق. |

**الإجمالي:** 29 إحالة، موزّعة على 29 معرّف تكييف فريد.

---

## 3. شرط إعادة أي نسبة خارجية

إعادة أي شارة قناة إلى `/kids` تتطلب ثلاثة عناصر مجتمعة:

1. سجل إذن موقّع (`permissionRecord`) داخل المستودع.
2. رابط قناة عام يعمل ويُفحص آليًا.
3. صف في `sourceRegistry` يربط الجهة بالمصدر.

بدون الثلاثة، النسبة تبقى مرفوضة في `childrenAttributionRejections` ولا تُعرض.

---

## 4. حالة النشر الحقيقية لمحتوى الأطفال

هذا التدقيق لا يغيّر حقيقة أن المشروع **لا يملك أي فيديو أطفال جاهز للنشر**:

- `KIDS_VIDEO_CATALOG` = قائمة فارغة.
- `APPROVED_YOUTUBE_KIDS_VIDEOS` = قائمة فارغة.
- `mediaAssetRegistry` = `[]`.
- كل عناصر يوتيوب المكتشفة بحالة `pending`.
- لا مشغّل، لا رابط تشغيل، لا معرّف فيديو.

لذلك شارة الحالة في `/kids` تبقى «مراجعة تحريرية وعلمية معلّقة»، وجناح `kids` في `workspace.ts` أُعيد إلى `review` بدل `operational`.

---

## 5. الملفات المعدّلة

| الملف | التغيير |
| --- | --- |
| `shared/knowledge-registry.ts` | إزالة `channelCare`/`channelNote`، إضافة `productionLabel`/`productionNote` لكل أفلام السيرة، إضافة `ChildrenAttributionRejection` + `childrenAttributionRejections`. |
| `client/src/visual-golden/pages/KidsPage.tsx` | شارة «إنتاج المنصة»، إصلاح «سيزيرة» → «سيرة»، استعادة شارة المراجعة المعلّقة، ربط الشارة بـ `productionLabel`. |
| `client/src/visual-golden/pages/KidsPage.module.css` | `.filmMeta` أصبح `flex-wrap` حتى لا تتصادم الشارات على الموبايل. |
| `client/src/visual-golden/lib/institution/workspace.ts` | `kids` (و`seerah`/`hadith`/`audio`/`media`) عادت إلى `review`. |
| `scripts/kids-attribution.test.ts` | حزمة انحدار تمنع عودة الحقول المفبركة، وتثبّت سجل الرفض، وتتحقق من شارة كل فيلم. |
| `client/src/visual-golden/components/seerah/TerrainTheatre3D.tsx` + `.module.css` | إزالة المجسمات البشرية من مسرح التضاريس؛ بقيت الدواب والمرافق والبيئة. |
| `client/src/visual-golden/lib/public-shell.ts` + `services/content-language.ts` | تسجيل `/seerah/terrain` و`/seerah/world` كمسارات عربية معلنة. |

---

## 6. التحقق

| الفحص | النتيجة |
| --- | --- |
| `npm run check` | ✅ exit 0 |
| `npm run test:p0` | ✅ 840/840 |
| `npx tsx --test scripts/kids-garden.test.ts` | ✅ (ضمن حزمة الأطفال) |
| `scripts/kids-theatre-truth.test.ts` | ✅ لا وسائط أطفال قابلة للنشر، النقل مقفل |
| بحث نصي عن `channelCare` / «قناة نور الأطفال» في الكود الحيّ | ✅ لا نتائج خارج سجل الرفض |
| لقطة `/kids` 1440 dark RTL | `artifacts/visual-evidence/20261201/kids-film-hall-1440-dark-rtl.png` |
| لقطة `/kids` 390 dark RTL | `artifacts/visual-evidence/20261201/kids-film-hall-390-dark-rtl.png` |
| لقطة `/kids` 1440 light EN | `artifacts/visual-evidence/20261201/kids-film-hall-1440-light-en.png` |
| لقطة `/seerah/terrain?event=khandaq` بعد إزالة المجسمات البشرية | `artifacts/visual-evidence/20261201/seerah-terrain-khandaq-no-figures-1440-dark-rtl.png` |

---

## 7. ما لم يتم

- لم يُنشر أي شيء إلى الإنتاج في هذه الجولة (اعتماد النشر غير متاح — موثّق في تقرير التسليم).
- لم يُعتمد أي فيديو أطفال جديد؛ القائمة تبقى فارغة عن قصد حتى تتوفر ملفات مرخّصة + مراجعة علمية.

---

## 8. ملحق: إزالة المجسمات البشرية من مسرح التضاريس

أضاف `4088847f` أيضًا مجسمات بشرية «بلا وجوه» إلى `TerrainTheatre3D`، مع أن اتجاه الفن المعتمد في المنصة غير تصويري ولا يعرض الأشخاص. أُزيلت كل نداءات `makeFigure` وهندستها وموادها، وبقيت الدواب والمرافق والمشاهد الطبيعية فقط. أُزيلت كذلك شريحة السياسة التي كانت تصف «أشخاصًا بلا وجوه» لتطابق الحالة الفعلية.

- **قبل:** لقطة محلية محفوظة خارج المستودع (لأنها تعرض مجسمات بشرية أُزيلت).
- **بعد:** `artifacts/visual-evidence/20261201/seerah-terrain-khandaq-no-figures-1440-dark-rtl.png`
