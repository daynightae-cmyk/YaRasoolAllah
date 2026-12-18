# إصلاح فشل بوابات الجودة السبعة — Witness Eye (Living Seerah World)

- التاريخ: 2026-12-18
- خط الأساس: `HEAD = origin/main = e89f07b4aa52d0b6fbc34d7668267dfa50882602`
- النطاق: `scripts/seerah-world-contract.test.ts` (3 فشل) + `scripts/world-assets.test.ts` (4 فشل) كما ظهرت في تشغيل CI `50256356935` (1307/1314).
- المبدأ: تشخيص كل فشل على نفس SHA، تمييز عيب المنتج من التوقع القديم من عدم اتساق البيانات، ثم أصغر إصلاح صحيح — بلا إضعاف فحوص أو حذف محتوى.

## 1) جدول الفشل السبعة والتشخيص والإصلاح

| # | الفحص | الفشل على `e89f07b4` | التشخيص | التصنيف | الإصلاح |
|---|---|---|---|---|---|
| 1 | `scripts/seerah-world-contract.test.ts` — صناديق التصادم | `30 !== 4` | `generateWorldTerrain(DEFAULT_WORLD_SCENE)` يُنشئ 4 جدران حدود + 26 صندوق تصادم للهياكل المؤلَّفة (18 هيكلًا: فناءان × 5 مقاطع + 16 مفردًا). الاختبار كان يعدّ فقط الجدران الأربعة ويتجاهل تصادمات الهياكل. | توقع اختبار قديم | يتحقق الاختبار من 4 جدران حدود بالضبط + مطابقة العدد المتبقي لمجموع صناديق الهياكل المؤلَّفة (5 لكل فناء + 1 لكل هيكل عادي)، دون إضعاف منع صناديق heightfield. |
| 2 | نفس الملف — عتبة باب الفناء | `(22.6, 17.7)` محجوبة | بيت وصول بعيد مولَّد عبر `withArrivalLife` عند `(27,14,w6.9,d8.5,yaw0.3)` (`struct#225`) كان يقع فوق الفناء/عتبته؛ `FirstPersonController` يستخدم AABB محافظًا للأشكال الدوّارة فحجب نقطة العتبة رغم أن المستطيل الفعلي لا يغطيها. التدقيق كشف أيضًا تداخل بيت وصول مع بيت مؤلَّف في `makkah-fath`. | عيب منتج حقيقي | في `WorldSceneRegistry.ts` (`withArrivalLife`): فحص تداخل AABB بهامش `STRUCTURE_CLEARANCE = 1.5m` قبل إضافة بيت الوصول؛ إن كان الموضع الأساسي متداخلًا أو خارج الحدود يُجرَّب حلقة مواضع حتمية بخطوة 3م. النتيجة: 0 تداخل بين بيوت الوصول والهياكل المؤلَّفة في المشاهد الـ15، ولم يُحذف أي بيت وصول (أعداد `ARRIVAL_MIX` كاملة). اختبار عتبة الفناء يمر الآن. |
| 3 | نفس الملف — ملكية Escape | `2 !== 1` | نمط الاختبار القديم `/event\.key !== "Escape"\|event\.key === "Escape"/g` يعدّ أيضًا حراسة `onAnyKey` التي تتجاهل Escape/Tab/Shift (سطر 998) إضافة إلى المالك الفعلي `onEscape` (سطر 1006)؛ لا يوجد مالكا Escape فعليان. | قصور اختبار | الاختبار يتحقق الآن صراحةً من وجود مالك واحد (`if (event.key !== "Escape") return;` مرة واحدة)، ومن حراسة `onAnyKey` المتجاهلة لـEscape، ومن مجموع الإشارات (= 2)، مع إبقاء منع `addEventListener("keydown")` في HUD وفحص `INTERACTION_KEYS = ["KeyE"]`. |
| 4 | `scripts/world-assets.test.ts` — العدد والأصل | `34 !== 15` | البيان القانوني توسّع وفق إقرار الملكية `OWNER_PROVENANCE_ATTESTATION_20261217.md`: 15 → 32 (الدفعة الثانية) → 34 (بيتا الطين). `assets/ledger.json` و`validate:assets` يسجلان 34 أصلًا. | توقع اختبار قديم | التحقق من 34 أصلًا (7 P0-08 + 27 معالَجًا/معتمدًا) وتفرّد المعرّفات ومسار محلي/hash لكل أصل. تحديث `README.md` من 32 إلى 34. |
| 5 | نفس الملف — تطابق المثلثات | `camel-golden actual 7450 expected undefined` | خريطة `SOURCE_TRIANGLES` غطّت 7 أصول فقط (عقد 07). `docs/evidence/witness-eye-20261216/asset-audit/processing.json` يحتوي 27 نتيجة `ok` بأعداد `after.triangles` مطابقة 100% لبيان الـ34 (مع `arabian-horse`… و`date-palm` السبعة من عقد 07). المجموعة الثانية مرّت بـ`optimize --simplify true` فلا يصح وصفها بأنها «مطابقة للمصدر». | عدم اتساق مصدر الحقيقة/تسمية | `EXPECTED_TRIANGLES = STAGING_TRIANGLES (7 من عقد 07) + PROCESSED_TRIANGLES (27 من processing.json)`. الاختبار يطابق مجموعة معرّفات البيان تمامًا مع المفاتيح المتوقعة ثم يقرأ مثلثات GLB الفعلي ويطابق البيان. |
| 6 | نفس الملف — السلامة/الإسناد | attribution لا يطابق `/NVIDIA TRELLIS\|Owner-attested/` | 27 أصلًا في البيان كان إسنادها «Owner-declared free/public model (GLB-xxx, KNOUX 2026-12-17)...» بينما `assets/ledger.json` (canonical) يستخدم «Owner-attested free model source (GLB-xxx); optimized with gltf-transform 4.5.1». فحص مقارنة الحقول الأخرى أثبت تطابق 100% (SHA، الحجم، المثلثات، الحقوق، المشاهد). | عدم اتساق بيانات (البيان مقابل الـledger) | توحيد `attribution` في `manifest.json` للـ27 أصلًا مع الـledger (دون تغيير أي hash/حجم/مثلثات)، وتحديث قالب `scripts/witness-eye/merge-assets.mjs` ليمنع تكرار الاختلاف. |
| 7 | نفس الملف — الميزانية | `camel-trio 1,580,036 > 800,000` | عقد P0-08 (`07_LIVING_WORLD_ASSET_CONTRACT.md`) يخص الأصول السبعة الأصلية (≤800KB للأصل، ≤4MB إجمالًا) فقط. المجموعة الموسّعة المعتمدة 34 أصلًا (13,265,696 بايت) يخضعها مواصفة `WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC_20261216.md` §6: نموذج فوق 5MB لا يُشحن دون ضغط وLOD، وحمولة المشهد الأولى تحت 25MB. أكبر أصل `mountain-terrain` = 4,558,296 بايت (< 5MB) وأكبر حمولة مشهد `arafat-plain` ≈ 7.65MB (< 25MB). | توقع اختبار قديم/سياسة غير مفصولة | اختباران منفصلان: (أ) السبعة P0-08 تبقى ضمن 800KB/4MB؛ (ب) كل الأصول ≤ 5MB لكل أصل وكل مشهد ≤ 25MB (مع تثبيت إجمالي 13,265,696 بايت). لا يُعدَّل أي أصل. |

