# YaRasoolAllah — Evidence: Library Reference Parity 2026-12-09

## الجناح / السطح
المكتبة الكبرى (`/library`) — المرحلة 3 من خطة الهاند أوف الذاتية (OWNER_HANDOFF_AUTONOMOUS_BUILD_20261209.md).

## المرجع الأساسي
`docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-01-grand-library-hub.png` + `REF-68-living-seerah-library-work-detail.png` + `references/seerah/ghazawat/The-Expedition-of-Badr-Archive-Interface-18--1--149BCB56BC.png`

## الملفات المنفذة
- `client/src/visual-golden/pages/LibraryPage.tsx` — صفحة المكتبة: لوحة REF-01، 8 بوابات أقسام بعدد حقيقي من الفهرس، سكة مقاييس، شريط baseline، roueting لتفاصيل العمل وعارض المخطوط.
- `client/src/visual-golden/components/library/LibraryWorkDetail.tsx` + `.module.css` — سجل فهرسي موحد (REF-68): غلاف محدد من معرّف العمل، حقائق العمل، حالة الإتاحة، علامات تبويب السجل والتوثيق، أعمال متعلقة حقيقية من نفس القسم.
- `client/src/visual-golden/services/iiif.ts` — مصادر المخطوطات الخارجية؛ أضيف Internet Archive (BULAC، ملك عام)، مع شفافية حالة التوفر لكل مصدر.
- `server/iiif.ts` + `shared/iiif.ts` — وكيل IIIF يضيف Internet Archive كمزود معتمد، ويُقيّد الصور بعرض لا يتجاوز حجم المصدر الأصلي (يتجنب 400 من خوادم IIIF عند طلب فوق 100%).
- `scripts/capture-library-parity.mjs` — سكريبت لقطات المقارنة (1672×941، 1440×1000، 390×844، AR/EN) + مقاييس هندسة مقاسة.

## الأدلة البصرية
- `artifacts/reference-parity/library/02-after-ar-1672x941.png` / `...-en-1672x941.png` — اللوحة العربية والإنجليزية.
- `artifacts/reference-parity/library/02-after-ar-1440x1000.png` — سطح المكتب.
- `artifacts/reference-parity/library/02-after-ar-390x844.png` / `...-en-390x844.png` — الموبايل.
- `artifacts/reference-parity/library/02-after-reader-ar-1672x941.png` — عارض المخطوطة abierto (قرآن BULAC، اللوحة الأولى تُحمل فعليًا من Internet Archive).
- `artifacts/reference-parity/library/02-after-metrics.json` — مقاييس مقاسة للعناصر الرئيسية.
- `artifacts/reference-parity/library/verdict.md` — حكم المطابقة والاختلافات الصادقة.

## نتائج الاختبار (test:p0 الفرعي المتعلق)
- `server/iiif.test.ts`, `server/iiif-mount.test.ts`, `server/public-content-cors.test.ts` — ناجح.
- `scripts/library-catalog-presentation.test.ts`, `scripts/library-catalog-facets.test.ts`, `scripts/library-reader-truth.test.ts` — ناجح.
- `scripts/hadith-corpus-integrity.test.ts`, `scripts/hadith-archive-composition.test.ts`, `scripts/hadith-archive.test.ts`, `scripts/hadith-study-tools.test.ts` — ناجح (لا تراجع).
- إجمالي: 71 اختبارًا ناجحًا، صفر فاشل.

## الجودة
- `npx tsc --noEmit` — ناجح.
- eslint على الملفات الملموسة — ناجح.
- `npm run build` — ناجح (رُفع-devserver على المنفذ 3000 وأُخذت لقطات الواقع منه).

## العوائق المفتوحة
- مزودا المخطوطات Gallica و QDL محجوبان (HTTP 403/502 في بيئة البناء) — واجهة المعرض تُظهر الحالة正直ًا مع رابط المصدر الأصلي؛ عائق مفتوح مسجل في `docs/evidence/BLOCKERS_20261209.md`.

## الخطوة التالية تلقائيًا
المرحلة 4 — المصادر والتحقق (`/sources`): تركيب `approved/02_sources_archive` + بطاقة مصدر + شجرة التخريج/التحقق، مع بوابة البحث والفلاتر والتحقق ببيانات حقيقية.
