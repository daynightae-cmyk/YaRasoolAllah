# W4–W11 — إغلاق مصفوفة الأصول الحيّة المعلّقة (مواضع GLB + هياكل + بروب runtime)

**التاريخ:** 2026-12-19 · **الوحدات:** W4–W11 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` (main = origin/main قبل التسليم)
**التكملة:** W1 (`w1/W1_SUMMARY.md`) + W2 (`w2/W2_SUMMARY.md`) + W3 (`w3/W3_SUMMARY.md`) — لم يُعد بناؤها ولم تُحذف أدلتها.

---

## 1) الحقيقة أولًا: هل أُنشئ أصل GLB جديد؟

**لا. NEW GLB CREATED = 0.** كل ما نُفِّذ في W4–W11 هو **EXISTING ASSET INTEGRATED**:
- **14 موضع GLB** لأصول قائمة مُعلَنة مسبقًا في `client/public/assets/3d/living-world/manifest.json` وسجل `assets/ledger.json` (بدون أي تعديل على بايتات أي GLB).
- **10 هياكل `structures` إجرائية** (بيوت طينية/أفنية) في `madinah-closing` (5) و`khandaq-trench` (5).
- **5 مدخلات `livingProps`** في `scene-packages/badr-valley/scene.manifest.json` (camel-single + 4 خيول).
- توسيع `livingPropSchema` في `shared/seerah/scene-manifest.ts` بخمسة أنواع معلَنة (بدون `mountain-terrain` — انظر §5).
- إعادة توليد `scene-packages/badr-valley/bindings/subjects.json` → **34 subject** (كان 29؛ +5، 0 حذف).
- إصلاح نص معلم قائم: `lm-hijrah-quba` من «م躲避 القبة» إلى **«مشارف قباء»** في `WorldSceneRegistry.ts` + `add-landmark-names.mjs` + `landmarkBible.generated.ts` (إصلاح بيانات، ليس أصلًا جديدًا).

## 2) المواضع المُضافة (IMPLEMENTED + موثقة في QA)

| الوحدة | المشهد | المضاف | النوع |
| --- | --- | --- | --- |
| W4 | `makkah-fath` | `lp-fath-horse-brown` (12,21) | GLB قائم `horse-brown-standing` |
| W6 | `madinah-walk` | `lp-madinah-house-arab` (-14,-63)، `lp-madinah-house-square` (35,-65) | GLB قائمان |
| W6 | `madinah-closing` | `lp-closing-house-square` (18,39) + 5 structures (13,27 / 10,50 / 28,54 / -18,33 / -29,39) | GLB + هياكل |
| W8 | `badr-valley` | `lp-badr-camel-single` (13,6)، `lp-badr-horse-brown` (9,14)، `lp-badr-horse-chestnut` (8,38)، `lp-badr-horse-piebald` (-9,38)، `lp-badr-horse-rearing` (-9,47) | 5 GLB قائمة عبر `scene.manifest.json` |
| W8 | `uhud-mountain` | `lp-uhud-house-arab` (-52,50)، `lp-uhud-house-square` (-42,52) | GLB قائمان |
| W9 | `khandaq-trench` | `lp-khandaq-house-arab` (-31,-5)، `lp-khandaq-house-square` (-20,-15) + 5 structures (-31,-18 / -40,-13 / -40,-23 / -48,-30 / -51,-20) | GLB + هياكل |
| W10 | `desert-camp` | `lp-camp-camel-single` (36,32) | GLB قائم `camel-single` |
| W5 / W7 / W11 | `hira-cave` / `hijrah-road` / `khaybar-oasis, hunayn-valley, tabuk-plain, arafat-plain` | **لا إضافات مقصودة** (تفاصيل §5) | — |

## 3) QA المواضع (VERIFIED)

`npx tsx scripts/witness-eye/w4-w11-placement-qa.ts` → **24 مرشحًا (14 GLB + 10 هياكل) عبر 7 مشاهد → 0 مخالفات**.
الوحدات: `W4:1, W6:8, W8:7, W9:7, W10:1`. القواعد: حدود، طرق (نصف العرض + 2.5م)، مثبتات (مخارج/تفاعلات + 2.5م + r)، معالم (+ 2.5م + r)، أصول مؤلَّفة/مستوردة (+ r + 4م)، OBB SAT للهياكل، تباعد GLB ≥ 5م، إعلان المانيفست لكل GLB.
الدليل: `w4-w11/placement-qa.json`.

## 4) الجرد (VERIFIED)

`npx tsx scripts/witness-eye/inventory-living-world.ts --out docs/evidence/world-living-20261219/w4-w11/inventory.json` → **INVENTORY OK**:
- 37 ملف GLB على القرص (35 shippedAssets + 2 stagingCopies)، 34 TECH_VALID، 1 TECH_INVALID (`glb-048`، خارج المشهد)؛ 35 VISUAL_FIT.
- **placementsRegistered = 140** (126 + 14) · **declaredPairs = 135** · **placedPairs = 128** · **skipped = 4** · **quarantined = 3 (`horse-trot`)** · **awaiting = 0**.
- anomalies: `unplacedAssets 0`, `undeclaredPlacements 0`, `hashDrift 0`, `bytesDrift 0`, `ledgerDrift 0`, `missingFiles 0`, `unknownFiles 0`, `quarantinedButPlaced 0` — الوحيد `techInvalid:1` + `quarantined:1` (نفسه، موثق).
- الاختبارات المحدَّثة: `scripts/world-assets.test.ts` (مجموعة `W4_PLACEMENT_IDS` = 14 id) و`scripts/world-asset-inventory.test.ts` (خط الأساس 140).

## 5) القرارات الموثقة (SKIPPED / QUARANTINED)

- **`badr-valley` × `mountain-terrain` → SKIPPED (W8):** أصل GLB ضخم 175م × 173م (targetHeight 26م) على مشهد 180م؛ عند وضعه تجاوزيًا في (65,14) غطّى الوادي كله وسقفه (سقف صخري فوق السماء وحجب كل المعالم). اللقطة محفوظة كدليل رفض في `w4-w11/rejected/badr-valley-occluded-by-mountain-terrain.png`، وأُزيل من المانيفست والمخطط، ووُثّق السبب في `pairStatus()`.
- **`badr-valley` حيوانات W8:** أُعيد اختيار مواضع الخمسة من منحدرات الجبل الشرقي (حيث كانت y≈7–18م ومخفية) إلى **قاع الوادي المستوي** (slope ≤ 0.095، y 0.26–5.79م) عبر مسح تضاريس فعلي من heightData وقت التشغيل، مع أبواب/زوايا كاميرا مؤلَّفة.
- **`uhud-mountain` × (`mountain-terrain`, `rugged-mountain`) → SKIPPED:** كتلة أُحد الإجرائية (`authoredMountains`) هي هوية المشهد.
- **`hira-cave` × `mud-house-square` → SKIPPED:** لا بيوت طينية على جبل النور؛ يبقى طبيعيًا.
- **`horse-trot` (W7):** يبقى **quarantined** بلا أي placement (3 أزواج: `hijrah-road`، `hunayn-valley`، `tabuk-plain`)؛ العطل في ترويسة GLB (يعلن 299,744 بايت مقابل 299,580) وقرار المالك بين إعادة التصدير/الترقيع/العزل الدائم لم يُحسم. لم يُخفف أي فحص.
- **`glb-048`:** TECH_INVALID معزول (container يعلن 85,662,272 مقابل 1,940,936 بايت) — يحتاج إعادة تصدير من المصدر.
- **W5 / W11:** لا أزواج awaiting في `hira-cave` أو `khaybar-oasis/hunayn-valley/tabuk-plain/arafat-plain` بعد W1؛ لم تُضف أي مواضع.

## 6) دليل runtime فعلي (VERIFIED — `w4-w11/scenes-probe.json` + `shots/` + `scenes-probe.log`)

`node scripts/witness-eye/w4-w11-scenes-probe.mjs` على `http://127.0.0.1:3205` (Chrome/Playwright، Desktop 1440×900 + Tablet 834×1112 + Phone 390×844):
**21 سجل جلسة (7 مشاهد × 3 مقاسات) = 21/21 ok · 14/14 نصب GLB داخل frustum + HTTP 200 · 0 أخطاء console/page/network · 35 لقطة شاشة** (14 لنصاب + 21 نظرة عامة) + لقطة الرفض.

