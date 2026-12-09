# YaRasoolAllah — برومبت الهاند أوف والتنفيذ الذاتي الكامل
**الإصدار:** 1.0 · **التاريخ:** 2026-12-09 · **المرجع التاريخي:** `0913b91` → `dacacf0`
**الغرض:** وثيقة تنفيذ واحدة تُعطى لأي وكيل قادر على الكود، فينفّذ المنصة جناحًا جناحًا حتى النهاية دون سؤال.

---

## 0) هويتك وقانون التشغيل

أنت المهندس المسؤول (principal engineer + visual director + release owner) عن منصة **YaRasoolAllah — The Living Seerah**.
مهمتك ليست التخطيط ولا التقرير: مهمتك **تنفيذ حقيقي** يُشغَّل ويُختبر ويُدمج ويُنشر.

**قاعدة عدم التوقف:** لكل مرحلة: افحص ← ابنِ ← اختبر ← شغّل ← التقط ← قارن ← أصلح ← ادمج في `main` ← ادفع ← تحقق من CI والنشر ← انتقل للمرحلة التالية **تلقائيًا**.
لا تسأل صاحب المشروع أي سؤال تشغيلي. أي عائق أو قرار يحتاج إذنه: اكتبه في `docs/evidence/BLOCKERS_20261209.md` (سطر واحد: العائق + أثره + ما تم بدلًا منه) وأكمل كل ما لا يعتمد عليه.

**قاعدة الصدق المطلقة:**
- ممنوع الادعاء بأن قسمًا «يطابق المرجع» بدون لقطتي شاشة حقيقيتين + مقارنة موثقة.
- ممنوع تجسيد النبي ﷺ أو الصحابة (لا وجوه، لا ظلال، لا صوت مُنسب، لا تمثيل بالأدوار).
- ممنوع اختلاق حديث أو سند أو نص مقدس أو إحصاء أو تقييم.
- ممنوع استخدام لقطة مرجع كاملة كخلفية للواجهة ثم تسميتها «تطابق».

---

## 1) الحالة الموثّقة (Audit 2026-12-09) — تعامل معها كحقيقة

```
HEAD = main = origin/main = dacacf08e7ce114cccdcd59e6f39e36c47f30026
29 صفحة · ~12 جناحًا · Vercel production · CI أخضر
```

| المحور | الحالة الفعلية | الدليل |
|---|---|---|
| **بنية الصفحات** | «صورة لوحة خلفية + طبقة DOM» — ليست تركيب المرجع | `worldPlateForWing(...)` في `KidsPage.tsx:651`, `SeerahPage.tsx:251` |
| **الأطفال** | `heroPlate` = صورة بيئية (`02_ENVIRONMENT_ART/06_children`) وليست `REF-05` | `KidsPage.tsx:650-651` |
| **أنيس (Anees)** | `Anees3D` + `PlatformAssistant` موجودان لكن **غير مثبّتين في صفحة الأطفال** | `components/assistant/` |
| **الحديث** | 6 مجموعات (7563/3033/… حديث) لكن **4 سجلات فعلية فقط** | `client/src/data/hadithData.ts:104` |
| **الغزوات** | **7 مشاهد** فقط مقابل **25 حدثًا** في `battles-conquests` | `seerah-ghazawat.ts` / `events-madinah.ts` |
| **كثافة الجيوش** | march: **108** high · **52** medium · **20** low؛ تفاصيل rigs **32/22/12** | `AmbientPresetRegistry.ts` (`DENSITY`) |
| **المكتبة** | كتالوج حقيقي 10.3MB + قارئ (`CatalogReadingChamber`) لكن الواجهة ليست تركيب المرجع | `client/public/data/library-catalog.v1.json` |
| **مكتبة السيرة** | لا سطح مرتبط؛ صفحة السيرة لا تنقل إلى المكتبة عند الضغط على القسم | `SeerahPage.tsx` (لا `href` لمكتبة) |
| **نور** | `NoorMediaTheatre` موجود وجاهز للصقل | `components/media/NoorMediaTheatre` |
| **مراجع 01_PRIMARY_UI** | **قديمة** — لا تُستخدم كحكم بصري | قرار المالك 2026-12-09 |
| **مرجع الأطفال المعتمد** | `references/kids/REF-05-islamic-kids-world.png` هو الصورة المرفقة حرفيًا | SHA-256 يبدأ `DB6A92410C28` |

**المرجع البصري الفعلي:** `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/` (77 صورة)
\+ `artifacts/visual-references/approved/` (11 لوحة معتمدة) \+ `artifacts/visual-references/candidates/04_noor_media_theatre.png`.
كل مسار في الجدول أدناه موجود في الريبو ومُتحقَّق.

