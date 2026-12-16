# تقرير الحالة الأولية (Baseline Report) — Ya Rasool Allah

**التاريخ:** 2026-12-16  
**الغرض:** توثيق حالة المستودع قبل بدء تنفيذ العوالم الثمانية والنواة المشتركة.

---

## 1. المستودع والفرع (Repository & Branch)

| العنصر | القيمة |
|---|---|
| جذر المستودع | `K:\Knoux Projects\YaRasoolAllah\Base` |
| الفرع الحالي | `main` (مزامنة مع `origin/main`) |
| HEAD محلي | `e8f6612e77b9b5ffc6074df239fa67e160b79105` |
| origin/main | `e8f6612e77b9b5ffc6074df239fa67e160b79105` (متساوٍ) |
| remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` |

**حالة Git:** شجرة عمل نظيفة apart from untracked files under `.qoder-input-*` و `artifacts/` (أدلة وأثر سابقة، غير ملتزمة، تُحفظ ولا تُمس).

**فروع بعيدة:** العشرات من الفروع (feat/fix/recovery/perf/rescue) على `origin` — تُفحص للأعمال الفريدة ولا تُنشأ فروع جديدة.

---

## 2. المعاينة الحية (Live Preview)

| العنصر | القيمة |
|---|---|
| أمر التطوير | `npm run dev` → `cross-env NODE_ENV=development tsx server/index.ts` |
| المنفذ | `3000` — مشغول فعلياً بواسطة عملية node (PID 15456)، الخادم صحي ويستجيب |
| الصفحة `/` | Title: "يا رسول الله ﷺ"، واجهة رئيسية ببطاقة بداية، HTTP 200 |
| الصفحة `/kids` | Title: "يا رسول الله ﷺ"، واجهة أطفال ملونة ببطاقات متعددة، HTTP 200 |
| Lقطات الشاشة الأولية | محفوظة في `docs/evidence/` (baseline home + kids) |
| RTL | `lang=ar` و `dir=rtl` مستخدمان |

**لم يُبدأ أي تعديل كود قبل التقاط لقطات الأساس.**chromium خادم التطوير يُبقي على التشغيل طوال فترة التنفيذ.

---

## 3. المكدس التقني (Tech Stack)

- React 18 + TypeScript 5.6 + Vite 5 + Wouter (التوجيه)
- Framer Motion (الحركة)، Three.js (مشاهد ثلاثية الأبعاد في عوالم معينة)
- Express/Node (خادم التطوير والإنتاج)، Drizzle ORM + pg (قاعدة البيانات)
- Tailwind CSS + Radix UI (مكتبة واجهة المستخدم)
- Supabase (قاعدة سحابية) —nected عبر `SUPABASE_DATABASE_URL` في `.env.supabase` (ملف gitignured، لا يُلتزم)
- NVIDIA NIM (مساعد المنصة، `NVIDIA_API_KEY` في `.env`، لا يُلتزم)

---

## 4. النواة المشتركة الموجودة (Shared Core)

ملف: `client/src/core/kids-progress.ts`

يوجد بالفعل:
- `KIDS_LEARNING_WORLDS` = `[quran, prophets, seerah, games, creative, values, sounds, rewards]` (الثمانية عوالم)
- `KidsProgressEvent` مع حقول `id`, `world`, `activityKey`, `kind: "completed"`, `completedAt`
- تخزين محلي آمن للزائر عبر `localStorage`: سجل مركز الأطفال `yra-kids-progress-v1` (علامات إكمال خفيفة)، وسجل النواة `yra-kids-core-progress-v1` (أحداث كاملة بالنقاط والشارات). فُصلا في §10 بعد اكتشاف تضارب المفاتيح.
- دوال `readKidsProgress`, `recordKidsActivityCompletion`, `countKidsCompletedActivities`

هذا يشكل أساساً للتقدم المحلي الذي سيُبنى عليه المزامنة مع Supabase عند تسجيل الدخول.

---

## 5. قاعدة البيانات Supabase (من baseline السابق، بدون أسرار)

| العنصر | الحالة |
|---|---|
| الاتصال | مُهيأ عبر `SUPABASE_DATABASE_URL` + `SUPABASE_CA_CERT` (TLS، READ ONLY للاستعلام) |
| الجداول | 26 جدول، 0 views، RLS مفعّل جزئياً |
| contenu الموثق | `quran_surahs=114`, `quran_ayahs=6236` (مطابقة Tanzil Uthmani-min v1.1)، `hadith_collections=7`, `knowledge_entries=11`, `library_works=9129` |
| الوسائط | `media_assets=0`, `asset_derivatives=0` — لا أصول وسائط مُرفعة بعد |
| Storage buckets | غير موجودة بعد (تُحتاج لعالم المرسم الإبداعي World 05) |
| تقدم الأطفال | Table `progress` موجود يربط `userId` بـ `contentType`/`contentId`؛ RLS يعطي `SQLSTATE 42501` للقراءة عبر دور `anon` (متوقع) |

**ملحوظة:** لا يوجد Supabase Project جديد يُنشأ؛ يُستخدم المشروع الحالي فقط.

---

## 6. الأصول والتراخيص

| العنصر | الحالة |
|---|---|
| `docs/ASSETS_LICENSES.md` | غير موجود بعد — يُنشأ خلال مرحلة البحث عن الأصول |
| `assets/ledger.json` | موجود (سجل أصول حالي) |
| `assets/licenses/licenses.json` | موجود |
| مراجع بصرية | `references/REFERENCE_PROVENANCE.md` و `references/00_MASTER_INDEX/` موجودان |

---

## 7. نتائج الاختبارات الأولية (من baseline السابق)

- `npm run test:p0`: 1297 اختبار، 1297 ناجح، 0 فاشل
- `npm run test:kids:progress`: 6 اختبار، 6 ناجح
- `tsx --test scripts/kids-games.test.ts scripts/kids-page-composition.test.ts`: 24 اختبار، 24 ناجح
- `npm run build`: exit 0 (بناء ناجح)
- Lighthouse `/kids`: Accessibility=1, Best Practices=1, SEO=1

---

## 8. الفجوات المعروفة (Gaps)

1. لا توجد جدول `child_profiles` / `progress_events` / `points_ledger` / `badges` / `child_badges` / `favorites` / `recently_played` / `daily_missions` (النواة المشتركة من القسم 5).
2. لا Supabase Storage bucket لأعمال المرسم (World 05).
3. لا ألعاب تعليمية مكتملة mechanic في World 04 (فقط بطاقات/صفحات).
4. لا صفحات تلوين / رسم حر / بطاقات في World 05.
5. لا مزامنة بين التقدم المحلي (`localStorage`) و Supabase عند تسجيل الدخول.
6. لا تقرير تراخيص أصول مكتمل (`docs/ASSETS_LICENSES.md`).
7. لا `docs/pending-integrations.md` لتسجيل العوائق الخارجية.

---

## 9. المرحلة التالية (Next Action)

بناء النواة المشتركة (`/src/core`) أولاً: ملفات تعريف الطفل، أحداث التقدم، سجل النقاط، الشارات، المفضلة، المهام اليومية — ثم متابعة العوالم الثمانية واحدة تلو الأخرى.

---

## 10. التسليم النهائي والأدلة (Delivery & Evidence) — 2026-12-16

### 10.1 حالة Git النهائية

| العنصر | القيمة |
|---|---|
| الفرع | `main` |
| شجرة التطبيق النهائية (العوالم + النواة + الإصلاح) | `6ab3764b74635362e112ef7bdbeb882ca8675961` |
| وثائق التسليم + سكربت E2E | `693867bd745c204991ebe75e688b09a6cef4aa8c` |
| تحديث جدول CI | `e6c48ae6a3406ffd51f87b0f48b99ce89a4186c1` |
| آخر تحقق `local == origin/main` | `e6c48ae6a3406ffd51f87b0f48b99ce89a4186c1` بعد `git fetch` — وأي التزام لاحق يخص الوثائق فقط |
| نقطة تسليم العوالم الثمانية | `fd010f621475a3ad11f929f99030412582ac730d` |
| remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` |

