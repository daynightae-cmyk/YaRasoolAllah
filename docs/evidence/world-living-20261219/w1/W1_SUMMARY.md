# W1 — GLB Inventory Integration + Manifest/Ledger + LOD + ظهور الأصول

**التاريخ:** 2026-12-19 · **الوحدة:** W1 (Agent A — LIVING SEERAH / 3D WORLD) · **PR:** #186 · **الفرع:** `world/w1-20261219`
**SHA الأساس:** `766a3adb9d4e464b5355e0073a47feae21512f7a` (main قبل الوحدة)

---

## 1) الجرد الفعلي بـ SHA-256 — تم

`scripts/witness-eye/inventory-living-world.ts` يمسح كل GLB على القرص (37 ملفًا = 35 مشحون + نسختا `incoming/_sanitized/` المصنّفتان staging copies موثقتان) ويحسب SHA-256 + bytes + تحليل container لكل ملف، ويقابل ثلاثيًا: **manifest ↔ ledger ↔ disk** (hash/bytes/path/scenes).

**الدليل:** `inventory.json` — 35 أصلًا، **صفر انحراف** (hashDrift=0، bytesDrift=0، ledgerDrift=0، missingFiles=0، unknownFiles=0)، `sourceSha` و`capturedAt` مسجلان. الاختبار `scripts/world-asset-inventory.test.ts` يفرض التزامن في CI.

## 2) TECH_VALID / VISUAL_FIT منفصلين — تم

لكل أصل حكمان مستقلان بأدلة مؤرخة لكل منهما:
- **TECH_VALID:** magic/version/JSON chunk/BIN chunk كامل/إحصاء المثلثات/ الامتدادات المسموحة/حدود finiten/**مشية container مطابقة لحرفية three.js (`GLTFBinaryExtension`)**/تطابق manifest/تطابق ledger.
- **VISUAL_FIT:** من تدقيق 20261216 (`visual.json` + لقطات ثلاث زوايا لكل GLB)، أو عقد P0-08 لـ7 أصول staging، أو دليل بناء `kaaba-derivative-build.json` للكعبة.

**النتيجة:** 34/35 `TECH_VALID` + `VISUAL_FIT`؛ الأصل الواحد غير الصالح: `horse-trot` (انظر §5). لا يُحسب سجل Manifest استخدامًا — الاستخدام = placement حقيقي + تحميل runtime + ظهور بصري.

## 3) تعيين مشهد + إزالة تلوث PR#177 — تم

- **الاكتشاف:** دمجه PR#177 (`861df873`) لصق كتلة `lp-fath` المكوّنة من 13 مدخلًا (ومعها `kaaba-sanctuary`) في **12 مشهدًا** besides `SCENE_MAKKAH_FATH` — تناقض صريح مع manifest وREADME والاختبارات (الكعبة مخصصة `makkah-fath` فقط).
- **الإصلاح:** حُذفت الكتلة من المشاهد الـ12 (240 سطرًا)، وبقيت في `makkah-fath` فقط. اختبار عقدي يمنع عودتها: `keeps kaaba-sanctuary runtime-scoped to makkah-fath only`.
- **52 placement جديدًا** لـ17 أصلًا كانت توجد كإعلانات manifest/types فقط بلا أي مشهد يحمّلها قط. كل موضع مُتحقَّق منه (QA: 0 مخالفات) ضد الطرق والمخارج والتفاعلات والمعالم والأصول والحدود — والقواعد نفسها مفروضة باختبار عقدي.
- **مصفوفة التعيين:** 135 زوجًا معلنًا = 110 موضعًا + 22 تنتظر وحداتها (badr→W8، بيوت مكة→W3/W4/W6/W9، hira mud-house→تخطٍّ بملاءمة تاريخية، جبال uhud→W8) + 3 أزواج `horse-trot` معزولة. كل زوج غير موضع يملك سببًا ومالكًا في المصفوفة.
- **سجل الاستخدام الفعلي:** أُضيف `makkah-fath` لـ scenes المعلنَة لخمسة حيوانات سوق الفتح التي يستخدمها كتلة fath المؤلَّفة أصلًا (arabian-horse، camel-dromedary، donkey، goat، sheep) في manifest **و** ledger بلا أي انحراف hash/bytes/triangles.
- **hira-cave:** تفاصيل صخرية طبيعية فقط (اختبار عقدي: `rock-singular/mountain-terrain/rugged-mountain` — لا structures ولا رموز ولا تلميحات ضوئية/كاميرية؛ حراسة منع تجسيد النبي ﷺ باقية ويقوى).