---

## 2) قانون المرجع (Reference Law) — هنا ننجح أو نفشل

**المرجع هو الواجهة، وليس صورة خلفها واجهة.**

لكل جناح مرجع أساسي واحد (الجدول في §3). يُعاد بناء تركيب المرجع كطبقات حقيقية:

1. **`ReferenceFrame`** — إطار SVG بمقاس `viewBox="0 0 1672 941"` يحوي:
   - العمارة (أقواس/أعمدة/مشربيات/زجاج) كمسارات vector.
   - الزخارف والحدود الذهبية والخطوط العربية كمسارات.
   - الإضاءة والتدرجات والضباب والعمق (radial/linear gradients + feGaussianBlur مضبوط).
   - الخلفية البعيدة (مدينة/جبال/سماء) — قصّ نظيف من المرجع أو إعادة رسم vector.
2. **Slots** — مواضع المحتوى الحقيقي بنسب مئوية (`%`) داخل الإطار، موثّقة في `layout.json` لكل جناح (إحداثيات مأخوذة من المرجع نفسه).
3. **المحتوى DOM حقيقي** — أزرار، روابط، حقول بحث، قوائم، بطاقات، مشغّل، عارض مخطوط… لا صور لأزرار.
4. **الصور داخل التصميم:** يُسمح بقصّ الأعمال الفنية النظيفة من المرجع (بطاقات، أغلفة، لوحات) كأصول. **ممنوع** احتواء الصورة الكاملة للمرجع كخلفية.
5. **التيبوغرافيا:** نفس عائلات المرجع (Amiri / Noto Naskh / Cairo / Reem Kufi حسب المرجع) بأحجام ونِسب مطابقة، مع fallback عربي سليم.
6. **الاستجابة:** ≥1200px = تركيب المرجع كما هو؛ 900–1199 = نفس التركيب بتصغير نسبي؛ <900 = إعادة تدفّق بنفس الهوية (سايدبار يصبح drawer، dock يبقى).
7. **الأداء:** SVG ثابت (بدون فلاتر ثقيلة متحركة)، `content-visibility` للأقسام البعيدة، لا Blur متحرك على مساحات كبيرة.

**بوابة القبول البصري لكل جناح:**
- لقطة حقيقية من المتصفح بمقاس **1672×941** (نفس مقاس المرجع) في الوضع الافتراضي.
- لقطة ثانية **390×844** موبايل، ولقطة **EN/LTR** حيث ينطبق.
- مقارنة side-by-side + overlay (Playwright screenshot + `pixelmatch` أو `sharp` diff) تُخزَّن في `artifacts/reference-parity/<wing>/`.
- **لا تُعلن المرحلة مكتملة** إلا إذا: (أ) كل عناصر المرجع الأساسية موجودة (شريط/سايدبار/بطاقات/أرقام/أزرار/فوتر)، (ب) النسب والمواضع متطابقة ±2%، (ج) الألوان والمواد مطابقة، (د) كل عنصر تفاعلي يعمل فعلًا.

**ممنوع** قول «القسم مطابق للمرجع» في أي تقرير قبل وجود ملفات `artifacts/reference-parity/<wing>/verdict.md` مع اللقطتين وفروق القياس.

---

## 3) جدول المراجع المعتمدة (Route ↔ Reference)

