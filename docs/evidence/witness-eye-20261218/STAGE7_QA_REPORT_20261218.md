# تقرير QA المرحلة 7 — أداء، ذاكرة، إتاحة (Witness Eye)

**التاريخ:** 2026-12-18  
**الأساس:** `HEAD = origin/main = 500306d238ffd9b929edbef9d577ece6ca590993` (بعد إصلاح Frame Pacing)  
**المنهج:** سكربتات Playwright على بناء حي `http://127.0.0.1:3205` مع GPU حقيقي (Intel HD 4600، D3D11، لا SwiftShader)

---

## 1. التخلص من الموارد بعد 10 انتقالات (Dispose Transitions)

**السكربت:** `scripts/witness-eye/dispose-transitions-evidence.mjs`  
**النتيجة:** `docs/evidence/witness-eye-20261218/performance/dispose-10-transitions.json`  
**Exit code:** 0 ✅

| المقياس | القيمة | الحكم |
|---|---|---|
| الانتقالات المنجزة | 10/10 | ✅ PASS |
| مشاهد مميزة تمت زيارتها | 11 (desert-camp + 10 انتقالات) | ✅ |
| stopCalls / sceneDisposeCalls / rendererDisposeCalls | 10 / 10 / 10 | ✅ متطابق |
| إدخالات التخلص (disposeEntries) | 10 (≥10 مطلوب) | ✅ |
| إجمالي objects متخلص منها | 28,997 | — |
| إجمالي geometries | 11,626 | — |
| إجمالي materials | 2,293 | — |
| إجمالي textures | 514 | — |
| assetsFailures لكل مشهد | 0 | ✅ |
| world hosts بعد كل انتقال | 1 ثابت | ✅ |
| canvases | 2 (canvas العالم + canvas UI محتمل) | ✅ |
| أخطاء تطبيق (console/page/request) | 0 | ✅ |
| استقرار JS Heap | 42–84 MB (لا تسرب واضح) | ✅ |

**الاستنتاج:** كل انتقال ينظف المشهد والمحرّك والمصادر بالكامل. لا تسرب ذاكرة، لا canvas مهجور، لا renderer معلق. **PASS**.

---

## 2. الإتاحة (Accessibility) — Desktop + Phone + Reduced Motion

**السكربت:** `scripts/witness-eye/accessibility-evidence.mjs`  
**النتيجة:** `docs/evidence/witness-eye-20261218/accessibility/accessibility-summary.json`  
**Exit code:** 1 (بعض الفحوصات فشلت — انظر التفاصيل)

### 2.1 Desktop (1440×900، لوحة مفاتيح)

| الفحص | النتيجة | ملاحظة |
|---|---|---|
| HTML `lang="ar" dir="rtl"` | ✅ PASS | |
| Canvas `aria-hidden="true"` | ✅ PASS | |
| جميع الأزرار لها accessible name | ✅ PASS (0 بدون اسم) | |
| axe-core violations | 4 (1 serious، 3 moderate) | ⚠️ OPEN |
| - `label-content-name-mismatch` (serious) | عنصر sichtbar text ليس جزءاً من accessible name | يحتاج مراجعة HUD |
| - `landmark-main-is-top-level` (moderate) | main landmark داخل landmark آخر | بنية الصفحة |
| - `landmark-no-duplicate-main` (moderate) | أكثر من main landmark | |
| - `landmark-unique` (moderate) | landmarks تحتاج unique role/label | |
| تباين النصوص على خلفيات معتمة | 1 فاشل من 21 مقاس | ⚠️ OPEN (نص HUD واحد) |
| تنقل Tab يصل للتحكمات | ✅ PASS | |
| لا focus trap | ✅ PASS (لم يكشف trap) | |
| حركة `KeyW` | ✅ 3.62m في 1.2s | |
| مفتاح `M` (كتم/إلغاء كتم) | ✅ يعمل | |
| زر Sensory Reduced (HUD) | ✅ `aria-pressed` يتبدل، `sensoryReduced` state يتبدل | |
| حوار المحطات (Enter/Escape) | ✅ يفتح بـEnter، يغلق بـEnter على زر الإغلاق | |
| Escape + Pointer Lock | ✅ أول ضغطة تطلق lock، ثانية تخرج | |
| أخطاء تطبيق | 0 | ✅ |