## 2) الملفات المتغيرة

- `client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts` — تفادي تداخل بيوت الوصول مع الهياكل (عيب المنتج).
- `client/public/assets/3d/living-world/manifest.json` — توحيد `attribution` لـ27 أصلًا مع الـledger فقط.
- `scripts/witness-eye/merge-assets.mjs` — قالب الإسناد الموحّد.
- `client/public/assets/3d/living-world/README.md` — 32 → 34.
- `scripts/seerah-world-contract.test.ts` — اختبارا الجدران/Escape المصححان.
- `scripts/world-assets.test.ts` — عقد 34 أصلًا + المثلثات + الميزانية وفق المصادر المعتمدة.

## 3) فحوص التحقق (exit codes حقيقية)

| الأمر | النتيجة |
|---|---|
| `npx tsx --test scripts/seerah-world-contract.test.ts` | 35/35 pass، 0 fail — exit 0 |
| `npx tsx --test scripts/world-assets.test.ts` | 10/10 pass، 0 fail — exit 0 |
| `npm run test:p0` | 1315 tests، 1315 pass، 0 fail، 0 skipped — exit 0 |
| `npm run check` | exit 0 |
| `npm run lint` | exit 0 |
| `npx eslint scripts/seerah-world-contract.test.ts scripts/world-assets.test.ts scripts/witness-eye/merge-assets.mjs` | exit 0 |
| `npm run validate:sources` | PASS (21 sources, 13 rights records, 12 provider resources, 59 works, 150 digital versions…) — exit 0 |
| `npm run validate:assets` | PASS — 34 records، 0 errors — exit 0 |
| `npm run validate:kids-youtube` | PASS — 2 publishers — exit 0 |
| `npm run test:mushaf` | 9/9 pass — exit 0 |
| `npm run build` | vite + esbuild تم — exit 0 |
| مسح تداخل بيوت الوصول (`withArrivalLife`) مع الهياكل في 15 مشهدًا | 0 تداخل؛ أعداد بيوت الوصول مطابقة لـ`ARRIVAL_MIX` (2/3/4/2/4/4/5) |

ملاحظة نطاق: تبقى في `madinah-walk` تداخلات AABB قديمة (11) بين صفوف الضواحي الخارجية (`buildMadinahOutskirts`، حلقات ±84/±95/±109) وبيوت مفصّلة مؤلَّفة قرب ±78/±80؛ لم تُنشأ بتعديل `withArrivalLife` ولم تكن مصدر فشل عتبة الفناء، وتُركت حفاظًا على التخطيط البصري المعتمد للأحياء الخارجية.

الخطوة التالية: commit على `main` ثم الدفع والتحقق من CI/النشر، ثم قياس GPU الحقيقي.