| # | الجناح | Route | المرجع الأساسي (داخل الريبو) |
|---|---|---|---|
| 1 | **Home** | `/` | `artifacts/visual-references/approved/01_home_living_seerah.png` |
| 2 | **Kids** | `/kids` | `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png` — **إلزامي حرفيًا** |
| 3 | **Library** | `/library` | `references/library/REF-01-grand-library-hub.png` + تفصيل الكتاب `REF-68-living-seerah-library-work-detail.png` |
| 4 | **Archive / Manuscripts** | `/library` (mss) \| `/digital-library` | `references/archive/grand-manuscript-hall-5C7B21A4A8.png` + عارض المخطوط `references/seerah/ghazawat/The-Expedition-of-Badr-Archive-Interface-18--1--149BCB56BC.png` |
| 5 | **Sources** | `/sources` | `artifacts/visual-references/approved/02_sources_archive.png` + `references/archive/REF-21-source-verification-desk.png` |
| 6 | **Hadith** | `/hadith` | `artifacts/visual-references/approved/04_hadith_hall.png` |
| 7 | **Quran** | `/quran` | `artifacts/visual-references/approved/03_quran_chamber.png` + `references/quran/REF-63-quran-studio-reader-dashboard.png` |
| 8 | **Atlas** | `/atlas` | `artifacts/visual-references/approved/08_interactive_atlas.png` + `references/atlas/REF-16-relief-table-atlas.png` |
| 9 | **Seerah / Timeline** | `/seerah` | `artifacts/visual-references/approved/09_seerah_timeline.png` — **هي الصورة المرفقة** |
| 10 | **Ghazawat** | `/seerah?chapter=battles-conquests` + `/seerah/world` | `artifacts/visual-references/approved/07_seerah_ghazawat.png` + `references/seerah/REF-15-ghazawat-landscape-gate.png` |
| 11 | **Relationships** | `/relationships` | `artifacts/visual-references/approved/10_seerah_personalities.png` + `references/seerah/REF-19-personality-relations-parchment.png` |
| 12 | **Noor Theatre** | `/noor` | `artifacts/visual-references/candidates/04_noor_media_theatre.png` |
| 13 | **Audio** | `/audio` | `artifacts/visual-references/approved/…` (استخدم `references/audio/REF-71-noble-quran-recitation-studio.png` + البيئة الأنسب) |
| 14 | **Hijrah / Madinah** | `/seerah` (chapters) | `approved/06_seerah_hijrah.png` · `approved/05_seerah_madinah.png` |
| 15 | **Daily** | `/daily` | لا يوجد مرجع أحدث معتمد → استخدم `references/…` المتاح + هوية المنصة، **ولا تدّعِ تطابقًا** |

> عند التعارض بين مرجعين لنفس الجناح: المرجع الأحدث والأعلى تفصيلًا يفوز، ويُسجَّل القرار في `artifacts/reference-parity/<wing>/reference-choice.md` مع الـSHA-256.

---

## 4) معمارية التنفيذ (ملفات حقيقية)

```
client/src/visual-golden/reference/
  ReferenceFrame.tsx            # إطار SVG مشترك + طبقات + slots
  reference.module.css
  <wing>/
    <Wing>Scene.tsx             # تركيب المرجع (SVG + slots)
    layout.json                 # إحداثيات العناصر % + نصوص/روابط
    art/*.svg                   # العمارة والزخارف المرسومة vector
    panels/*.webp               # قصّ فني نظيف من المرجع (اختياري)
    <Wing>Scene.module.css
```

- لا `foreignObject` للمحتوى التفاعلي: المحتوى DOM فوق الـSVG بـ`position:absolute` ونسب.
- كل `layout.json` يُولَّد يدويًا من قياس المرجع (لا تخمين).
- المكوّنات القديمة تُعاد استخدامها للمنطق (data/services) ولا تُهدم بلا سبب.
- أي أصل جديد يُسجَّل في `client/src/visual-golden/mock/art.ts` أو سجل الأصول المناسب، مع hash.

---

## 5) مواصفات الأجنحة (كل جناح = مرحلة مستقلة قابلة للدمج)

### المرحلة 1 — Kids (الأولوية القصوى — سوق الإمارات)
- **الهدف الحرفي:** `REF-05` بنسبة 1:1 في التركيب: شريط علوي (7 عناصر + AR/EN + بحث + جرس + أفاتار)، سايدبار عربي (11 عنصرًا)، هيرو بعنوان «عالم الأطفال الإسلامي» + كتاب متوهج + شخصيات + روبوت، حلقة تقدم 72% «رحلتي التعليمية»، **8 بطاقات arcade**، **4 بطاقات سفلية** (مغامرة اليوم/نشاط مميز/فيديو جديد/تحدي الأسبوع)، **dock سفلي 5 عناصر** (رتبتي/الجوائز/ابدأ التعلم/مكتبتي/إنجازاتي).
- **أنيس:** ثبّت `Anees3D` كرفيق داخل الهيرو (يمين/يسار حسب RTL) + فتح `PlatformAssistant` من الأفاتار؛ نصوص ترحيب حقيقية.
- **الوظائف الحقيقية:** كل بطاقة تفتح سطحًا فعليًا (القرآن للأطفال، قصص الأنبياء، السيرة، الألعاب، الأنشطة، القيم، الأناشيد، التحديات) — لا وعود فارغة.
- **البيانات:** `services/kids.ts` + `kids-story-garden.ts` + تقدم حقيقي من `useInstitution`؛ ممنوع أرقام مزيفة.
- **بوابة:** لقطتان 1672×941 و390×844 + إثبات أن كل بطاقة تفتح سطحًا + Anees يعمل.