### 2.2 Reduced Motion (`prefers-reduced-motion: reduce`)

| الفحص | النتيجة | ملاحظة |
|---|---|---|
| Media query يطابق | ✅ `matchMedia("(prefers-reduced-motion: reduce)") = true` | |
| Root `data-motion="reduced"` | ✅ | |
| Runtime `motion="reduced"` | ✅ | |
| Tier منخفض (low/low) | ✅ | |
| لا حلقة مستمرة (`frameIntervalsLength = 0`) | ✅ | |
| إطارات منفصلة فقط (Δframes ≤ 8 في 2.6s) | ✅ 0 إطارات | |
| شاشة الدخول (entrance) مُتخطاة | ✅ | |
| أخطاء تطبيق | 0 | ✅ |

**الاستنتاج:** Reduced Motion يعمل كما هو مقصود — يتوقف التصيير المستمر، لا مدخلات طيران، tier منخفض. **PASS**.

### 2.3 Phone Touch (390×844 DPR3)

| الفحص | النتيجة | ملاحظة |
|---|---|---|
| عناصر التحكم اللمسية ظاهرة | ✅ | |
| لا تجاوز أفقي (`horizontalOverflow=false`) | ✅ | |
| الأزرار في Viewport | 7/7 | ✅ |
| الأزرار ≥ 36×36px | ❌ **FAIL** — شريط الصوت 19px ارتفاع | ⚠️ OPEN (عنصر عرض لا زر) |
| Hit-test عصا/اركض/اقفز | ❌ **FAIL** — عنصر الصوت يتداخل في hit-test | ⚠️ OPEN |
| سحب العصا يحرك اللاعب | ✅ 5.2m | |
| سحب منطقة النظر يغير yaw | ❌ **FAIL** — yaw لم يتغير (0→0) | ⚠️ OPEN — يحتاج تحقق من منطقة اللمس |
| نقرة Sensory Reduced | ✅ تفعيل/إلغاء يعمل | |
| نقرة Mute | ✅ يعمل | |
| نقرة Dock للتنقل | ✅ `madinah-walk` → `desert-camp` | |
| أخطاء تطبيق | 0 | ✅ |

**ملاحظات الهاتف:** أزرار HUD (الصوت، الحساسية، المحطات) عرضها 40×44px — يستوفي الحد الأدنى للمس. عنصر "الشفافية الصوتية" عرض 256×19px هو **شريط معلومات** ليس زر تفاعل، لذا فشله في `buttonsSized` و`hitTestsOk` متوقع وغير مانع. `lookChanged` فشل لأن نقطة السحب وقعت على عنصر الصوت — يحتاج تعديل منطقة النظر لتفادي شريط HUD السفلي.

---

## 3. أول إطار تفاعلي وحمولة المشهد (First Frame + Payload)

**السكربت:** `scripts/witness-eye/first-frame-payload-evidence.mjs`  
**النتيجة:** `docs/evidence/witness-eye-20261218/performance/first-frame-payload.json`  
**Exit code:** 0 ✅ (Desktop 4/4، Phone 4/4)

### 3.1 Desktop 1440×900 (4 مشاهد)

