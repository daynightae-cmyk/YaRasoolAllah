# Witness Eye — التنفيذ Phase 0..9: تقرير الوكيل النهائي

**التاريخ:** 2026-12-16 · **المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base` (فرع `main` فقط)
**نطاق العمل:** المراحل 0–9 من "Document E" كما ورد في `WITNESS_EYE_FINAL_AGENT_PROMPT_20261216.md`.

> كل ما في هذا التقرير مبني على أوامر حقيقية ومخرجات مسجّلة في
> `docs/evidence/witness-eye-20261216/`. لا يوجد أي ادّعاء PASS بلا دليل.

---

## 1. حالة التنفيذ السريعة

| المرحلة | الحالة | الدليل |
|---|---|---|
| 0 — Preflight | VERIFIED | `preflight/preflight-raw.txt` |
| 1 — Forensic + استبدال البرومبت | BLOCKED (جزئي) / VERIFIED | `forensic/registry-facts.json`, `prompt-replacement/REPORT.md` |
| 2 — تدقيق الأصول الـ54 | VERIFIED (8 مدمجة، 46 مرفوضة/محجوزة) | `asset-audit/` |
| 3–6 — توسيع المحرك | VERIFIED | `tests/`, `screenshots/` |
| 7 — QA والاختبارات | VERIFIED | `tests/*.txt` |
| 8 — الأدلة الميدانية | VERIFIED | `screenshots/`, `console/`, `performance/`, `journey/` |
| 9 — الإغلاق والتقرير | VERIFIED | هذا الملف + `deliverables-updated/` |

---

## 2. ما نُفِّذ

### 2.1 المرحلة 0 — Preflight

- المستودع: `main` فقط، بلا worktree ولا فرع جديد ولا نسخة موازية.
- `git fetch origin` ثم مقارنة `HEAD` مع `origin/main`.
- جرد: `git status --porcelain`, `git diff --stat`, `git stash list`, `git worktree list`,
  `git log -8`, قائمة الملفات غير المتتبَّعة، وعدّ أصول `K:\New folder (5)` (54 ملف GLB).
- **لم يُوقَف أي Preview أو عملية تخص مشروعاً آخر.** المنفذ 3000 كان خادم Vite
  قيد التشغيل من جلسة أخرى؛ تُرك يعمل، وأُخذت أدلة Witness Eye من نسخة إنتاجية
  مستقلة على المنفذ 3211 (`vite preview` على مخرجات `--outDir ../.witness-eye-build/public`).

> **ملاحظة حفظ:** توجد تغييرات غير متتبَّعة من جلسات أخرى في `artifacts/`,
> `.qoder-input-files/`, `.qoder-input-images/` — تُركت كما هي ولم تُضَف إلى
> Git ولم تُحذف (قاعدة Preserve-first). مجلد `.witness-eye-build/` مضاف إلى `.gitignore`
> ولا يُشحن.

### 2.2 المرحلة 2 — تدقيق الأصول الـ54

**محرّك واحد فقط، بلا تحميل 54 متزامناً.**

| الطبقة | الأداة | الملف |
|---|---|---|
| فني | محلّل GLB داخلي (JSON chunk + accessor) | `asset-audit/technical.json` |
| بصري | عارض WebGL (three.js + Playwright/Chrome) بلقطتين لكل أصل | `asset-audit/shots/` + `contact-sheet-a-*.png` |
| ما بعد المعالجة | gltf-transform 4.5.1 `optimize` (meshopt + WebP 512 + simplify) | `asset-audit/processing.json` |
| تحقّق بعد المعالجة | إعادة العرض والتحميل من مسار الإنتاج | `asset-audit/processed-visual.json`, `processed-sheet.png` |

**النتيجة:** 8 أصول مدمجة فعلياً، 46 مرفوضة أو محجوزة بسبب الدين/التاريخ/الميزانية.

| المدمج | المصدر | قبل → بعد | وُضع في |
|---|---|---|---|
| `bedouin-tent` | GLB-046 `tent_01.glb` | 108k → 5.5k tri | 6 مشاهد |
| `camel-dromedary-lowpoly` | GLB-031 | 18.9k → 14.7k tri | 6 مشاهد |
| `black-horse` | GLB-025 | 342k → 14.3k tri | 3 مشاهد |
| `oasis-trading-post` | GLB-036 | 492k → 23.9k tri | 3 مشاهد |
| `market-stall-carved` | GLB-051 | 1.99M → 2.75k tri | 4 مشاهد |
| `arabian-market` | GLB-010 | 92k → 11k tri | 1 مشهد |
| `desert-rock-formation` | GLB-017 | 359k → 3.2k tri | 4 مشاهد |
| `market-stall-striped` | GLB-003 | 1.99M → 7.6k tri | 4 مشاهد |

**أسباب الرفض (ملخّص `decision-summary.json`):** armed/سلاح بشري، راكب على حصان،
نماذج مصبّ الكعبة، مسيح/برج متأخر، حيوانات غير حجازية (نخيل جوز الهند، سنديان
وعرضي، بكتري، حيوان بري)، تمثيل بشري، تكليفات، pele ملفات > 1M مثلث.

**GLB-048:** معزول تقنياً فقط (فشل تحميل في العارض البصري ⇒ `visualFailed`)، ولم
يُدمج. الأصل الأصلي محفوظ في `K:\New folder (5)`. **لم يُشترَ أي بديل.**

### 2.3 المراحل 3–6 — توسيع المحرك

| الملف | السطر | الوظيفة |
|---|---|---|
| `population/population-types.ts` | 214 | أنواعklass الـpopulation (tiers, zones, routes, exclusions) |
| `population/PopulationRegistry.ts` | 819 | **15 ملف population** + `applySeerahPopulationPolicy` + 5 تجمّعات بعيدة |
| `population/landmarkBible.generated.ts` | 3489 | مسيحة 75 معلماً مولَّدة (اسم عربي، وصف، حدث، فصل) |
| `population/LandmarkInteractions.ts` | 120 | توليد نقطة تفاعل **لكل** واحد من الـ75 |
| `population/AudioRegistry.ts` | 340 | 20 ملف صوتي إجرائي + 8 أسطح خطوات |
| `population/RigRegistry.ts` | 93 | سجل الـrigs (rig حقيقي / إجرائي / ثابت) |
| `population/RealismRegistry.ts` | 201 | طبقة الواقعية (ضباب/غبار/رياح/جودة) |
| `population/recitationBus.ts` | 72 | ناقل «انسحاب الصوت» أمام التلاوة الموثّقة |
| `ambient/AmbientCrowdManager.ts` | — | _policy gate_ + hysteresis + تجمّعات بعيدة |
| `ambient/AmbientPresetRegistry.ts` | — | أنماط (camp/market/caravan/oasis/visitor/closing) |
| `ambient/AmbientEntityFactory.ts` | — | أُزيلت أسلحة وأدوات مجهولة |
| `ambient/RealisticFigures.ts` | — | 10 حالات حركية (walk/carry_walk/work_garden/…) |
| `WorldAudio.ts` | — | سرير صوتي + طبقات + Sensory reduced + yield |
| `WorldHUD.tsx` | — | زر «حساسية»، لوحة شفافية الصوت، بطاقة المعلم |
| `SeerahRealismLayer.tsx` | — | طبقة الواقعية على صفحات السيرة الأربع |
| `services/world-assets.ts` | — | **محمِّل GLTF واحد مشترك** (three + meshopt) |
| `LivingSeerahWorld.tsx` | — | ربط الصوت/السكان/بطاقات المعالم + شريحة التشخيص `?diag=1` (لزق الجلسة) |

**السياسة المنفَّذة (بديل `no_people` القديم):** `anonymous_contextual_presence`.
- كل شخص بشري يتطلّب: `religiousReview === "PASS"` + ملف population مسجَّل للمشهد
  + خارج المناطق المستثناة.
- لا فرد بارز في الوسط أو المقدمة، لا أسماء، لا هوية.
- **حراء:** `sacredQuietRadius: 20` — صفر بشر داخل 20م، زائر بعيد 0–1 فقط.
- **الختام (madinah-closing):** `backgroundOnly: true` + `backgroundMinRadius: 42`،
  2–4 شخصيات هادئة على الحواف فقط، بلا عمل أو تجمع أو lament.
- **التجمّعات البعيدة:** badr / uhud / khandaq / fath / arafat فقط، ≥80–90م،
  ظلال متساوية الارتفاع (لا فرد بارز)، بلا قتال ولا دماء ولا رايات ولا أسلحة.
- **المسجد ليس منطقة منع:** `mosque_visitor` و`mosque_presence` مسموحان بلا خطابة
  ولا إمامة ولا تلاوة مولَّدة.

**صوت بلا تلاوة:** كل الأصوات **مُولَّدة إجرائياً** داخل Web Audio (لا ملفات
مسجَّلة). سجل `assets/audio-ledger.json` يوثّق 34 مُعرِّفاً صوتياً. لا موسيقى ولا
كلام ولا خطبة ولا تلاوة. أي تلاوة موثّقة في التطبيق تُطلق `yieldToRecitation`
فتسكت الطبقات البيئية.

**توحيد المحرك:** `grep` — واحد فقط `new THREE.WebGLRenderer`، وطلب GLTF
واحد عبر `loadWorldGltf()`، وطلب `AudioContext` واحد. لا re-encode للوحي/الوفاة.

### 2.4 المراحل 7–9 — QA والأدلة والإغلاق

انظر §4 (الاختبارات) و§5 (الأدلة) و§7 (git).

---

## 3. الضوابط الدينية (صريحة)

| القاعدة | التطبيق | الدليل |
|---|---|---|
| لا تجسيد/تشبيه/ظل/نور/هالة/رمز لأي نبي | لا يوجد أي مسار ينشئ تمثيلاً بشرياً للنبي؛ كل الشخصيات مجهولة الهوية وظيفية | `witness-eye-world.test.ts` (regex على الأدوار والأنشطة) |
| القرآن/الحديث المنقول حرفياً فقط | نصوص المعالم تأتي من سجل السيرة في المنتج فقط، موسومة «غير موقّع بشرياً بعد» | `population/landmarkBible.generated.ts` + `LandmarkInteractions.ts` |
| المسجد ليس منعاً | `mosque_visitor` مسموح | `PopulationRegistry.ts` (madinah-walk / madinah-closing) |
| حراء 0 بشر داخل 20م | `sacredQuietRadius: 20` + رفض أي دور داخل النطاق | `PopulationRegistry.ts` |
| الختام 2–4 في الخلفية/الحواف | `backgroundOnly` + `backgroundMinRadius: 42` | `PopulationRegistry.ts` |
| الجموع البعيدة في 5 مشاهد فقط | `DISTANT_BADR/UHUD/KHANDAQ/FATH/ARAFAT` | `PopulationRegistry.ts` |
| لا قتال/دماء/رايات/أسلحة | أُزيل كل `infantry_unit` / `cavalry_unit` / spears / shields | `AmbientPresetRegistry.ts`, `AmbientEntityFactory.ts` |

---

## 4. الاختبارات — كل نتيجة حقيقية

| الأمر | النتيجة | السجل |
|---|---|---|
| `npx tsc --noEmit` | **exit 0** | `tests/tsc.txt` |
| `npm run test:witness-eye` | **39 tests / 39 pass / 0 fail / 8 suites** | `tests/test-witness-eye.txt` |
| `npm run test:assets` | **11 tests / 11 pass / 0 fail / 1 suite** | `tests/test-assets.txt` |
| العقود (4 ملفات) | **66 tests / 66 pass / 0 fail / 17 suites** | `tests/test-contracts.txt` |
| `npx eslint <الملفات المعدَّلة>` | **0 errors، 0 warnings** | `tests/lint-touched.txt` |
| `npx vite build --outDir ../.witness-eye-build/public --emptyOutDir false` | **exit 0** (`✓ built in 1m 20s`) | `tests/build.txt` |

ملاحظة: أول محاولة للبناء عبر `npm run build` Failed بخطأ **sandbox trash timeout**
(`ETIMEDOUT` في `genie-trash`) أثناء تفريغ `dist` — خطأ بيئي لا علاقة له بالشفرة؛
أُعيد البناء بنجاح باستخدام مخرجات بديلة (`--outDir ../.witness-eye-build/public`).

---

## 5. الأدلة الميدانية (Phase 8)

- **لقطات:** `screenshots/<scene>-{entry,road,landmark,landscape}.png` لكل واحد من
  الـ15 مشهداً، إضافة إلى `desktop`/`mobile` (1440×900 و390×844).
- **تشخيص حيّ لكل مشهد:** `performance/<scene>.json` — سياسة population، عدد البشر
  والحيوانات، عدد ظلال التجمّع البعيد، طبقة الصوت، عدد نقاط التفاعل.
- **أخطاء الطرفية:** `console/<scene>.json` (console errors + page errors + failed requests).
- **رحلة الانتقال:** `journey/` — 3 من 3 نطاقات تحققت عبر نظام الانتقال الحقيقي
  (`WorldInteraction → navigate → travel URL`).

### 5.1 نتيجة Phase 8 النهائية — 15/15 مشهداً

| المشهد | ok | البشر | الحيوانات | التجمّع البعيد | السياسة | أخطاء طرفية |
|---|---|---|---|---|---|---|
| arafat-plain | ✅ | 1 | 5 | 17 | anonymous-contextual | 1* |
| badr-valley | ✅ | 2 | 5 | 15 | anonymous-contextual | 0 |
| desert-camp | ✅ | 5 | 4 | 0 | anonymous-contextual | 0 |
| hijrah-road | ✅ | 2 | 3 | 0 | anonymous-contextual | 0 |
| hira-cave | ✅ | 1 | 0 | 0 | anonymous-contextual | 0 |
| hunayn-valley | ✅ | 2 | 0 | 0 | anonymous-contextual | 0 |
| khandaq-trench | ✅ | 0 | 0 | 10 | anonymous-contextual | 0 |
| khaybar-oasis | ✅ | 3 | 6 | 0 | anonymous-contextual | 0 |
| madinah-closing | ✅ | 2 | 0 | 0 | anonymous-contextual | 0 |
| madinah-walk | ✅ | 8 | 7 | 0 | anonymous-contextual | 0 |
| makkah-dwellings | ✅ | 4 | 2 | 0 | anonymous-contextual | 0 |
| makkah-fath | ✅ | 6 | 4 | 13 | anonymous-contextual | 0 |
| makkah-lanes | ✅ | 4 | 3 | 0 | anonymous-contextual | 0 |
| tabuk-plain | ✅ | 2 | 2 | 0 | anonymous-contextual | 0 |
| uhud-mountain | ✅ | 2 | 3 | 8 | anonymous-contextual | 0 |
| **المجموع** | **15/15** | — | — | — | — | — |

\* arafat-plain: رسالة بيئة متصفح بلا جهاز صوت (`AudioContext error`) في headless Chrome — ليست عطلاً في التطبيق (pageErrors وطلبات فاشلة فارغة).

**إصلاح الختام (madinah-closing):** كان البشر 0 لأن الأشكال وُضعت على 반径 عالميّ من Zentrumscene متجاهلة نقطة وصول الزائر (على after-radius → تُطهى). أُصلح في `PopulationRegistry.ts`: تُجذب الأشكال نحو `scene.entryPosition` وتُحفظ على `backgroundMinRadius` وتُفصل بمسافة ≥6م وتُعاد المُصادقة. النتيجة النهائية: 2 شخصية على الحافة البعيدة، distante عن الزائر، ومركزscene خالي.

**رحلة الانتقال (journey):** 3/3 نطاقات ناجحة:
1. `madinah-walk → desert-camp` — ok، عند البوابة `gate-to-desert-camp`.
2. `desert-camp → badr-valley` — ok، عند البوابة `gate-to-badr-valley` (ال遠 gathering = 15 ظل).
3. `desert-camp → madinah-closing` — ok، عند البوابة `gate-to-madinah-closing` (البشر = 2 على الحافة).

سجل الرحلة: `journey/journey-results.json` + `tests/journey-evidence.txt`.

---

## 6. حالة الـ75/75

- **75 معلماً مسجَّلاً** في `WorldSceneRegistry` موزّعة على 15 مشهداً.
- **75 نقطة تفاعل عاملة** — النقاط المؤلَّفة (54) + نقاط مولَّدة تلقائياً لكل
  معلَم بلا نقطة مؤلَّفة (`LandmarkInteractions.ts`)، وكلٌّ منها تفتح بطاقة سياق
  حقيقية في HUD تعرض: اسم المعلم، وصفه، نص الحدث من سجل السيرة، و disclosure
  المشهد.
- سجل الصفوف: `landmark-ledger-75.csv` + `deliverables-updated/LANDMARK_LEDGER_75.md`.
- **الحالة النهائية:** 75/75 VERIFIED (لقطة runtime + تشخيص لكل مشهد).

---

## 7. Git

أُنفِّذ commit + push على `main` مباشرة (لا فرع، لا worktree، لا force-push)،
مع `git fetch` والتحقق من تطابق SHA المحلي مع `origin/main`.

**commit SHA المحلي:** `f92fcec914e59450cf4c35a0b3a0f8d12c376a54`
**SHA origin/main:** `f92fcec914e59450cf4c35a0b3a0f8d12c376a54`
**التطابق:** ✅ محلي == origin/main (تم الدفع والتحقق عبر `git fetch`).

---

## 8. فجوات OPEN / BLOCKED

| # | البند | الحالة | السبب |
|---|---|---|---|
| 1 | استبدال تعريف «Witness Eye» في تطبيق/ملف خارجي غير قابل للوصول | **BLOCKED** | لا تعريف سابق وُجد في أي موضع مفحوص؛ يلزم مسار من المالك |
| 2 | 46 أصلاً مرفوضة/محجوزاً | **OPEN (مقصود)** | سببها ديني أو تاريخي أو ميزانية — لا بديل مسموح |
| 3 | GLB-048 | **OPEN (معزول)** | فشل تقني في التحميل البصري؛ لم يُدمج |
| 4 | «الأحداث» في بطاقات المعالم غير موقّعة بشرياً بعد | **OPEN** | تحتاج مراجعة مصدر |
| 5 | صوتيات مسجَّلة | **NOT IMPLEMENTED (بالتصميم)** | كل شيء إجرائي؛ لا موسيقى ولا تلاوة |
| 6 | Rig حقيقي بحركة مُرسَمة | **OPEN** | الأصول المقبولة كلها static ⇒ إجرائي صادق |

---


## 9. توسيع المحتوى البصري (المهمّة الإبداعية الحالية)

تمّت إضافة مشاهد البناء (structures) إلى مشاهد الحضر الخمسة عبر سلسلة `buildWalkableWorld`/`buildGhazawatWorld`/`buildChapterWorld`، مع دعم حقل `structures` في `WorldSceneConfig` وجميع المُنشئات الوسيطة:

| المشهد | نوع الأبنية | عدد الهياكل |
|---|---|---|
| `makkah-fath` | بيوت طينية منخفضة، واجهة متاجر على الطريق، بيوت ساحات | 10 |
| `makkah-dwellings` | مساكن مكّية بسيطة، أبواب على الشارع، بيوت ساحات خلفية | 10 |
| `makkah-lanes` | بيوت أزقة عميقة صغيرة تفتح على الأزقة الضيقة | 10 |
| `khaybar-oasis` | مبانٍ أرضية قرب باب الحصن والعيّن، مظلات مظللة | 8 |
| `arafat-plain` | ملاجئ حافّة بسيطة للحجّاج، بعيداً عن الساحة الوسطى | 4 |
| `madinah-walk` (مسبق) | بيوت الطين، أروقة السوق، أركان الكتّاب، أحياء शहर | ~110 |

**إجمالي الهياكل الحضرية المُؤلَّفة: 152 هيكلاً** تُركّب على التضاريس فنياً، ليست مسحاً أثرياً. لا تجسيد لأي نبي أو صحابي أو شخصية تاريخية في أي مشهد.

### 9.1 تحديث التوزيع السكاني

أُضيفت الأدوار `builder` و`weaver` إلى `AnonymousRole` مع مقاطع `proc:work`، ورُفعت حدود السكان لكل مشهد (مثلاً `madinah-walk` desktop-high: 90 إنسان، 40 حيوان ثابت، 160 وكيل إجمالي، نصف قطر 110م؛ `makkah-fath`: 70/30/130/100م؛ `arafat-plain`: 70/35/130/100م). جميع الأدوار تمرّ بمراجعة دينية `PASS` ولا carry أسماء أو ألقاب أو هويات.

---

## 9.2 تدخلات مطلوبة

1. **تعريف Witness Eye:** إن كان التعريف موجوداً في ملف تعريف تطبيق أو مستودع
   خارجي على جهاز آخر، فالمطلوب مساره ليُ backing-up ويُستبدل في مكانه بلا تكرار
   للوكيل.
2. **مراجعة بشرية لبطاقات المعالم:** نصوص الأحداث المنقولة حرفياً تحتاج توقيع
   مصدر بشري قبل النشر.
3. **قرار الميزانية:** الأصول المحجوزة تقنياً (مثل GLB-040 بمليون مثلث) تحتاج
   إما إعادة modelling أو تخفيض ميزانية — لا شراء بدائل.

---

*تمّ إنتاج هذا التقرير آلياً داخل `K:\Knoux Projects\YaRasoolAllah\Base` على `main`.
جميع المسارات أعلاه نسبية لجذر المستودع.*
