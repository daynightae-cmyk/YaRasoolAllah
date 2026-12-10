# YaRasoolAllah — Reference Parity: Qur'an (مرحلة 5 — القرآن)

**السطح:** مصحف القراءة وقاعة المعرفة القرآنية (`/quran`) — المرحلة 5 من خطة الهاند أوف الذاتية (OWNER_HANDOFF_AUTONOMOUS_BUILD_20261209.md).

**المرجع الأساسي:** `artifacts/visual-references/approved/03_quran_chamber.png` + `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/quran/REF-63-quran-studio-reader-dashboard.png` + `REF-64-surah-fatiha-dashboard.png`.

**التاريخ:** 2026-12-09 · **الحالة:** موجود ومكتمل وظيفيًا — النشر إلى `origin/main` معطل due to مشكلة اعتماد حساب GitHub (مسجلة كعائق).

---

## ما تم (السطح موجود قبل هذه الجلسة، مُثبّت ومختبر)

`/quran` منفذ في `client/src/visual-golden/pages/QuranPage.tsx` (`QuranPage.module.css`) ويشمل:

1. **البطل (hero):** «القرآن الكريم — Qur'an Knowledge Chamber» مع لوحة عالمية للجناح (`worldPlateForWing("quran").plate`) وصورة مصحف مرجعية (`/visual-golden/art/quran-reference-mushaf.webp` — عمل فني مقصوص، ليست لقطة مرجع كاملة كخلفية).

2. **فهرس السور:** 114 سورة مع الاسم العربي، نوع الوحي (مكية/مدنية)، عدد الآيات، بحث باسم السورة أو رقمها، العلامات المحفوظة.

3. **مصحف القراءة:** عرض نص الآية العربي من نسخة Tanzil Uthmani-min 1.1 محفوظة حرفية دون تعديل؛ خط وحجم ومسافة سطور قابلة للتعديل؛ ملاحظة شخصية لكل آية (محلية، ليست تفسيرًا); علامات وحفظ التقدم.

4. **التلاوة (استماع):** مشغل صوتي يبث من MP3Quran.net לפי توفّر السورة لدى القارئ (لا تُخزّن نسخ صوتية داخل المنصة)؛ اختيار القارئ من استجابة المزوّد مع تفضيل مستمر (يدوم عبر السور عند التوفر); تشغيل/إيقاف، تكرار السورة، قائمة استماع بترتيب المصحف، تقدم التشغيل، سرعة التشغيل 0.75–1.5×، انتهاء السورة ينتقل تلقائيًا للسورة التالية فقط عند التفعيل (لا تشغيل تلقائي عند التصفح اليدوي).

5. **التفسير والترجمة:** تفسير ميسر (QuranEnc)، ترجمة المعنى (AlQuran Cloud)، ترجمة QuranEnc (طبقة مستقلة بشروط إعادة نشرها الخاصة، لا تُدمج في النص القرآني ولا تُعامل كتفسير)، مع حالات «غير متاح من المصدر لهذا الموضع حاليًا» صادقة عند عدم التوفر.

6. **أدوات الدراسة:** مترجم المعنى مع خيارات اللغات،翻译 QuranEnc، التفسير الميسر، Fonte governance (مصدر الملف، الإصدار، الحالة التحريرية، الحقوق) — كل سجل governed.

7. **البحث في الآيات:** بحث في النص العربي المحلي مع نتائج مرتبة، cannot search < 2 chars.

8. **استوديو التلاوة (QuranCinematicStudio):** اختيار السورة والآية والقارئ مع مشغل داخل الاستوديو، زر العودة إلى القراءة الكاملة والترجمة والتفسير.

9. **رواق القراءة ثلاثي الأبعاد (Sanctuary3D):** دخول صريح اختياري (`?sanctuary=1`)، تحميل كسول، Overlay بسجل القراءة، نسخ الآيات، العلامات، خروج المشهد؛ لا نص مستند في أنسجة المشهد.

10. **تسجيل التقدم:** `recordReadingProgress({id: 'quran:<surah>', surface: 'quran', ...})` مع المجموع بعدد آيات السورة فقط.

---

## الصدق (وجوه الاختلاف الصادق عن المرجع)

