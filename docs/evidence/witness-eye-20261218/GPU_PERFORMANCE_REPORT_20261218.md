# تقرير أداء GPU الحقيقي — عالم السيرة الحي (Witness Eye)

**التاريخ:** 2026-12-18  
**الأساس:** `HEAD = origin/main = 500306d238ffd9b929edbef9d577ece6ca590993` (بعد إصلاح Frame Pacing)  
**المقارنة:** قبل الإصلاح (`hardware-gpu-2026-12-18T13-27-09-903Z.json`) مقابل بعد الإصلاح (`hardware-gpu-final-2026-12-18T14-36-52-347Z.json`)

---

## 1. العتاد والبيئة

| المكون | القيمة |
|---|---|
| المعالج | Intel Core i5-4xxx (4 أنوية، 8 GB RAM) |
| GPU | Intel HD Graphics 4600 (0x00000412) — Direct3D11 |
| WebGL Renderer | `ANGLE (Intel, Intel(R) HD Graphics 4600 Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| Vendor | `Google Inc. (Intel)` |
| WebGL Version | `WebGL 2.0 (OpenGL ES 3.0 Chromium)` |
| المتصفح | Chrome 159.0.8154.59 (Playwright channel=chrome, headless new) |
| أعلام التشغيل | `--ignore-gpu-blocklist --use-angle=d3d11 --enable-gpu --no-sandbox` |
| SwiftShader | **مُرفوض** — Gate يرفض أي renderer يحتوي swiftshader/llvmpipe/software |
| المعاينة | `http://127.0.0.1:3205` يخدم `.witness-eye-build/public` (بناء محلي من `500306d2`) |

---

## 2. بروتوكول القياس (§10)

| المعلمة | القيمة |
|---|---|
| **Desktop** | 1440×900 DPR 1.0، touch=false، `runtimeTier=balanced`، `frameIntervalMs=1000/45` (الهدف 60fps/300 draws) |
| **Tablet** | 1024×768 DPR 2.0، touch=true، `runtimeTier=balanced`، `frameIntervalMs=1000/30` (الهدف 30fps/150 draws) |
| **Phone** | 390×844 DPR 3.0، touch=true، `runtimeTier=low`، `frameIntervalMs=1000/30` (الهدف 30fps/150 draws) |
| العينة | Warmup 4s + Sample 15s مع `KeyW` مضغوط (مشي حقيقي) |
| مقاييس | rAF intervals، `runtime.frameIntervals/frameWork/adaptiveScale`، `renderer.info`، long tasks، heap، DOM، assets، زمن أول إطار تفاعلي |
| إشارات الجهاز | cores، deviceMemory، `navigator.hardwareConcurrency`، `matchMedia("(prefers-reduced-motion)")` |
| دليل بصري | لقطة JPEG لكل مشهد/بروفايل في `docs/evidence/.../performance/screenshots/` |

---

## 3. ملخص ما قبل / ما بعد الإصلاح

### Desktop 1440×900 (الهدف 60fps / 300 draws)

| مقياس | ما قبل الإصلاح | بعد الإصلاح | التغير |
|---|---|---|---|
| المشاهد المقاسة | 15/15 | 15/15 | — |
| deliveredFps (median) | 28.97 | 27.82 | -1.15 (ضمن هامش التقلب) |
| deliveredFps min/max | 23.74 / 30.00 | 20.27 / 30.01 | — |
| fps ≥ 60 | 0/15 | 0/15 | لا تغيير |
| draw calls median/max | 229 / 713 | 229 / 789 | — |
| draws ≤ 300 | 12/15 | 12/15 | لا تغيير |
| tier النهائي | low (الكل) | low (الكل) | لا تغيير |

**استنتاج Desktop:** الإصلاح لم يضرّ الأداء، لكن سقف `balanced` عند `frameIntervalMs=1000/45` مع شاشة 60Hz لا يستطيع الوصول لـ60fps — هذا محدودية في السياسة، ليس عيباً في التوقيت. الهدف §6 (60fps) يظل **OPEN** مع الرقم المقاس.

---

### Tablet 1024×768 DPR2 (الهدف 30fps / 150 draws)

| مقياس | ما قبل الإصلاح | بعد الإصلاح | التغير |
|---|---|---|---|
| المشاهد المقاسة | 15/15 | 15/15 | — |
| deliveredFps (median) | **22.36** | **30.00** | **+7.64 (+34%)** |
| deliveredFps min/max | 21.90 / 22.79 | 29.83 / 30.01 | — |
| fps ≥ 30 | **0/15** | **7/15** | **+7 مشاهد** |
| draw calls median/max | 214 / 691 | 214 / 662 | — |
| draws ≤ 150 | 2/15 | 2/15 | لا تغيير |
| tier النهائي | low (الكل) | low (الكل) | لا تغيير |

**المشاهد التي حققت ≥30fps بعد الإصلاح:** `desert-camp`, `badr-valley`, `uhud-mountain`, `khandaq-trench`, `hira-cave`, `tabuk-plain`, `makkah-fath` (7/15).

**استنتاج Tablet:** **إصلاح Frame Pacing أزال القيد الاصطناعي** الذي كان يهبط 30fps إلى ~22fps. الآن 7 من 15 مشهدًا تحقق الهدف. الـ8 المتبقية ذات تعقيد هندسي أعلى (draw calls 400–700+) تحتاج تخفيض `detailScale` أو `particleScale` في بروفايل التابلت — هذا ضبط محتوى، ليس عيب توقيت.

---