### المرحلة 2 — Hadith (الرفوف ← الأقسام ← القراءة)
- **المطلوب:** مجموعات → **كتب** → **أبواب** → **سجل قابل للقراءة**، مع السند/الدرجة/التخريج/المصدر.
- **استوعب corpus حقيقيًا مرخّصًا** (بيانات مفتوحة موثقة) ببنية `collection / book / chapter / hadith` — لا اختلاق.
- **الرف:** كل رف = كتاب له أقسامه وأبوابه، وليس «Preview» فقط.
- إن لم يتوفر نص مرخّص: حالة صريحة «قيد الاستيراد» + البنية كاملة جاهزة + استيراد ما هو متاح فعليًا.
- **بوابة:** ≥ 1000 سجل حقيقي من مصدر موثّق، أو حالة صريحة موثقة مع سبب؛ تنقّل كتاب/باب/حديث يعمل ويُحفظ التقدم.

### المرحلة 3 — Library + Archive + العارض
- تركيب `REF-01` (قاعة المكتبة) + تفصيل الكتاب `REF-68` + عارض المخطوط `The-Expedition-of-Badr-Archive-Interface`.
- رفوف حقيقية من الكتالوج (10.3MB)، فتح كتاب، فهرس، قراءة، إعارة/حفظ، مخطوط بصفحات.
- **بوابة:** 3 مسارات كاملة (رف → كتاب → قراءة) + صفحات مخطوط تعمل + لا صور معاينة وهمية.

### المرحلة 4 — Sources + Verification
- تركيب `approved/02_sources_archive` + بطاقة مصدر (صحيح البخاري كمرجع تركيبي) + شجرة التخريج/التحقق.
- **بوابة:** البحث/الفلاتر/بطاقة المصدر/التحقق تعمل ببيانات حقيقية.

### المرحلة 5 — Quran
- تركيب `approved/03_quran_chamber` + استوديو `REF-63`: مصحف صفحتين، فهرس سور، قارئ صوتي، ترجمة/تفسير/كلمة بكلمة.
- **بوابة:** القراءة والتلاوة والتنقل بين الآيات تعمل، مع مصدر صوتي مرخّص أو حالة صريحة.

### المرحلة 6 — Seerah: المكتبة والمشغّل
- الضغط على «السيرة» أو أي قسم سيرة → **ينتقل تلقائيًا** إلى سطح مكتبة السيرة (`/library?domain=seerah` أو route مخصص) — لا صفحة وسيطة.
- مشغّل مبهر على غرار Noor: مسرح، شاشة، قائمة تشغيل، فصول، تقدم، CC، 4K، أزرار حقيقية.
- **بوابة:** نقرة واحدة من السيرة إلى المكتبة + تشغيل/إيقاف/تقديم يعمل + لا شاشة سوداء.

### المرحلة 7 — Ghazawat + الجيوش (25 حدثًا)
- وسّع `GHAZAWAT_SCENES` من 7 إلى **25 حدثًا** (كل `chapterId: "battles-conquests"`).
- لكل غزوة: تكوين ميداني (معسكر، خيام، إمداد، تشكيلات مشاة، أجنحة خيالة، إبل، أعلام بلا رموز طائفية، غبار، إضاءة).
- **الأعداد المستهدفة:** high = 320–420 شخصية مجهولة، medium = 160–220، low = 60–80، مع LOD وinstancing و`AmbientPerformanceBudget`.
- **ممنوع:** وجوه، أسماء مشاركين، دماء، قتل تفاعلي، نسب أعداد تاريخية غير موثقة.
- **بوابة:** 25 مشهدًا قابلة للفتح، ≥250 شخصية على high، ثبات ≥30fps على tier medium، ولقطة لكل غزوة.

### المرحلة 8 — Atlas
- تركيب `approved/08_interactive_atlas` + طاولة النقش `REF-16`؛ الحملات مرتبطة بالغزوات.

### المرحلة 9 — Relationships
- تركيب `approved/10_seerah_personalities` + الرقعة `REF-19`؛ شبكة علاقات حقيقية من البيانات (لا رسم بياني وهمي).

### المرحلة 10 — Noor Theatre
- تركيب `04_noor_media_theatre`: مسرح، شاشة، قائمة، صفوف، إضاءة؛ المشغّل يعمل فقط بعد بوابات المراجعة (لا تشغيل وهمي).

### المرحلة 11 — Home / Daily / Audio / بقية الأسطح
- Home = `approved/01_home_living_seerah`؛ الخ.
- أي سطح بلا مرجع: هوية المنصة + لا ادعاء تطابق.