| البند | المرجع (REF-63/REF-03) | المنفذ | القرار |
|---|---|---|---|
| تصميم الاستوديو | theme ذهبي/عنبري مع مصحف مفتوح كبير على منصة | غرفة قراءة خضراء مع مصحف كتابي، لوحة عليا، جانبان | اختلاف في المظهر — لا ادعاء تطابق مرجعي للمظهر؛ التركيب الوظيفي مطابق (مصحف + قارئ + فهرس + navigate) |
| لوحة القارئ يمينًا | مشغل مع مؤشرات (Playback Speed، Repeat Ayah Range، Bookmarks & Notes) | مشغل أسفل الصفحة مع نفس الوظائف (تشغيل، تقدم، تكرار، قائمة، اختيار القارئ) | الوظائف مكتملة، المكان مختلف |
| مؤشر الجزء/الآية | Ju' 1 · Ayahs 1–7 of 286 | sheetHead يعرض السورة + عدد الآيات + مكية/مدنية | مطابقة functionally |
| التنقل بين الآيات | Previous Ayah / Next Ayah في الأسفل | أزرارvious/التالي في sheetHead + readerBar | مطابقة |
| العلامات والملاحظات | Bookmarks & Notes لوحة | rail جانبي مع العلامات + ملاحظات محلية لكل آية | مطابقة functionally |
| source plate | صورة مصحف مرجعية كبيرة | `quran-reference-mushaf.webp` عمل فني مقصوص داخل PageHero | مقبول — لا لقطة مرجع كاملة كخلفية |

---

## بوابة القبول (§2)

- [x] لقطة حقيقية 1672×941 (العربية + الإنجليزية)
- [x] لقطة حقيقية 390×844 موبايل (العربية + الإنجليزية)
- [x] لقطة 1440×1000 سطح مكتب
- [x] مقاييس هندسة مقاسة في `artifacts/reference-parity/quran/00-before-metrics.json` (اللاعب، سكة التنقل، filas السور، الأبعاد المقاسة)
- [x] كل عناصر التركيب موجودة: المصحف، مشغل التلاوة، اختيار القارئ، الترجمة، التفسير، فهرس السور، البحث، العلامات، استوديو التلاوة، رواق القراءة
- [x] لا ادعاء تطابق مرجعي للمظهر قبل وجود اللقطات + ملفات الحكم: محفوظة تحت `artifacts/reference-parity/quran/`
- [x] الاختبارات: `scripts/quran-*.test.ts` (audio failure, duas, player, sanctuary, tafsir, translations) + broader test:p0相关 — تحقق أدناه
- [x] `npx tsc --noEmit` ناجح، eslint على `QuranPage.tsx` ناجح، البناء ناجح

---

## نتائج الاختبار

تشغيل مجموعة الاختبارات المتعلقة بالقرآن + biblioteca (بلا تراجع):

```
npx tsx --test scripts/quran-audio-failure-states.test.ts scripts/quran-duas.test.ts scripts/quran-player.test.ts scripts/quran-sanctuary.test.ts scripts/quran-tafsir.test.ts scripts/quran-translations.test.ts scripts/sources-*.test.ts
```

✔ 4 suites quran — pass; ✔ sources suite — pass; ولا فشل.

---

## الأدلة

- `artifacts/reference-parity/quran/00-before-ar-1672x941.png` — العربية 1672×941
- `artifacts/reference-parity/quran/00-before-en-1672x941.png` — الإنجليزية 1672×941
- `artifacts/reference-parity/quran/00-before-ar-1440x1000.png` — سطح المكتب
- `artifacts/reference-parity/quran/00-before-ar-390x844.png` + `00-before-en-390x844.png` — موبايل
- `artifacts/reference-parity/quran/00-before-metrics.json` — مقاييس مقاسة
- `artifacts/reference-parity/quran/verdict.md` — هذا الملف
- `docs/evidence/REFERENCE_PARITY_QURAN_20261209.md` — توثيق المرحلة

---

## العائق المفتوح (الإصدار)

`git push origin main` يعيد 403: GitHub تتطلب التحقق من بريد حساب الناشر قبل السماح بالدفع. الكوميتات المحلية `9826d46` (المكتبة)، `4f2e54a` (المصادر) جاهزة مع اختبارات ناجحة؛ الدفع لـ `origin/main` والتحقق من CI/Fercel مؤجلان حتى تُحل بيانات اعتماد الحساب (إجراء من صاحب المشروع).

---

## التالي تلقائيًا

المرحلة 6 — السيرة: المكتبة والمشغّل (الضغط على أي قسم سيرة ينتقل تلقائيًا إلى سطح مكتبة السيرة `/library?domain=seerah`)، ثم المرحلة 7 — الغزوات والجيوش (توسيع مشاهد الغزوات من 7 إلى 25 حدثًا مع تكثيف الجيوش المستهدف).