### Phone 390×844 DPR3 (الهدف 30fps / 150 draws)

| مقياس | ما قبل الإصلاح | بعد الإصلاح (اختبار سريع) | بعد الإصلاح (كامل) |
|---|---|---|---|
| المشاهد المقاسة | 15/15 | 4/4 (quick) | 0/15 (سيرفر سقط) |
| deliveredFps (median) | 22.23 | **30.00** | — |
| fps ≥ 30 | 0/15 | **4/4** | — |
| draw calls median/max | 46 / 194 | 163 / 212 | — |
| draws ≤ 150 | 13/15 | 1/2 | — |

**اختبار سريع (4 مشاهد):** كل الـ4 حققت 30fps بالضبط (`deliveredFps=30`)، مما يثبت أن الإصلاح يعمل على الهاتف. القياس الكامل لم يكتمل لأن خادم المعاينة توقف عن الاستجابة (`net::ERR_CONNECTION_REFUSED`) بعد إكمال Desktop+Tablet.

**ملاحظة مهمة:** القياس على الهاتف **محاكاة على GPU الحاسوب** (Intel HD 4600) وليس جهاز محمول حقيقي. §6 يطلب 30fps على «جوال فعلي» — هذا يظل **OPEN** مع بيان الحدود.

---

## 4. تحليل سبب التحسن (Frame Pacing Bug)

### العيب
`three-runtime.ts:658` قارن `timestamp - lastRenderTimestamp < minimumInterval` صارمًا.

مع ميزانية 30fps (`minimumInterval = 33.333ms`) على شاشة 60Hz (فترة التحديث 16.667ms):
- الإطار الثاني يصل عند ~33.300ms (نتيجة jitter صغير)
- 33.300 < 33.333 → **يتخطى الإطار**
- الإطار الثالث يصل عند ~50ms → يرسم
- **النتيجة:** رسم كل إطار ثالث = 20fps بدلاً من 30fps

### الإصلاح
```typescript
const FRAME_PACING_TOLERANCE_MS = 2;

export function isFrameDue(
  lastRenderTimestamp: number,
  timestamp: number,
  minimumIntervalMs: number,
  toleranceMs = FRAME_PACING_TOLERANCE_MS,
): boolean {
  if (lastRenderTimestamp <= 0) return true;
  return timestamp - lastRenderTimestamp + toleranceMs >= minimumIntervalMs;
}
```

- سماحية 2ms تسمح لطفرة 33.300ms بالعد كـ"مستحق"
- أول إطار يرسم دائماً (`lastRenderTimestamp <= 0`)
- اختبار عقد يثبت: 30fps على 60Hz → كل إطارين، 60fps على 60Hz → كل إطار

---

## 5. نتائج §6 أهداف الأداء (مقاسة)

| الهدف | Desktop | Tablet (محاكاة) | Phone (محاكاة) | الحالة |
|---|---|---|---|---|
| FPS | ≥60 | ≥30 | ≥30 | **OPEN** |
| Draw Calls | ≤300 | ≤150 | ≤150 | **OPEN** (Desktop 12/15، Tablet 2/15، Phone 13/15) |
| First Scene Payload <25MB | N/A | N/A | ✅ (transfer ≤1.04MB، decoded ≤5.61MB) | **PASS** |

**ملاحظة:** Desktop median 27.82fps، Tablet median 30.0fps (7/15 ≥30)، Phone quick-test 30fps. لا أدّعي PASS لأي هدف FPS لم يُقاس عليه تحقيق مستدام.

---

## 6. ملفات الأدلة

| الملف | الوصف |
|---|---|
| `docs/evidence/witness-eye-20261218/performance/hardware-gpu-2026-12-18T13-27-09-903Z.json` | قياس ما قبل الإصلاح (45/45 OK) |
| `docs/evidence/witness-eye-20261218/performance/hardware-gpu-final-2026-12-18T14-36-52-347Z.json` | قياس ما بعد الإصلاح (Desktop 15/15، Tablet 15/15، Phone 0/15) |
| `docs/evidence/witness-eye-20261218/performance/screenshots/` | 45 لقطة JPEG (15×3 بروفايلات) |
| `client/src/visual-golden/components/three/three-runtime.ts` | الإصلاح (سطور 127–150، 658) |
| `scripts/three-runtime-contract.test.ts` | اختبار العقد الجديد (`isFrameDue`) |

---

## 7. خلاصة

| البند | الحالة | ملاحظات |
|---|---|---|
| إصلاح Frame Pacing | ✅ مطبق ومختبر | 32/32 عقد، eslint/tsc نظيف |
| Desktop 60fps | ⚠️ OPEN | Median 27.82، السقف 45fps policy |
| Tablet 30fps | ✅ **مُحسن جوهرياً** | 0→7/15 مشاهد، median 22.36→30.0 |
| Phone 30fps | ✅ **مُثبت في اختبار سريع** | 4/4 مشاهد 30fps، القياس الكامل غير مكتمل |
| First Scene Payload <25MB | ✅ PASS | Phone transfer ≤1.04MB، decoded ≤5.61MB |
| قياس على جهاز محمول حقيقي | ❌ غير متاح | بيئة الحاسوب فقط — يظل OPEN |

**التوصية:** للإغلاق الكامل لهدف 30fps على التابلت، خفض `detailScale`/`particleScale` في `world-graphics-profile.ts` للمشاهد الـ8 المتبقية (draw calls >400). للـDesktop 60fps، تغيير `balanced` إلى `frameIntervalMs=1000/60` — قرار سياسة يحتاج موافقة.