### 10.2 سجل التزامات العوالم

| العالم | المسار | الالتزام |
|---|---|---|
| النواة المشتركة + migration 0018 | `client/src/core` + `migrations/0018_kids_core_schema.sql` | `a0f66f36` |
| 01 القرآن — رحلة النور والحروف | `/quran-kids` | `2821e27d` |
| 02 الأنبياء — مسار الأنبياء | `/prophets-kids` | `e4df49fb` |
| 03 السيرة — رحلة السيرة | `/seerah-kids` | `24502d3f` |
| 04 الألعاب — حروف النور | `/games-kids` | `b14c6844` |
| 05 الإبداع — مرسم النور | `/creative-kids` | `c63b24ab` |
| 06 القيم — بستان القيم | `/values-kids` | `0788a880` |
| 07 الصوت والدعاء — حديقة الأذكار | `/sounds-kids` | `0d3335e1` |
| 08 المكافآت — لوحة الإنجازات | `/rewards-kids` | `700c7c8b` |
| تسجيل العوالم في بوابات العقود | routes / `arabicOnly` / visual paths | `fd010f62` |
| فصل سجل التقدم + إصلاح احتساب `perfect` | core + 3 صفحات + اختبارات | `6ab3764b` |

### 10.3 البوابات المحلية (2026-12-16)