## 4) LOD — تم

`living-prop-lod.ts` (module نقي بلا تبعيات) + توصيل في `WorldLivingProps.ts` و`LivingSeerahWorld.tsx`:
- حل pure: `resolveLivingPropLod(distance, tier)` → `{visible, castShadow}` بعتبات مسافة لكل tier (low: 90/45m، balanced: 110/60m، high: 140/80m) تعيد تقييم كل 0.25s.
- tiers الـmanifest (`lod: [full, mobile]`) مخطَّطة على graphics profile: full=high/balanced، mobile=low.
- أمان: لا يُخفي أبدًا أصلًا عند الكاميرا أو على مسافة non-finite؛ بلا camera provider لا culling (سلوك التحميل لم يتغير).
- 4 اختبارات عقدية: ترتيب العتبات، العتبات الحدّية، monotonicity، السلامة near-zero.

## 5) عيبان runtime حقيقيان كشفهما probe الو W1 — تم التعامل معهما بالأدلة

### 5أ) `horse-trot` (GLB-028) — عزل runtime
- header الـGLB يعلن 299,744 بايت مقابل 299,580 فعلية (**فائض 164 بايت**)؛ مشية three.js الحرفية تخرج عن حدود DataView → `RangeError`. الأصل **لم يكن له أي placement قبل W1** لذلك كان العيب غير مرئي.
- الإجراء: سحب الـ3 placements مع تعليقات موثقة، الملف يبقى hash-pinned وخاملًا (لا يُجلب أبدًا)، `TECH_INVALID` في الجرد بينما `VISUAL_FIT` يبقى `PASS` (تدقيق ديسمبر مستقل — هذا هو فصل الأحكام عمليًا).
- الحل الموثَّق: `horse-trot-runtime-defect.json` يثبت أن ترقيع 4 بايت في نسخة (299,744→299,580) يجعل الـcontainer سليمًا (walk ينجح، leftover=0) — **لكن تطبيقه على الملف المشحون يغيّر SHA-256 المطلوب إعادة تثبيتها ⇒ قرار المالك**: (A) إعادة تصدير من المصدر، (B) ترقيع معتمد + إعادة تثبيت، (C) عزل دائم.

### 5ب) تلوث بوابة التحميل في `services/world-assets.ts`
- `Promise.race(inFlight)` كان يقذف رفض شقيق واحد (horse-trot) إلى التحميلات **الطابورة غير المرتبطة** — ففشلت 3 أصول سليمة (`rock-singular`, `rugged-mountain`, `stone-piles`) بنفس خطأ horse-trot **دون أن تُجلب من الشبكة إطلاقًا** (6 استجابات HTTP لـ9 طلبات).
- الإصلاح: `gateConcurrent` يسابق "settled shadows" فلا يرث رفضًا من أشقائه + اختبار عقدية (`lets queued loads run when a sibling load rejects`). بعد الإصلاح: المشهدة الثلاثة تُجلب وتظهر (200 + instance + inFrame).

## 6) إعادة فحص GLB-048 — تم (الدليل والحل)