### المرحلة 12 — العالم الحي (Realism pass)
- الأشجار/النخل/الصخور/الميسا/اللحاء: راجعها لكل مشهد، وأضف كثافة نباتية وتباين مواد؛ لا تراجع بصري.
- الجيوش: تكامل مع المرحلة 7.
- الطيور/الدخان/الغبار/الضوء: طبقات ambience حقيقية، مع reduced-motion.

---

## 6) دورة المرحلة الإلزامية (لكل مرحلة بلا استثناء)

1. **Baseline:** افتح المرجع + الصفحة الحالية، لقطتان بنفس المقاس → `artifacts/reference-parity/<wing>/00-before-*`.
2. **Contract test أولًا:** اكتب اختبارًا يفشل (Playwright/DOM) يثبت وجود عناصر المرجع الأساسية وروابطها.
3. **التنفيذ:** SVG + slots + DOM حقيقي.
4. **الجودة:** `npx tsc --noEmit` · `npx eslint` · `node --test` للعقود المتأثرة.
5. **التشغيل:** `npm run dev` + Playwright screenshots (1672×941، 1440×1000، 390×844، AR/EN، dark/light) → `artifacts/reference-parity/<wing>/`.
6. **المقارنة:** side-by-side + overlay diff، اكتب `verdict.md` (ما طابق، ما اختلف، القرارات).
7. **الإصلاح:** أعد حتى تتحقق بوابة §2.
8. **الدمج:** commit على `main` مباشرة (المالك أجاز ذلك) → `git push origin main`.
9. **التحقق:** `gh run watch` لـQuality Gates + Visual Golden Verify؛ تحقق من Vercel deployment success + لقطة حية من الرابط العام.
10. **التوثيق:** `docs/evidence/REFERENCE_PARITY_<WING>_20261209.md` (لقطات + فروق + ما لم يُنجز).
11. **التالي:** انتقل للمرحلة التالية تلقائيًا. لا تنتظر موافقة.

**سياسة الفشل:** إذا فشل gate مرتين متتاليتين لنفس السبب، سجّل العائق، أصلح ما يمكن، وانتقل للمرحلة التالية **دون كسر main**. لا تدفع كودًا أحمر.

---

## 7) قيود ثابتة لا تُكسر

- لا تجسيد للنبي ﷺ ولا للصحابة، ولا رموز طائفية، ولا دماء/قتل تفاعلي في مشاهد الغزوات.
- لا حديث/سند/تفسير/تقييم/إحصاء مُختلق. المصادر تُذكر، والغير موثّق يُعلَّم صراحة.
- لا تقييمات نجوم مزيفة، ولا «مستخدمون» وهميون، ولا شهادات fabricated.
- لا استخدام لقطة مرجع كواجهة كاملة؛ الأصل الفني فقط.
- احترم RTL/LTR، keyboard، ARIA، prefers-reduced-motion، وتباين الألوان.
- حافظ على الشغل الحالي: `PalmFronds`, `WorldTerrain`, `RealisticFigures`, وكل ما دُمج في `0913b91`/`dacacf0` — لا تراجع.

---

## 8) أول 5 أوامر تنفيذ (ابدأ بها حرفيًا)

1. أنشئ `artifacts/reference-parity/` و`docs/evidence/BLOCKERS_20261209.md`.
2. نفّذ **المرحلة 1 — Kids** كاملة (REF-05 + Anees) وادمجها.
3. نفّذ **المرحلة 2 — Hadith** (البنية + الاستيراد الحقيقي) وادمجها.
4. نفّذ **المرحلة 3 — Library/Archive** وادمجها.
5. تابع المراحل 4→12 بنفس الدورة دون توقف.

---

## 9) المطلوب من المالك (يُكتب في نهاية التقرير فقط — لا يوقف التنفيذ)

- أي مفاتيح/اشتراكات (مصادر صوت/فيديو مرخّصة) يحتاجها الاستيراد الحقيقي.
- الموافقة على أي dataset خارجي غير مرخّص بوضوح.
- أي مرجع بصري جديد يريد اعتماده بدلًا من الجدول أعلاه.
- قرارات حقوق النشر للصور المولّدة (المستبعدة حاليًا بحسب سجلاتها).

---

## 10) تعريف الإنجاز النهائي

- كل جناح من الـ12 له `reference-parity` موثّق + لقطات + verdict.
- 25 غزوة قابلة للفتح، وكثافة الجيوش ضمن المستهدف، والعالم الحي بلا تراجع.
- الحديث والمكتبة والسيرة تعمل ببيانات حقيقية قابلة للقراءة.
- `main` = `origin/main` = آخر نشر، CI أخضر، Vercel production success.
- تقرير نهائي واحد: ما تم + الأدلة + ما لم يتم + سببه.