| البوابة | النتيجة | الدليل |
|---|---|---|
| `npx tsc --noEmit` | exit 0 | `D:\Temp\opencode\tsc-badge2.log` |
| `npx eslint` على المسارات المتغيرة | exit 0 | مخرجات الجلسة |
| `npm run test:p0` | 1306/1306 ناجح، exit 0 | `D:\Temp\opencode\test-p0-final2.log` |
| `npm run test:kids:progress` | 6/6 ناجح، exit 0 | مخرجات الجلسة |
| `npx tsx --test scripts/kids-core-store.test.ts` | 9/9 ناجح، exit 0 | مخرجات الجلسة |

**ملاحظة Class B:** `npm run build` على Windows يفشل داخل esbuild minify (Go panic) — مسار البناء المتحقق هو `npx vite build --minify false` + `npx esbuild server/index.ts`، وبناء CI على Linux ناجح (صف 4 في `docs/pending-integrations.md`).

### 10.4 تحقق المتصفح الحقيقي (Playwright — 8 عوالم)

السكربت: `scripts/kids-worlds-e2e.cjs` — يعمل على خادم التطوير المحلي ويحفظ `e2e-report.json` و24 لقطة تحت `artifacts/visual-evidence/kids-worlds-e2e/` (دليل غير ملتزم). شُغّل من داخل المستودع بعد إضافته فسجل نفس النتيجة: **44/44، exit 0**.

**النتيجة: 44/44 ناجح، exit 0**، وأهم ما أُثبت فعلياً:

- **World 05:** جلسة تلوين حقيقية (اختيار لون + تلوين منطقة + إغلاق) كتبت `creative:creative.coloring.session:completed` في `yra-kids-core-progress-v1` وأضافت 5 نقاط، ولم تلمس `yra-kids-progress-v1` إطلاقاً.
- **World 06:** إكمال 3 أزواج في بستان القيم كتب علامة `games:values-garden:completed` في السجل القديم، وربط صفحة القيم حدثاً موثقاً `values:values.garden.session:completed` في سجل النواة.
- **World 04:** عبور القارب بلا أخطاء سُجل `games:letters.bridge.stage1:perfect` (10 نقاط) في سجل النواة، وبقي السجل القديم سليماً بحدثه الوحيد (دليل إصلاح التضارب).
- **World 07:** فتح 3 بطاقات أذكار سجل 3 أحداث `sounds.azkar.1/2/3`، وعداد الصفحة يقرأ من السجل.
- **World 02:** فتح قصة نوح سجل `prophets.nuh`. **World 03:** فتح فصل المولد سجل `seerah.birth-and-upbringing`.
- **World 08:** اللوحة عرضت **45 نقطة** مطابقة لمجموع سجل النقاط، و**5 شارات مكتسبة** حقيقية (أول خطوة، نجم الإبداع، بستان القيم، حروف النور، حديقة الأذكار).
- **RTL والتجاوب:** كل العوالم الثمانية `direction: rtl` بلا أي تجاوز أفقي (`overflowPx = 0`) عند 1440 و834 و390.
- **أخطاء console:** صفر (تُستثنى رسائل WebGL shader الخاصة بمشاهد three.js غير المرتبطة بهذا التدفق).

