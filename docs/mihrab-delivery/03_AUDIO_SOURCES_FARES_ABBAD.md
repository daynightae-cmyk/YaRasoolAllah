# مصادر الصوت — فارس عباد والمكتبة الصوتية
## روابط مباشرة وصفحات Embed وتعليمات الدمج

**الاختيار الأساسي:** الشيخ فارس عباد. يكون الافتراضي في مكتبة القرآن، والرقية، وأذكار الصباح والمساء حيث يتوفر التسجيل. أتح للمستخدم اختيار القراء الآخرين الذين يؤكدهم مصدر البيانات الفعلي.

## 1. المصحف المرتل كاملًا
- ملف القارئ/صفحة التعريف: https://www.tvquran.com/ar/scholar/64/profile/فارس-عباد
- مجموعة المصحف المرتل ذات السور الـ114 / Embed: https://www.tvquran.com/ar/recitation/29/collection_embeddable

## 2. الرقية الشرعية
- صفحة التسجيل: https://www.tvquran.com/ar/selection/946/الرقية-الشرعية
- Embed: https://www.tvquran.com/ar/selection/946/embeddable
- MP3 مباشر: https://download.tvquran.com/download/selections/64/590e62138dcdf.mp3

## 3. أذكار الصباح والمساء
- أذكار الصباح — Embed: https://www.tvquran.com/ar/selection/5/embeddable
- أذكار الصباح — MP3: https://download.tvquran.com/download/TvQuran.com__Athkar/TvQuran.com_athkar_05.mp3
- أذكار المساء — Embed: https://www.tvquran.com/ar/selection/6/embeddable
- أذكار المساء — MP3: https://download.tvquran.com/download/TvQuran.com__Athkar/TvQuran.com_athkar_06.mp3

## 4. أذكار النوم
لم يتم التحقق من تسجيل مستقل لأذكار النوم بصوت فارس عباد. لا تنسب إليه تسجيلًا لم يُثبت. يستطيع الفرع عرض أذكار النوم النصية من مرجع موثوق، وإضافة تلاوة قرآنية لفارس عباد كخيار مسائي. إذا توفر تسجيل من قارئ آخر، اذكر اسم القارئ صراحة ولا تخلط هويته بفارس عباد.

## 5. مصدر كتالوج قراء إضافيين
المشروع يحتوي بالفعل:
- Server adapter: `server/mp3quran-catalog.ts`
- Endpoint: `GET /api/content/audio/reciters?sura=N`
- Provider: MP3Quran API v3؛ يقوم بالتحقق من بنية الاستجابة والروابط HTTPS المسموح بها ويستخدم Cache وRate Limit.

استعمل هذا المسار، واختبر الاستجابة الفعلية. لا تكتب قائمة قراء ثابتة ولا تفترض أن فارس موجود لكل رواية/سورة؛ اعرض ما يورده المصدر فعلًا. إن لم يرد فارس في الاستجابة، اعرض Collection Embed من TVQuran بدلًا من تزوير stream URL.

## 6. القواعد التنفيذية للمشغل
- Embed من الرابط المحدد أعلاه، لا تخترع مسارًا بديلًا.
- لا Autoplay.
- عنوان واضح واسم قارئ ومصدر.
- زر الاستماع يعمل، وزر التنزيل يظهر عندما يوجد رابط تنزيل فعلي فقط.
- حالات Loading/Error/Offline واضحة.
- اختبر فتح Embed داخل التطبيق؛ إذا منع المصدر iframe، افتح صفحة المصدر أو استخدم Stream API حقيقيًا بدل iframe مكسور.
- لا تعِد استضافة MP3 خارجي في المشروع دون ضرورة وإذن المصدر.
- لا تعرض أرقامًا أو تقييمات أو مشاهدات أو عدد تنزيلات من البيانات القديمة الوهمية في `client/src/data/quranAudio.ts`.
- استخدم قائمة السور/الآيات من بيانات المشروع الصحيحة، لا البيانات العشوائية داخل `SurahList.tsx`.
- لا تنشئ مشغلين متنافسين؛ وسّع المشغل الحالي وأعد استخدامه عبر B01/B03/B05/B09/B10/B16.
- يدعم المشغل السرعة والتكرار وA–B ومؤقت النوم وMedia Session عند توفر البيانات والقدرة التقنية.

## 7. قالب تضمين مرجعي
```html
<iframe
  src="https://www.tvquran.com/ar/recitation/29/collection_embeddable"
  title="المصحف المرتل بصوت الشيخ فارس عباد"
  loading="lazy"
  referrerpolicy="strict-origin-when-cross-origin"
  allow="autoplay"
  sandbox="allow-scripts allow-same-origin allow-presentation"
  width="100%"
  height="420">
</iframe>
```

تحقق من CSP/X-Frame-Options وsandbox داخل المتصفح. لا تفتح صلاحيات واسعة أو تسمح بمضيف غير معروف. لا تشغل تلقائيًا.

## مصادر مباشرة للرجوع
- TVQuran — فارس عباد: https://www.tvquran.com/ar/scholar/64/profile/فارس-عباد
- TVQuran — الرقية الشرعية: https://www.tvquran.com/ar/selection/946/الرقية-الشرعية
- MP3Quran API: https://mp3quran.net/ar/api
- MP3Quran API Docs: https://docs.mp3quran.net/

**ملاحظة:** هذه روابط صفحات عامة ومشغلات وروابط MP3 ظاهرة من المصدر عند إعداد الحزمة؛ اختبرها مرة أخرى أثناء الدمج لأن الروابط الخارجية قد تتغير أو تُقيّد. لا تعلن عن تشغيل/تنزيل/Embed ناجح قبل اختبار فعلي.