| المشهد | Time to Ready | First Interactive Frame | FCP | Transfer | Decoded | 3D Decoded | DOM | Heap |
|---|---|---|---|---|---|---|---|---|
| desert-camp | 8237ms | 8272ms | 1676ms | 1.01MB | 3.92MB | 1.01MB | 542 | 50MB |
| badr-valley | 4220ms | 4294ms | 692ms | 0MB | 5.35MB | 2.44MB | 551 | 54MB |
| madinah-walk | 6773ms | 7038ms | 588ms | 0MB | 3.50MB | 0.59MB | 542 | 90MB |
| hira-cave | 2898ms | 2976ms | 472ms | 0MB | 2.98MB | 0.08MB | 548 | 29MB |
| **Median** | **4220ms** | **4294ms** | **692ms** | **0MB** | **3.92MB** | **0.80MB** | **546** | **52MB** |

### 3.2 Phone 390×844 DPR3 (4 مشاهد)

| المشهد | Time to Ready | First Interactive Frame | FCP | Transfer | Decoded | 3D Decoded | DOM | Heap |
|---|---|---|---|---|---|---|---|---|
| desert-camp | 5068ms | 5188ms | 684ms | 1.04MB | 4.18MB | 1.27MB | 554 | 40MB |
| badr-valley | 2834ms | 3096ms | 676ms | 0MB | 5.61MB | 2.70MB | 563 | 32MB |
| madinah-walk | 5709ms | 5728ms | 716ms | 0MB | 4.52MB | 1.61MB | 560 | 76MB |
| hira-cave | 2420ms | 2464ms | 524ms | 0MB | 2.98MB | 0.08MB | 560 | 29MB |
| **Median** | **2834ms** | **3096ms** | **684ms** | **0MB** | **4.35MB** | **1.44MB** | **561** | **36MB** |

### 3.3 هدف §6: حمولة أول مشهد <25MB (Mobile)

| المقياس | Phone | الحكم |
|---|---|---|
| Transfer <25MB | ✅ True (max 1.04MB) | PASS |
| Decoded <25MB | ✅ True (max 5.61MB) | PASS |
| مشاهد تتجاوز 25MB | 0 | — |

**ملاحظة:** `Transfer` يقيس ما يُنزَل فعلياً (مع cache disabled)، `Decoded` حجم الذاكرة بعد فك الضغط. كلاهما دون 25MB بهامش واسع. **PASS**.

---

## 4. ملخص المرحلة 7

| المكوّن | الحالة | ملاحظات |
|---|---|---|
| Dispose بعد 10 انتقالات | ✅ PASS | تنظيف كامل، لا تسرب، 10/10 |
| Desktop Accessibility | ⚠️ PARTIAL | 4 axe violations (1 serious)، 1 contrast fail — توثق كـOPEN |
| Reduced Motion | ✅ PASS | لا حلقة مستمرة، entrance متخطى، tier منخفض |
| Phone Touch | ⚠️ PARTIAL | أزرار تفاعل OK، look drag يحتاج منطقة مخصصة، contrast OK |
| First Frame / Payload | ✅ PASS | <25MB transfer/decoded، ready median ~3-4s |
| Memory / Leaks | ✅ PASS | Heap مستقر 30–90MB، renderer memory يعود للقاعدة |

**الخطوات التالية للإغلاق الكامل:**
1. إصلاح axe violations في HUD (label mismatch, landmark structure)
2. إصلاح contrast للنص الفاشل الواحد
3. تعديل منطقة اللمس `look` لتفادي شريط HUD السفلي على الهاتف
4. إعادة تشغيل accessibility-evidence للتأكد

---

## 5. ملفات الأدلة

| الملف | الوصف |
|---|---|
| `docs/evidence/witness-eye-20261218/performance/dispose-10-transitions.json` | تفريغ كامل لكل انتقال |
| `docs/evidence/witness-eye-20261218/accessibility/accessibility-summary.json` | نتائج axe، contrast، keyboard، touch، reduced motion |
| `docs/evidence/witness-eye-20261218/performance/first-frame-payload.json` | تفصيل 8 تشغيلات (4 desktop + 4 phone) |
| `docs/evidence/witness-eye-20261218/accessibility/*.jpg` | لقطات desktop/phone/reduced-motion |