| المشهد | GLB حيّ/مطلوب | GLB فريد HTTP 200 | نصب W4–W11 في الإطار | بشر (ambient) | حيوانات | Draws D/T/P | Tris D/T/P | FPS D/T/P |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `makkah-fath` | 19/19 | 13/13 | 1/1 (NDC [0,-0.185]) | 47–48 (+ حشد 900، 10 رايات) | 36 | 291/297/266 | 465,036/436,474/412,975 | 29.6/27.8/28.6 |
| `madinah-walk` | 16/16 | 14/14 | 2/2 (NDC [0,-0.19]، [0.042,-0.157]) | 68–77 | 27–33 | 647/645/625 | 778,912/775,730/772,618 | 28.4/28.2/29.2 |
| `madinah-closing` | 5/5 | 5/5 | 1/1 (NDC [0,-0.111]) | 2 | 6 | 103/100/95 | 328,834/326,156/325,332 | 29.4/27.4/29.7 |
| `badr-valley` | 10/10 | 10/10 | 5/5 (NDC y: 0.097, 0.02, -0.058, -0.216, -0.05) | 22 | 36 | 407/424/313 | 666,795/546,973/475,288 | 24.6/26.7/30.0 |
| `uhud-mountain` | 6/6 | 6/6 | 2/2 (NDC [0,-0.234]، [0,-0.405]) | 17 | 34 | 149/180/180 | 236,141/193,729/193,729 | 29.6/26.2/28.6 |
| `khandaq-trench` | 5/5 | 5/5 | 2/2 (NDC [0,-0.192]، [0,-0.114]) | 48 | 22 | 108/152/142 | 109,561/107,929/106,353 | 29.7/23.5/29.8 |
| `desert-camp` | 19/19 | 17/17 | 1/1 (NDC [0,-0.036]) | 38 | 35 | 228/191/186 | 477,448/464,805/403,003 | 28.7/28.6/29.5 |

