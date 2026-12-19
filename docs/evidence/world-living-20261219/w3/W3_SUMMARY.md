# W3 — أحياء مكة المتصلة (makkah-dwellings + makkah-lanes)

**التاريخ:** 2026-12-19 · **الوحدة:** W3 · **الأساس:** `0d480eacd7ed5e83353a799398b7510934e776f3`
**المتطلب:** «مكة: أحياء طينية وأسواق وبشر وحيوانات» + دمج زوجي `mud-house-arab`/`mud-house-square` المعلّقين لـW3 من مصفوفة W1.

---

## 1) ما تم بناؤه (IMPLEMENTED)

- **صفوف بيوت متصلة فعلًا** (جدران متلاصقة/أفنية):
  - `makkah-dwellings`: حي الشمال الغربي (صف 3 بيوت + بيتان بأفنية خلفه)، كتلة الشمال الشرقي خلف الطريق الفرعي (4 مبانٍ)، صف الجنوب الغربي على الفرع الغربي (4 مبانٍ) = **+13 هيكلًا**.
  - `makkah-lanes`: صف الزقاق الغربي (3 مبانٍ) + صف الشمال الشرقي خلف الفرع (4 مبانٍ) = **+7 هياكل**.
- **أصول GLB معلَنة موصولة بمواضع حقيقية (+5):**
  - `lp-dwellings-house-arab`, `lp-dwellings-house-square`, `lp-dwellings-stall-nw` (دكان سادة ثانٍ للحي).
  - `lp-lanes-house-arab`, `lp-lanes-house-square`.
- إزالة فرع «awaiting W3» من `inventory-living-world.ts`؛ إدراج معرّفات W3 في `scripts/world-assets.test.ts` لتخضع لنفس قواعد التباعد (طرق/معالم/حدود/أصول/تداخل).

## 2) QA المواضع (VERIFIED)

`npx tsx scripts/witness-eye/w3-placement-qa.ts --out docs/evidence/world-living-20261219/w3/placement-qa.json`:
**25 مرشحًا (20 هيكل + 5 GLB) → 0 مخالفات** (طرق، معالم، حدود، تداخل هياكل، تباعد GLB، تداخل أصول).
الدليل: `w3/placement-qa.json`.

**الجرد بعد W3** (`w3/inventory.json`): 35 أصلًا على القرص، 0 hashDrift/bytesDrift/ledgerDrift/unknownFiles/missingFiles، **126 موضعًا مسجلًا** (121 + 5)، placedPairs 114، anomalies الوحيدة: `quarantined:1` (horse-trot المعزول) + `techInvalid:1` (نفس horse-trot) — لا `quarantinedButPlaced`.

## 3) دليل runtime فعلي (VERIFIED — `neighborhood-probe.json` + `shots/`)

Playwright/Chrome على `127.0.0.1:3205` (Desktop 1440×900) لجلسة كل مشهد:

| المشهد | GLB حيّ | أصول محمّلة | بشر (ambient) | حيوانات | استجابات GLB | أخطاء | أنصاب W3 في الإطار |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `makkah-dwellings` | 6/6 | 6/6 | 35 | 27 | 5/5 HTTP 200 | 0 | 3/3 (`house-arab` NDC [0,-0.15]، `house-square` [0,-0.16]، `stall-nw` [0,-0.26]) |
| `makkah-lanes` | 5/5 | 5/5 | 28 | 20 | 5/5 HTTP 200 | 0 | 2/2 (`house-arab` [-0.095,-0.15]، `house-square` [0,-0.16]) |

- لكل نصب: `living-prop-<id>` موجود في scene graph + instance فعلي + داخل frustum.
- لقطات: `shots/<scene>__<anchor>.png` (5) + `shots/makkah-dwellings-w3-nw-neighborhood.png` + `shots/makkah-lanes-w3-west-alley.png`.
- الجولات اختبرت بصريًا: صف البيوت الطينية المتصل، الزقاق الضيق مع ساكن في المقدمة، النخيل والصخور.

## 4) الاختبارات

- `scripts/world-assets.test.ts` + `world-asset-inventory.test.ts` + `world-asset-ledger.test.ts` + `world-grand-crowd.test.ts`: **46/46 pass**.
- `npm run check`: exit 0 · eslint على ملفات W3: exit 0.
- اختبارات العالم المعمّقة (witness-eye-world، world-contracts، terrain، viewpoints، vitality): **88/88 pass**.

## 5) حدّ معروف

منظور «نظرة الحي» من الأرض فقط (الكاميرا أول شخص)؛ الزوايا المثالية للحي محجوبة جزئيًا بالنخيل/الصخور المزروعة والهياكل القائمة — اللقطات المختارة من الطريق الرئيسي مباشرة أمام الصفوف.
