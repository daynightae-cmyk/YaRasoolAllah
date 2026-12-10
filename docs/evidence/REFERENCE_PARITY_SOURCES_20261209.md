# YaRasoolAllah — Evidence: Sources Reference Parity 2026-12-09

## الجناح / السطح
خزانة المصادر والتحقيق (`/sources`) — المرحلة 4 من خطة الهاند أوف الذاتية.

## المرجع الأساسي
`docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/archive/REF-02-digital-repository-hub.png` + `references/archive/REF-21-source-verification-desk.png`.

## الملفات المنفذة
- `client/src/pages/SourcesPage.tsx` + `SourcesPage.module.css` — الصفحة الكاملة: البطل مع لوحة عالمية مقصوصة، deck البحث مع رقائق مراجعة حقيقية، أدراج الخزانة بأعداد مقاسة، صف الإحصاءات وحالة المراجعة، سكة الإجراءات، deck التصفح مع لوحي التفاصيل والإسناد، سجل الأعمال والنسخ، سجل المزوّدين، السجل التشغيلي، درج فحص السجل، خزانة المصادر ثلاثية الأبعاد اختيارية.
- `scripts/capture-sources-parity.mjs` — سكريبت لقطات المقارنة (1672×941، 1440×1000، 390×844، AR/EN) + مقاييس مقاسة.

## الأدلة البصرية
- `artifacts/reference-parity/sources/01-after-ar-1672x941.png` / `...-en-1672x941.png`
- `artifacts/reference-parity/sources/01-after-ar-1440x1000.png`
- `artifacts/reference-parity/sources/01-after-ar-390x844.png` / `...-en-390x844.png`
- `artifacts/reference-parity/sources/01-after-metrics.json` — مقاييس مقاسة (البطل، البحث، الأدراج، الإحصاءات، السكة، deck التصفح، اللوحان الجانبيان، عدد السجلات)
- `artifacts/reference-parity/sources/verdict.md` — حكم المطابقة والاختلافات الصادقة

## نتائج الاختبار
- `scripts/sources-inspection.test.ts` (7)، `scripts/sources-treasury.test.ts` (5)، `scripts/sources-vault-composition.test.ts` (7)، `scripts/sources-page-treasury-wiring` ضمن الـ 27 — كلها ناجحة، صفر فاشل، 4 suites.

## الجودة
- `npx tsc --noEmit` — ناجح.
- eslint على `client/src/pages/SourcesPage.tsx` — ناجح.
- `npm run build` — ناجح (dev server على المنفذ 3000 وأُخذت لقطات الواقع منه).

## العائق المفتوح
- `git push origin main` يعيد 403 (تحقق البريد المطلوب من GitHub) — الكوميت المحلي `9826d46` للمرحلة 3 (المكتبة) ready، الدفع والتحقق من CI/Fercel مؤجلان حتى تُحل بيانات اعتماد الحساب.

## الخطوة التالية تلقائيًا
المرحلة 5 — القرآن (`/quran`): تركيب `approved/03_quran_chamber` + استوديو `REF-63` مع مصحف صفحتين، فهرس سور، قارئ صوتي، ترجمة/تفسير/كلمة بكلمة.