- `worldLivingPropsFailed = 0` في كل السجلات الـ21؛ `threeGraphicsTier = balanced` (جهاز 4 أنوية)؛ `worldAmbientQuality = medium` (desktop `low` في مشاهد الضغط مثل madinah-walk وbadr-valley).
- **ANIMATIONS = 0** لكل أصول living-world المستخدمة (static مؤكدة في المانيفست و`skinned=0`)؛ الحركة ambient إجرائية فقط (تمايل الحشد/البيئة المثبت في W2).
- تحقق بصري: فُحصت 35 لقطة؛ تم إصلاح تموضع badr (سقف mountain-terrain + خيول المنحدر) قبل الالتقاط النهائي.
- **W2 (مرجع مستقل):** `GRAND_FATH` يبلغ 900 على tier=balanced (هذا الجهاز) و**1640** في جلسة desktop-class المحاكاة (8 أنوية/8GB) — `w2/W2_SUMMARY.md`.

## 7) الاختبارات (VERIFIED)

- `npx tsx --test` على 15 ملفًا (witness-eye-world، seerah-world-contract، seerah-terrain، world-viewpoints، world-vitality-contract، world-environment-contract، world-plates، world-asset-ledger، world-assets، world-asset-inventory، world-grand-crowd، seerah-scene-manifest، seerah-p03a-identity، seerah-ambient-governance، seerah-world-roads): **206/206 pass**.
- `npm run check` (tsc): **exit 0**.
- eslint على الملفات المعدّلة/الجديدة: **exit 0، 0 errors / 0 warnings**.
- QA + inventory أعلاه أُعيد تشغيلهما بعد آخر تعديل: **0 violations / INVENTORY OK**.

## 8) حدود معروفة (صراحة)

- أرقام FPS/draws من **dev server** على جهاز 4 أنوية بلا GPU مخصص (tier=balanced، min 23.5 FPS في لقطة tablet لـkhandaq)؛ ليست أرقام إنتاج/عتاد قوي.
- حشود المشاهد (ambient) أصغر من W2 (17–91 حسب المشهد والمسافة)؛ الكثافة الكبرى محصورة في `makkah-fath` كما صُمم في W2.
- W4–W11 أضافت **صفر GLB جديد**؛ الأصول المطلوب إنشاؤها (نحت/تصدير جديد) لم تبدأ وتحتاج مسار `knoux-nvidia-visual` + مراجعة بصرية + سجل ledger.
- `horse-trot` و`glb-048` يظلان معزولين لحين قرار/إعادة تصدير.
- الكاميرا أول شخص على الأرض؛ بعض زوايا اللقطات محجوبة جزئيًا بعناصر المشهد (مثل جذع/حيوان قريب في madinah-walk square) — اللقطات المختارة من الطرق/الفتحات المفتوحة.
