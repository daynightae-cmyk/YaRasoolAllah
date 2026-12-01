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

بعد توجيه المالك في 1 ديسمبر 2026 بعرض الفيديوهات وتشغيلها باسم قنواتها، أصبحت الحالة:

- `KIDS_VIDEO_CATALOG` = خمسة فيديوهات يوتيوب خارجية، كل واحد منها مرتبط بمعرّفه الأصلي وصفحة قناته.
- `APPROVED_YOUTUBE_KIDS_VIDEOS` = قائمة فارغة؛ لم تُرقَّ أي مادة إلى أصل منصة.
- `mediaAssetRegistry` = `[]`؛ لا ملفات فيديو مستضافة أو مرخّصة داخل المنصة.
- سجل التدقيق الداخلي لكل فيديو مكتشف يبقى `reviewStatus: "pending"` و`publicationStatus: "not_published"`، لكنه **لا يُعرض كبوابة تشغيل** في واجهة الأطفال.
- التشغيل هو تضمين خارجي من يوتيوب (`source_attributed_external_embed`) مع اسم القناة ورابطها ورابط الفيديو الأصلي، وليس ترقية إلى كتالوج وسائط المنصة.

لذلك أُزيلت شارة «مراجعة تحريرية وعلمية معلّقة» من بطاقات الأفلام، وأُزيلت طابور المراجعة من `/kids` ونُقل إلى صفحة المراجعة `/media-review`. جناح `kids` في `workspace.ts` يبقى `review` كحالة حوكمة داخلية، لا كحالة عرض.

---

## 5. الملفات المعدّلة

| الملف | التغيير |
| --- | --- |
| `shared/knowledge-registry.ts` | إزالة `channelCare`/`channelNote`، إضافة `productionLabel`/`productionNote` لكل أفلام السيرة، إضافة `ChildrenAttributionRejection` + `childrenAttributionRejections`. |
| `client/src/visual-golden/pages/KidsPage.tsx` | شارة «إنتاج المنصة»، إصلاح «سيزيرة» → «سيرة»، إزالة بوابة المراجعة من العرض، وربط الشارة بـ `productionLabel`. |
| `client/src/visual-golden/data/kids-youtube-discovered.generated.ts` | أسماء القنوات والعناوين الأصلية بعد التحقق من YouTube oEmbed، وإضافة `publisherUrl` و`playbackPolicy`. |
| `client/src/visual-golden/services/kids-media/catalog.ts` | دمج الفيديوهات الخارجية الموثّقة في `KIDS_VIDEO_CATALOG` مع الإبقاء على كتالوج المنصة المعتمد منفصلًا. |
| `client/src/visual-golden/components/kids-tv/KidsTVRoom.tsx` + `KidsVideoRow.tsx` | تشغيل الفيديوهات، عرض «من قناة …» على كل بطاقة وفي شريط التشغيل، وإزالة شاشة «قيد المراجعة». |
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
| `scripts/kids-theatre-truth.test.ts` | ✅ خمسة فيديوهات خارجية قابلة للتشغيل، والنقل غير مقفل، ولا تظهر بوابة مراجعة. |
| بحث نصي عن `channelCare` / «قناة نور الأطفال» في الكود الحيّ | ✅ لا نتائج خارج سجل الرفض |
| لقطة `/kids` 1440 dark RTL | `artifacts/visual-evidence/20261201/kids-film-hall-1440-dark-rtl.png` |
| لقطة `/kids` 390 dark RTL | `artifacts/visual-evidence/20261201/kids-film-hall-390-dark-rtl.png` |
| لقطة `/kids` 1440 light EN | `artifacts/visual-evidence/20261201/kids-film-hall-1440-light-en.png` |
| لقطة `/seerah/terrain?event=khandaq` بعد إزالة المجسمات البشرية | `artifacts/visual-evidence/20261201/seerah-terrain-khandaq-no-figures-1440-dark-rtl.png` |

---

## 7. ما لم يتم