`glb-048-recheck.json`: النسختان المخزنتان (الأصل عند المالك + نسخة الحجر الفني) تطابقان SHA المصفوفة `5f6375aa…`؛ الـcontainer يعلن **85,662,272** بايت مقابل **1,940,936** فعلية (مفقود 83,721,336 = 97.7%)؛ JSON chunk سليم (2,016B) لكن BIN مبتور؛ **3 من 4 accessors و7 من 7 bufferViews غير قابلة للقراءة**؛ الإصلاح على نسخة غير ممكن (لا bytes موجودة للترقيع). الحكم: `TECH_INVALID_QUARANTINED`. **الحل:** إعادة تصدير من المصدر (B-07) ثم خط معالجة كامل؛ الحجر باقٍ ولا يُشحن أبدًا (حراستان: `witness-eye-world.test.ts` + `world-asset-inventory.test.ts`).

## 7) إثبات الظهور البصري — تم

`w1-asset-appearance-probe.mjs` (Playwright، Chrome headless، dev server `127.0.0.1:3205`) — تشغيل كامل ناجح:

| المقياس | النتيجة |
| --- | --- |
| المشاهد | **15/15 ok** |
| تحميل الأصول | **15/15 `propsFullyLoaded`** (failed=0 في كل مشهد) |
| ظهور W1 | **52/52 appeared in frame** (instance في scene graph + NDC داخل الإطار + HTTP 200) |
| HTTP | **52/52 GLB = 200** |
| أصول مغطاة | **18/18 `appearedEverywhere`** |
| أخطاء console/page/network | **0** |
| لقطات | **70 PNG** (15 overview + 52 placement + 3 phone: desert-camp/makkah-fath/hira-cave) |

طريقة الإثبات لكل placement: teleport كاميرا إلى vantage محسوب (بين الأصل ومركز المشهد، بمسافة ≥ 0.95×الارتفاع) → فحص وجود instance باسم `living-prop-<id>` في `world-living-props` → إسقاط إحداثياته NDC عبر `getCamera()` → لقطة. التقارير: `load-probe-w1.json`، `population-report.json`، `asset-usage-report.json`.

## 8) اختبارات — كلها خضراء (exit codes حقيقية)

| الأمر | النتيجة |
| --- | --- |
| `npm run check` (tsc) | exit 0 |
| `npm run lint` | exit 0 |
| `world-assets + world-asset-ledger + world-asset-inventory` | **37/37 pass** |
| `npm run test:witness-eye` | 48/48 |
| `npm run test:seerah:manifest` | 5/5 |
| `npm run test:seerah:universe` | 28/28 |
| `npm run test:seerah:render-quality` | 11/11 |
| `npm run test:seerah:crowd` | 20/20 |
| `npm run test:seerah:governance` | 15/15 |
| `npm run validate:assets` | 35 candidates / 0 blocked / 0 errors |
| `node scripts/seerah-universe-tour.mjs` (dev server) | **15/15 checks، 0 أخطاء** |
| CI على `bad4fc41` | quality ✅ 6m37s · tour ✅ 11m52s · verify ✅ 3m4s · verify-public-contracts ✅ · Vercel ✅ |

## 9) ما لم يتغير (الالتزامات)

- لا تصوير/رمزية للنبي ﷺ — الحارس أقوى (hira-cave natural-only + kaaba scoping + NO_PROPHET_DEPICTION في كل فحص جرد).
- لا مساس بمحتوى شرعي موثق؛ تغييرات عرض فقط.
- لا تغيير في Routing/IA/Backend/APIs/DB/Auth.
- لا حذف مدمر؛ لا تعديل على أصول hash-pinned (مرشح horse-trot على **نسخة** فقط).
- `artifacts/preview/`بقى untracked عمدًا؛ لم تُمس Preview (PID 9304) ولا GLB viewer (PID 9584).

## 10) قرار مطلوب من المالك

`horse-trot`: (A) إعادة تصدير من المصدر، (B) ترقيع 4 بايت معتمد + إعادة تثبيت SHA في manifest/ledger، (C) عزل دائم. حتى القرار: الأصل معزول وخامل (صفر placements، صفر تحميل).