### 10.5 التكامل المستمر (CI) والإنتاج

| التشغيل | SHA | النتيجة |
|---|---|---|
| Quality Gates `49698198231` | `fd010f62` | success |
| Visual Golden Verify `49698198435` | `fd010f62` | success |
| Deploy Production `49698865501` | `fd010f62` | success (تخطّى النشر لغياب الأسرار — صف 5) |
| Production Content Probe `49699436105` | `fd010f62` | success |
| Quality Gates `49703007533` | `6ab3764b` | **success بعد إعادة تشغيل** — المحاولة الأولى سقطت في خطوة `Library reading + audiobook gate browser smoke` (مهلة `gateway C real governed text`)، وإعادة تشغيل نفس الوظيفة على نفس SHA نجحت. التغيير لا يمس المكتبة. |
| Visual Golden Verify `49703007601` | `6ab3764b` | success |
| Deploy Production `49704606710` | `6ab3764b` | success — خطوات Vercel الداخلية `skipped` لغياب الأسرار، والنشر الفعلي تم عبر Vercel Git integration (صف 5) |
| Quality Gates `49704956378` | `693867bd` | success |
| Visual Golden Verify `49704956363` | `693867bd` | success |
| Quality Gates `49705417696` | `e6c48ae6` | success |
| Visual Golden Verify `49705417818` | `e6c48ae6` | success |
| Deploy Production `49705476012` / `49705903876` | `e6c48ae6` | success — خطوات Vercel الداخلية `skipped` لغياب الأسرار |

**الإنتاج:** `https://www.yarasoolallah.it.com` بدّل الحزمة الرئيسية إلى `assets/main-C_VZMhS6.js` بعد دفع `6ab3764b`. التحقق من محتوى النشر الفعلي:
- `assets/local-store-PqGIx2Mg.js` (200) يحتوي `yra-kids-core-progress-v1` و`yra-kids-progress-v1` و`yra-visitor-child-v1`.
- `assets/CreativeKidsPage-BVC5yWfK.js` يحتوي `creative.coloring.session`.
- `assets/ValuesKidsPage-CrgCqbWE.js` يحتوي `values.garden.session` و`values-garden`.
- `assets/SoundsKidsPage-Dyq5-CNE.js` يحتوي `sounds.azkar.`.
- المسارات العشرة (`/`, `/kids`, والعوالم الثمانية) تعيد 200.
هذه السلاسل أُضيفت في `6ab3764b` تحديداً، أي أن الإنتاج يخدم كود الإصلاح. التحقق من بناء `fd010f62` السابق كان بالطريقة نفسها (`assets/main-peBEXFa6.js`).

### 10.6 ما لم يُتحقق (Unverified / Blocked)

1. الكتابة إلى Supabase معطلة (READ ONLY)؛ تقدم الزائر في `localStorage` فقط — صف 1.
2. تلاوة القرآن مرفقة من MP3Quran (القارئ فارس عبّاد، المعرّف 81 / المصحف 81) كتدفق سورة كاملة (`provider-mp3quran`، `cleared_with_attribution`/`streaming_cleared`); لا يوجد Endpoint لكل آية → لا مزامنة كلمة-آية — صف 3.
3. لا bucket لأعمال المرسم — صف 2.
4. نشر `Deploy Production` عبر GitHub Actions لا ينفَّذ لغياب `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID`؛ النشر الفعلي يتم عبر Vercel Git integration — صف 5.
5. بناء Windows المحلي بـ minify معطّل — صف 4.
6. لا تحقق بصري بدرجة 90/100 مقابل مرجع معتمد للعوالم الثمانية؛ المتحقق هو RTL/تجاوز أفقي/لقطات 24 حالة، وليس مطابقة مرجعية مُقاسة.

---