- لم تُجرَ مراجعة علمية بشرية لهذه الفيديوهات الخارجية؛ هي مواد ناشرة تُعرض من مصدرها الأصلي، وليست اعتمادًا من المنصة.
- لم يُرقَّ أي فيديو إلى `mediaAssetRegistry` أو إلى كتالوج المنصة المعتمد؛ الترقية تبقى خطوة منفصلة.
- لم يُثبت إذن مكتوب من القنوات؛ العرض قائم على التضمين العام من يوتيوب مع نسبة المصدر، لا على ترخيص أو رعاية.
- لم تُثبت تغطية قارئ الشاشة على أجهزة حقيقية متعددة في هذه الجولة.

---

## 8. ملحق: إزالة المجسمات البشرية من مسرح التضاريس

أضاف `4088847f` أيضًا مجسمات بشرية «بلا وجوه» إلى `TerrainTheatre3D`، مع أن اتجاه الفن المعتمد في المنصة غير تصويري ولا يعرض الأشخاص. أُزيلت كل نداءات `makeFigure` وهندستها وموادها، وبقيت الدواب والمرافق والمشاهد الطبيعية فقط. أُزيلت كذلك شريحة السياسة التي كانت تصف «أشخاصًا بلا وجوه» لتطابق الحالة الفعلية.

- **قبل:** لقطة محلية محفوظة خارج المستودع (لأنها تعرض مجسمات بشرية أُزيلت).
- **بعد:** `artifacts/visual-evidence/20261201/seerah-terrain-khandaq-no-figures-1440-dark-rtl.png`

---

## 9. ملحق: تشغيل الفيديوهات باسم القنوات (توجيه المالك — 1 ديسمبر 2026)

طلب المالك صراحةً نشر الفيديوهات وتشغيلها، وعرض اسم القناة فقط، وعدم إظهار أي شيء «قيد المراجعة». نُفّذ ذلك دون اختراع أي اسم: استُعيدت أسماء القنوات والعناوين الأصلية من نقطة `YouTube oEmbed` العامة في 2026-12-01.

| المعرّف | القناة | رابط القناة | الفيديو |
| --- | --- | --- | --- |
| `one4kids-be-like-muhammad-01` | One4kids | `https://www.youtube.com/@One4kids-Zaky` | `5XsRO-l64c0` |
| `one4kids-be-like-muhammad-02` | One4kids | `https://www.youtube.com/@One4kids-Zaky` | `PKbmh7mnYA4` |
| `one4kids-be-like-muhammad-03` | One4kids | `https://www.youtube.com/@One4kids-Zaky` | `eF7JcyiYncI` |
| `academy-seerah-birth` | القناة الرسمية _ أكاديمية التأصيل الشرعي | `https://www.youtube.com/@tasilsharay` | `g0MbAeDpbIY` |
| `zillnoorain-seerah-1` | Zill Noorain Kids | `https://www.youtube.com/@ZillNoorainKids` | `nkDXOiMvOlE` |

**ما تغيّر في العرض:**

- بطاقات المسرح تعرض «من قناة …» واسم السلسلة، وفي شريط التشغيل رابط «صفحة القناة» ورابط «معلومات المصدر».
- أُزيلت شاشة «الحلقات المختارة قيد المراجعة» وطابور المراجعة من `/kids`.
- بطاقات أفلام السيرة الثلاثين لم تعد تعرض «مراجعة تحريرية وعلمية معلّقة»؛ بقيت شارة «إنتاج المنصة» فقط.
- أُضيف `showReviewGates={false}` لمكتبة وسائط الأطفال، فتعرض اسم القناة والمصدر بدل بوابات المراجعة.
- طابور المراجعة نفسه لم يُحذف؛ نُقل إلى `/media-review` حفاظًا على سجل الحوكمة.

**ما لم يتغيّر:**

- سجل `childrenAttributionRejections` الثلاثة المرفوضة باقٍ كما هو.
- `reviewStatus` الداخلي لكل فيديو خارجي ما زال `pending`، و`publicationStatus` ما زال `not_published`؛ لأن التشغيل تضمين خارجي وليس ترقية إلى أصل منصة.
- لا ادّعاء بمراجعة علمية أو ترخيص أو رعاية من أي قناة.
