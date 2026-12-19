# W2 — حقل الحشد الكبير لفتح مكة (GRAND_FATH)

**التاريخ:** 2026-12-19 · **الوحدة:** W2 · **الأساس:** `0d480eacd7ed5e83353a799398b7510934e776f3` (main بعد دمج PR #186)
**المتطلب (نص المالك §3):** «فتح مكة: الكعبة بالأصل المعتمد + 1500+ كيان بشري مرئي/ممثل بكفاءة على Desktop عبر Instancing/LOD/Culling + صفوف/خيل/جمال/رايات».

---

## 1) ما تم بناؤه (IMPLEMENTED)

| الملف | الدور |
| --- | --- |
| `client/src/visual-golden/components/seerah/world/ambient/GrandCrowdSpecs.ts` | عقد `GRAND_FATH`: المركز = موضع `kaaba-sanctuary` المعتمد `(-14,-36)`، 3 نطاقات (figure 9.5–30م، silhouette 30–58م، horizon 58–94م)، 12 قطاعًا، ممرّان مفتوحان (172° مدخل العرض، 141° جهة السوق)، رايات سادة (بلا كتابة/شعار)، خيل/جمال على الأطراف، `forbidden` + `ownerDirective` + `labelAr`. |
| `client/src/visual-golden/components/seerah/world/ambient/GrandCrowdField.ts` | المحرك: InstancedMesh لكل (قطاع × نطاق × LOD)، توليد حتمي (mulberry32) بصفوف ومجموعات متدرجة الكثافة، رفض: دائرة الكعبة، الممرات، حدود المشهد، كل الأصول الحية بالمواضع الفعلية (`livingPropObstacleRadius`)، الحيوانات والرايات؛ تمايل throttled (~7Hz) للنطاق القريب فقط ويُعطَّل مع `prefers-reduced-motion`؛ `dispose` كامل؛ `frustumCulled = true` على كل InstancedMesh. |
| `AmbientCrowdManager.ts` + `AmbientTypes.ts` | `spawnGrandCrowdField` + إحصاءات `grandCrowd*` + إتلاف. |
| `LivingSeerahWorld.tsx` | نشر تشخيصات `worldGrandCrowd*` على عنصر `[data-world-living-props]`. |
| `scripts/world-grand-crowd.test.ts` | 9 اختبارات عقدية (أهداف LOD، الرايات في makkah-fath فقط وبلا texture/emissive، التمايل، المركز، الممرات، الحراسة). |
| `scripts/witness-eye/w2-grand-crowd-probe.mjs` | بروب runtime للتحقق الفعلي. |

**الأهداف لكل tier:** desktop-high `300+620+720 = 1640`؛ balanced `170+340+390 = 900`؛ mobile-low `64+128+148 = 340`.

## 2) دليل runtime فعلي (VERIFIED — `grand-crowd-report.json`)

Playwright/Chrome حقيقي على dev server `127.0.0.1:3205`، 4 أحجام/جلسات + ضابط:

| الجلسة | tier | بشري فعلي | خيل | جمال | رايات | ملاحظة |
| --- | --- | --- | --- | --- | --- | --- |
| Desktop native (4 cores) | balanced | **900** | 13 | 16 | 10 مجموعات (20 mesh) | ≥850 هدف balanced |
| Desktop-class (محاكاة 8 cores/8GB، موثّقة في التقرير) | high | **1640** | 22 | 26 | 14 (28 mesh) | **≥1500 ✅** |
| Tablet 834×1112 | medium | 900 | — | — | 10 | 32 chunks |
| Phone 390×844 | low | 340 | — | — | 6 | 25 chunks |
| Control (`desert-camp`) | — | 0 | 0 | 0 | 0 | لا حقل بلا spec |

- **داخل الإطار (Desktop-class):** عند المدخل `60/60`؛ عند الاقتراب من الكعبة `53/60` (0.883) والنطاق القريب `41/41`.
- **الرايات داخل الإطار:** `14/14` من زاوية الاقتراب.
- **التمايل (sway):** `moved=true` (بصمة مصفوفات النطاق القريب تغيّرت خلال 0.9 ثانية).
- **الأداء (Desktop-class، dev server على جهاز 4 أنوية بلا GPU مخصص):** draw calls 325–349، مثلثات 549k–658k، FPS 19–40 (frame 24–52ms) — مسجَّل كما هو بلا تحسين تجميلي.
- **GLB:** 12/12 استجابة HTTP 200 في كل جلسة.
- **الأخطاء:** console=0، page=0، failed requests=0 في كل الجلسات.
- **لقطات:** `shots/makkah-fath-w2-desktopDesktopClass-entry.png`، `...-kaaba-approach.png`، `...-tablet.png`، `...-phone.png`.

## 3) الاختبارات

- `npx tsx --test scripts/world-grand-crowd.test.ts scripts/world-assets.test.ts scripts/world-asset-ledger.test.ts scripts/world-asset-inventory.test.ts`: **46/46 pass**.
- `npm run check` (tsc): exit 0 · eslint على الملفات المعدلة: exit 0.
- اختبارات العالم: `witness-eye-world + seerah-world-contract + world-viewpoints + seerah-terrain + world-vitality-contract`: **88/88 pass**.

## 4) حدود الأداء بصراحة

- جهاز القياس 4 أنوية/ذاكرة محدودة ⇒ `detectGraphicsTier` يحسم `balanced`؛ بوابة الـ1500 مثبتة في جلسة desktop-class بمحاكاة `hardwareConcurrency=8/deviceMemory=8` (موثقة داخل التقرير عبر `simulateDesktopClass`).
- FPS المقاس تحت البيئة أعلاه وليس على عتاد desktop نموذجي؛ لا يُقدَّم كرقم إنتاجي.
