# YaRasoolAllah — Evidence: Qur'an Reference Parity 2026-12-09

## السطح / الجناح
مصحف القراءة وقاعة المعرفة القرآنية (`/quran`) — المرحلة 5 من خطة الهاند أوف الذاتية.

## المرجع الأساسي
`artifacts/visual-references/approved/03_quran_chamber.png` + `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/quran/REF-63-quran-studio-reader-dashboard.png` + `REF-64-surah-fatiha-dashboard.png`.

## الملفات المنفذة
- `client/src/visual-golden/pages/QuranPage.tsx` + `QuranPage.module.css` — صفحة القرآن الكاملة: البطل مع لوحة عالمية مقصوصة، فهرس السور (114 سورة مع نوع الوحي وعدد الآيات)، مصحف القراءة بنص Tanzil Uthmani-min 1.1 محرف حرفية، مشغل التلاوة من MP3Quran.net مع اختيار القارئ والتكرار والقائمة والتقدم، traducción والتفسير (QuranEnc / AlQuran Cloud)، أدوات الدراسة، البحث في الآيات، العلامات والملاحظات المحلية، استوديو التلاوة، رواق القراءة ثلاثي الأبعاد، تسجيل تقدم القراءة.
- `scripts/capture-quran-parity.mjs` — سكريبت لقطات المقارنة (1672×941، 1440×1000، 390×844، AR/EN) + مقاييس مقاسة.

## الأدلة البصرية
- `artifacts/reference-parity/quran/00-before-ar-1672x941.png` / `...-en-1672x941.png`
- `artifacts/reference-parity/quran/00-before-ar-1440x1000.png`
- `artifacts/reference-parity/quran/00-before-ar-390x844.png` / `...-en-390x844.png`
- `artifacts/reference-parity/quran/00-before-metrics.json` — مقاييس مقاسة (اللاعب 438×858 922×117، سكة التنقل 1371×249 285×583، أبعاد التمرير، إلخ)
- `artifacts/reference-parity/quran/verdict.md` — حكم المطابقة والاختلافات الصادقة (الاختلاف الرئيسي: المظهر المرئي — theme خضراء vs ذهبي/عنברי المرجع؛ لا ادعاء تطابق مرجعي للمظهر)

## نتائج الاختبار
- 6 suites quran — 36 اختبارًا ناجحًا، صفر فاشل (sanctuary engine + wiring, tafsir URL pinning + parser, translation proxy, audio failure states, duas, player).
- `npx tsc --noEmit` — ناجح.
- eslint على `client/src/visual-golden/pages/QuranPage.tsx` — ناجح.
- `npm run build` — ناجح.

## العائق المفتوح
- `git push origin main` يعيد 403 (تحقق البريد المطلوب من GitHub) — الكوميتات المحلية `9826d46` (المكتبة)، `4f2e54a` (المصادر)، والكوميت القريب للقرآن جاهزة مع اختبارات ناجحة؛ الدفع والتحقق من CI/Fercel مؤجلان حتى تُحل بيانات اعتماد الحساب.

## الخطوة التالية تلقائيًا
المرحلة 6 — السيرة: المكتبة والمشغّل (انتقال تلقائي من أي قسم سيرة إلى سطح مكتبة السيرة `/library?domain=seerah`)، ثم المرحلة 7 — الغزوات والجيوش (توسيع مشاهد الغزوات من 7 إلى 25 حدثًا مع تكثيف الجيوش imtidad 320–420 شخصية على high مع LOD وinstancing وAmbientPerformanceBudget).