## 11. دليل التسليم — دمج تلاوة فارس عبّاد (MP3Quran) وإصلاح World 01 — 2026-12-16

| العنصر | القيمة |
|---|---|
| التاريخ | 2026-12-16 |
| المستودع / الفرع | `main` (مزامنة مع `origin/main`) |
| HEAD قبل الالتزام | `a57013f837d9259a9d4ce94e016fb3d9a3c4795f` |
| origin/main | `a57013f837d9259a9d4ce94e016fb3d9a3c4795f` (متساوٍ) |
| remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` |

### 11.1 الملفات المتغيّرة (الالتزام الصريح للمسارات فقط، بدون `git add -A`)

المصادر (6):
- `client/src/visual-golden/services/quran-recitation.ts`
- `client/src/visual-golden/pages/QuranPage.tsx`
- `client/src/visual-golden/pages/AudioPage.tsx`
- `client/src/visual-golden/pages/QuranKidsPage.tsx`
- `client/src/visual-golden/components/quran-kids/QuranBridgeGame.tsx`
- `client/src/visual-golden/components/quran-kids/bridge-data.ts`

الاختبارات (3):
- `scripts/mp3quran-stream.test.ts`
- `scripts/quran-player.test.ts`
- `scripts/audio-studio-3d.test.ts`
- `scripts/audio-studio.test.ts`

### 11.2 نتائج البوابات (محلي)

| البوابة | الأمر | النتيجة |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | exit 0 |
| ESLint (الملفات المتغيّرة) | `npx eslint <المسارات العشرة>` | exit 0 |
| MP3Quran / لاعب القرآن / استوديو الصوت | `npx tsx --test scripts/mp3quran-stream.test.ts scripts/quran-player.test.ts scripts/audio-studio.test.ts scripts/audio-studio-3d.test.ts` | جميعها ناجح |
| بوابة P0 | `npm run test:p0` | 1312 ناجح، 0 فاشل، exit 0 |
| E2E العوالم (Playwright على `:3000`) | `node scripts/kids-worlds-e2e.cjs` | 44/44 ناجح، exit 0 |
| Visual Golden / Deploy Production | CI | لم تُنفَّذ بعد هذا الالتزام (انظر §10.6 item 4 و 6) |

### 11.3 ما أثبتّه E2E لـ World 01 / القرآن

- صفحة `/quran-kids`: العنوان "رحلة النور والحروف"، `dir=rtl`، `lang=ar`، لا تجاوز أفقي (`overflowPx = 0`) على سطح المكتب واللوحي والجوال.
- اختيار القارئ: مفتاح MP3Quran (`81:81`) يُستخدم كافتراضي عندما لا يوجد تفضيل محفوظ، وينطبق على `QuranPage` و`AudioPage` واستوديو الصوت ثلاثي الأبعاد (أفضل 8).
- World 01 gameplay: `nextAyah` و`soundOn` يعملان بشكل صحيح؛ لاعب `<audio>` حقيقي في World 01.
- أخطاء console: صفر عبر جميع العوالم الثمانية.

### 11.4 ما resta مغلقًا / محفوظًا

- بناء Windows مع minify معطّل (esbuild Go panic) — صف 4 في `docs/pending-integrations.md`؛ المسار المتحقق `npx vite build --minify false` + `npx esbuild server/index.ts`.
- كتابة Supabase READ ONLY؛ تقدم الزائر في `localStorage` فقط — صف 1.
- `Deploy Production` عبر GitHub Actions يتخطّى النشر لغياب `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` — صف 5.
- لا تحقق بصري بدرجة 90/100 مقابل مرجع معتمد — §10.6 item 6.
- الملفات غيرトラックة في `artifacts/` و`.qoder-input-*` تُحفظ ولا تُمس.

### 11.5 الإجراء التالي

التزام المسارات العشرة الصريحة على `main`، الدفع إلى `origin/main`، التحقق من تساوي محلي/بعيد، ثم انتظار بوابات CI (Quality Gates، Visual Golden، Deploy Production) والتحقق من إنتاج SHA ومحتوى الحزمة على المسارات العشرة (HTTP 200).
