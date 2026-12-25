# ARTWORK PROMPTS — محراب النور (لوحات المشاهد المطلوبة)

**الغرض:** إغلاق الفجوة البصرية المقيسة. الأرقام الحالية (1672×941):
Pixel similarity 79.5–89.9% · SSIM 6.6–14.8% · edge agreement 42–64%.
السبب الأساسي مش المحاذاة (أقصى ربح من `bestShift` = 3.6 نقطة) — السبب أن
مراجع المالك فيها **لوحات مشاهد مرسومة** (أقواس حجرية، فوانيس مضيئة، سماء
هلال، مصاحف، مكتبات) والتطبيق حاليًا يرسمها SVG/CSS مسطّح.

**الفكرة:** لكل صفحة لوحة خلفية (hero plate) واقعية-رسمية بنفس الهوية،
تُوضع خلف الـ`heroArt` الحالي بـ`object-fit: cover` مع طبقة تعتيم متدرجة،
والمحتوى (العنوان، الأرقام، الأزرار) يفضل DOM عربي حقيقي.

---

## 0) قواعد إلزامية قبل أي برومبت

**دينية (غير قابلة للتفاوض):**
- ممنوع تصوير أو تجسيد النبي ﷺ أو أي نبي أو صحابي أو أمهات المؤمنين أو الملائكة.
- ممنوع ظلال/صور ظلية/رموز بشرية توحي بذلك. **ممنوع وجود أي إنسان** أصلًا (لا وجوه، لا أيادٍ، لا أشخاص يصلّون).
- ممنوع الشياطين/الجن/الكائنات ذات الوجه البشري، وممنوع التمائم والطلاسم.
- **ممنوع أي نص عربي أو قرآن أو حديث أو زخرفة تشبه الحروف داخل الصورة.** النص القرآني في التطبيق يُعرض من المصحف المحلي (Tanzil) وهو DOM حقيقي. أي «خط عربي» مولّد = نص مشوّه = خطر ديني.
- ممنوع اللوحات/المنحوتات ذات الأجسام أو الأصنام.

**تقنية:**
- **بدون UI**: لا بطاقات، لا أزرار، لا شريط علوي، لا إطار واجهة، لا أيقونات.
- **بدون شعارات أو علامات مائية أو أختام.**
- **اتجاه بصري عربي/إسلامي**: أقواس مدببة/حدوة، زخرفة أرابيسك هندسية، فنون
  إسلامية (نجوم متعددة، شبكات)، فوانيس نحاسية، مشربية — لا عناصر أوروبية.
- **منطقة آمنة**: العنصر البطل في **الثلث الأوسط**؛ الأطراف هادئة/داكنة
  لأن الصورة تُقصّ (cover) على 5 مقاسات (1672×941 → 390×844).
- **إضاءة**: مصدر ضوء دافئ واحد أو اثنان (فانوس/هلال/نور من داخل القوس)،
  ظلال عميقة، لا أسود صافٍ (استخدم `#05201a` / `#0b1230`).
- **طابع**: digital matte painting / fine-art illustration — لا فوتوغرافي واقعي لِما فيه
  أشخاص، ولا كرتون، ولا low-poly، ولا «AI glossy».

**لوحة الألوان (من tokens المشروع فعليًا):**

| الاسم | Hex |
|---|---|
| زمردي عميق (خلفية) | `#05201a` · `#0b3a2c` · `#0d4a3a` |
| ليل | `#070b1f` · `#0b1230` · `#121c45` |
| ذهبي دافئ | `#ffd685` · `#f6e3ae` · `#ffc46b` |
| نحاسي/برتقالي | `#e0902a` · `#ffab3d` |
| تركواز (لمسات) | `#14968c` · `#3fd1c4` |
| لؤلؤي (ورق/رخام) | `#fff9ee` · `#f2e6cf` |
| كهرماني (تنبيه) | `#ffcf7a` |

**كتلة الأسلوب المشتركة — أضفها في نهاية كل برومبت:**
```text
Painterly digital matte painting, ornate Islamic geometric ornament, carved stone arches, brass lanterns with warm candle glow, deep emerald green (#0b3a2c) and antique gold (#ffd685) palette with soft turquoise accents, dramatic warm rim light against deep cool shadows, fine detailed texture, cinematic 16:9 composition, subject centered in the middle third, dark calm vignette at the edges, no text, no letters, no calligraphy, no people, no logo, no watermark, no UI.
```

**Negative prompt المشترك (للأدوات التي تدعمه):**
```text
text, arabic text, arabic letters, calligraphy, quran verse, watermark, logo, signature, ui, buttons, interface, frame, border, people, human, face, hand, figure, silhouette of a person, prophet, statue, idol, devil, jinn, monster, creature with human face, amulet, talisman, photograph of a real place, kitsch, cartoon, lowpoly, plastic, oversaturated neon, distorted architecture, gibberish writing
```

---

## 1) اللوحات المطلوبة (Hero plates)

> المقاس: اطلب **16:9** (مثل 2048×1152 أو 2560×1440). التطبيق يقصّها
> `cover` في شريط `1200×170–470`. الأهم: الموضوع في **منتصف الصورة أفقيًا**.
> الحفظ النهائي: WebP جودة 82، الهدف < 250KB، في
> `client/public/visual-golden/art/mihrab/` بالاسم المكتوب.

### HUB-01 — قوس المحراب والمصحف
- **الملف:** `hub-hero-arch.webp` · **الصفحة:** `/mihrab`
- **الوصف:** المشهد البطل للهب: قوس حجري كبير ذهبي الحواف، على منتصفه مصحف مفتوح على رحل خشبي (بدون كتابة مقروءة — صفحات بيضاء مضيئة بتزخرف ذهبي مجرد)، فانوسان نحاسيان معلقان، نباتات خضراء على الجانبين، أفق مدينة قديمة خلف القوس.
```text
A grand ornate Islamic stone arch (mihrab) glowing with warm gold light, an open blank mushaf resting on an intricately carved wooden book stand at the center, pages radiating soft warm light with purely geometric gold borders and no readable writing, two hanging brass lanterns with warm flames, lush dark green plants framing the sides, a distant silhouette of a mosque-dotted old city skyline visible through the arch, glossy dark marble floor with subtle reflections, deep emerald night ambience.
```
- **Negative إضافي:** شيل أي كلمة عن «كتابة» في الصورة — الصفحات بيضاء/زخرف هندسي فقط.

### HUB-02 — لوحة «آية اليوم» (اختيارية)
- **الملف:** `hub-verse-scroll.webp` · **الصفحة:** `/mihrab`
- **الوصف:** ورق رقّي (parchment) قديم بحواف ذهبية، موضوع على رخام داكن، بداخله زخرفة أرابيسك فقط.
```text
A warm antique parchment scroll with ornate gold arabesque border lying on dark emerald marble, soft lantern light from the left, delicate geometric arabesque patterns inside the parchment with no letters or writing, a small brass inkwell and reed pen beside it, shallow depth of field, intimate warm light.
```

### B01-01 — محراب الحفظ (3 فوانيس)
- **الملف:** `hifz-arches-lanterns.webp` · **الصفحة:** `/mihrab/hifz`
- **الوصف:** قوس كبير فاتح، تحته ثلاثة فوانيس معلقة بثلاثة ألوان (تركواز، ذهبي، أخضر)، رخام، أفق مسجد.
```text
A tall ornate stone archway opening onto a moonlit mosque courtyard, three brass lanterns hanging at different heights (one glowing cool turquoise, one warm gold, one soft green), their delicate chains catching rim light, polished dark marble floor with a faint reflection of the lanterns, distant domes and slender minarets under a deep teal night sky, deep emerald shadows.
```

### B02-01 — قلاع السور (مدينة)
- **الملف:** `fortress-city.webp` · **الصفحة:** `/mihrab/fortress`
- **الوصف:** خريطة مدينة ليلية من قلاع رملية/حجرية صغيرة مضاءة بنوافذ ذهبية، تقسّمها ثلاثة أجزاء (30 جزءًا)، نهر مضيء خفيف يمر بها.
```text
A vast stylized miniature city of small carved stone fortresses arranged across dark emerald hills at night, each fortress lit from within by warm golden windows, thin glowing paths connecting them, a soft luminous river winding between the districts, tiny domes and watchtowers on the horizon, starry deep teal sky, aerial painterly view.
```
- **الملف الثاني (للقفل/البانر):** `fortress-gate.webp` — بوابة قلعة حجرية كبيرة بإطار ذهبي منقوش فوق سور، فانوس واحد على كل جانب.
```text
A monumental carved stone fortress gate with a rounded Islamic arch, intricate gold geometric inlays, two brass lanterns hanging on either side, thick stepped stone walls, warm light spilling from the open gate, deep emerald dusk sky behind.
```

### B03-01 — نهر التكرار
- **الملف:** `river-pearls.webp` · **الصفحة:** `/mihrab/hifz/river`
- **الوصف:** نهر تركواز هادئ ليلًا، تطفو عليه 5 لآلئ مضيئة على مسافة واحدة، انعكاسات ذهبية، قبتان بعيدتان.
```text
A calm luminous turquoise river at night with subtle golden ripples, five glowing pearls resting on the water in a gentle arc, soft light pools under each pearl, arched stone bridge silhouette in the far distance with a dome and minaret, deep emerald riverbanks with reeds, starlit sky reflected in the water.
```

### B04-01 — أطلس المتشابهات
- **الملف:** `atlas-constellation.webp` · **الصفحة:** `/mihrab/hifz/atlas`
- **الوصف:** سماء ليلية زمردية عميقة فيها كوكبة نجوم ذهبية مترابطة بخطوط نحيفة (شبكة تشابه)، سُحب خفيفة، قبة بعيدة أسفل الإطار.
```text
A deep emerald night sky becoming a celestial map, a constellation of golden stars linked by thin luminous geometric lines forming elegant Islamic star patterns, faint turquoise nebula dust, a soft crescent moon near the top, the tiny silhouette of a mosque dome and minaret far below on the horizon, painterly atmospheric depth.
```

### B05-01 — معمل التجويد
- **الملف:** `tajweed-lab-hero.webp` · **الصفحة:** `/mihrab/hifz/tajweed`
- **الوصف:** أفق مدينة مساجد وقت السحر (سماء خضراء-تركواز مع ذهب)، على اليمين قوس كبير يحتضن مصحفًا مفتوحًا مضيئًا.
```text
An early-dawn panorama of an Islamic city skyline with many domes and slender minarets silhouetted against a glowing emerald and gold sky, on the right side a large ornate stone arch framing an open blank mushaf on a wooden stand radiating warm light, two brass lanterns beside the arch, soft mist over the city, painterly depth.
```

### B06-01 — خريطة المعنى
- **الملف:** `meaning-hero.webp` · **الصفحة:** `/mihrab/hifz/meaning`
- **الوصف:** قوس بنافذة كبيرة على أفق مسجد، فوانيس معلقة صغيرة، ضوء ذهبي دافئ داخل القوس.
```text
An ornate stone arch framing a distant mosque skyline at golden hour, three small brass lanterns hanging across the arch opening catching warm light, a soft emerald haze, intricate carved geometric frieze at the top of the arch, calm warm light rays entering from the right.
```

### B07-01 — فلك الختمة
- **الملف:** `khatma-orbit-sky.webp` · **الصفحة:** `/mihrab/hifz/khatma`
- **الوصف:** هلال ذهبي كبير في سماء زمردية ليلية، حوله قوس خفيف من 30 نقطة ضوء (فوانيس صغيرة)، نجوم.
```text
A large luminous golden crescent moon in a deep emerald night sky, a faint wide arc of thirty tiny glowing lantern-like lights curving around it like an orbit, scattered fine stars, soft turquoise nebula, the distant silhouette of a mosque dome at the bottom edge, calm and monumental.
```

### B08-01 — حلقة العائلة والمعلّم
- **الملف:** `circle-hero.webp` · **الصفحة:** `/mihrab/hifz/circle`
- **الوصف:** ثلاث حلقات ضوء متداخلة (ذهبي، تركواز، أخضر) كعقد/مصابيح، خلفها قوس حجري هادئ — بدون أي شخص.
```text
Three interlocking luminous rings of warm light — gold, turquoise and soft green — suspended like ornate brass lamp rings inside a quiet carved stone arch, soft glow pooling on the stone, delicate geometric filigree connecting the rings, deep emerald darkness around, serene and intimate.
```

### B09-01 — درع النور
- **الملف:** `shield-hero.webp` · **الصفحة:** `/mihrab/fortress/shield`
- **الوصف:** درع هندسي ثماني الأضلاع مضيء من خطوط ذهبية وتركوازية، بداخله زخرفة نجمية إسلامية، خلفه قوس وأفق مسجد.
```text
A large luminous geometric shield made of interlocking golden and turquoise arabesque lines, an eight-point Islamic star pattern glowing at its center, hovering in front of a carved stone arch with a distant mosque skyline at dusk, warm light radiating outward, deep emerald shadows.
```

### B10-01 — الوعي والرقية
- **الملف:** `ruqyah-hero.webp` · **الصفحة:** `/mihrab/fortress/ruqyah`
- **الوصف:** فجر هادئ: قوس مفتوح وأشعة ضوء ذهبية رقيقة ورفيقة، أغصان خضراء، بلا أي رموز.
```text
A serene dawn scene seen through an open ornate stone arch, soft golden light rays entering from above, gentle green olive branches framing the arch edges, a calm distant skyline of domes, thin morning mist, peaceful emerald and warm gold palette.
```

### B11-01 — المواقيت والقبلة
- **الملف:** `times-hero.webp` · **الصفحة:** `/mihrab/service/times`
- **الوصف:** سماء فجر/غروب بأفق مسجد وهلال رقيق، بوصلة نجمة ذهبية هندسية خفيفة منقوشة في السماء (زخرفة، ليست مؤشر واجهة).
```text
A luminous twilight sky over a mosque skyline with domes and minarets, a thin crescent moon high on the left, faint golden geometric star-and-compass arabesque lines traced in the sky like constellation ornament, soft turquoise and amber horizon glow, deep emerald foreground.
```

### B12-01 — طريق الصلاة
- **الملف:** `prayer-path-hero.webp` · **الصفحة:** `/mihrab/service/prayer`
- **الوصف:** سجادة طويلة مضيئة بنقوش ذهبية تمتد داخل قوس كبير نحو نقطة نور، على جانبيها فوانيس صغيرة موزعة كخطوات، أعمدة رخامية.
```text
A long luminous prayer carpet with intricate gold and turquoise Islamic motifs stretching through a grand stone archway toward a warm glowing light at the far end, rows of small brass lanterns along both sides marking a path, tall carved marble columns, polished reflective floor, deep emerald hall with a hint of mist, no people.
```

### B13-01 — رفيق الصيام والتقويم
- **الملف:** `calendar-hero.webp` · **الصفحة:** `/mihrab/service/calendar`
- **الوصف:** هلال ذهبي كبير وأفق مدينة مساجد ليلًا، فوانيس على الحواف، تكوين هادئ فسيح.
```text
A large ornate golden crescent moon hanging over a beautifully lit mosque skyline at night, minarets and domes softly glowing, two hanging brass lanterns at the upper corners, calm deep emerald sky with fine stars, distant warm city lights reflected on water at the bottom.
```

### B14-01 — ميزان الزكاة
- **الملف:** `zakat-hero.webp` · **الصفحة:** `/mihrab/service/zakat`
- **الوصف:** ميزان نحاسي قديم مزخرف (كفتان متوازنتان) بإطار ذهبي، على رخام داكن، خلفه قوس، عملات ذهبية غير منقوشة متناثرة.
```text
An elegant ornate brass balance scale with two balanced pans, decorated with fine Islamic geometric engraving, standing on dark emerald marble, a few blank gold coins scattered near the base, an arched stone alcove behind with warm lantern light, deep shadows, dignified and calm.
```

### B15-01 — مكتبة الموثوق
- **الملف:** `library-hero.webp` · **الصفحة:** `/mihrab/service/library`
- **الوصف:** قاعة مكتبة خشبية عالية الأرفف بأقواس، كتب كثيرة متنوعة، مصحف مفتوح مضيء على منصة، فانوسان.
```text
A grand old library hall with tall dark wood shelves inside nested stone arches, shelves filled with richly bound books glowing softly, an open blank mushaf radiating warm light on a carved stand in the center foreground, two brass hanging lanterns, warm golden light on aged wood, deep emerald shadows, no readable text on spines.
```

### B16-01 — مصباح الليل
- **الملف:** `night-hero.webp` · **الصفحة:** `/mihrab/fortress/night`
- **الوصف:** سماء ليلية كحلية-زمردية بسحب خفيفة وهلال وفانوس واحد صغير متوهج، أفق هادئ، نجمة واحدة ساطعة.
```text
A tranquil deep night sky blending midnight blue (#0b1230) into emerald, a delicate crescent moon, scattered small stars and one bright star, a single warm glowing brass lantern hanging in the upper right on a thin chain, the soft dark silhouette of a mosque dome and minaret below, thin wisps of cloud lit by moonlight.
```

### B17-01 — مصحف للجميع
- **الملف:** `access-hero-parchment.webp` · **الصفحة:** `/mihrab/service/accessibility`
- **الوصف:** صفحة رقّية كريمية فاخرة بإطار ذهبي مزخرف، **فارغة تمامًا من الكتابة**، على خلفية زمردية داكنة مع إضاءة دافئة من الأعلى.
```text
A luxurious blank cream parchment page (no text, no writing) with an ornate gold arabesque border and a subtle geometric pattern, resting on a deep emerald dark background, soft warm light from above, a hint of shadow under the page, calm and dignified, minimal.
```

### B18-01 — بداية الطريق
- **الملف:** `begin-hero-sunrise.webp` · **الصفحة:** `/mihrab/service/begin`
- **الوصف:** شروق ذهبي خلف أقواس متحدة المركز، طريق حجري مضاء يتقدم خطوة خطوة نحو النور، 7 نقاط ضوء على الطريق.
```text
A warm golden sunrise glowing through a series of nested Islamic stone arches, a gently lit stone path leading step by step toward the light, seven small glowing lanterns placed along the path at intervals, soft green foliage at the base of the arches, hazy golden morning light, hopeful and calm, no people.
```

### B19-01 — بطاقات النور: خلفيات عمودية
- **المجلد:** `client/public/visual-golden/art/mihrab/cards/`
- **المقاس:** **3:4 عمودي** (1024×1365 أو 1536×2048)
- **الاستخدام:** خلفيات «معرض التصاميم» في B19 — **منخفضة التباين** لأن النص القرآني يُرسم فوقها بالـCanvas، فالوسط لازم يكون هادئًا.
- أنماط:
  1. `card-arches.webp` — «محراب نور»: أقواس إسلامية متداخلة ذهبية رفيعة على زمردي عميق.
     ```text
     Vertical background, layered ornate Islamic arches outlined in fine antique gold lines on a deep emerald gradient, subtle geometric star lattice filling the spandrels, soft warm glow at the bottom center, very low contrast in the middle of the frame, no text, no people, no objects, elegant, painterly.
     ```
  2. `card-stars.webp` — «ليل هادئ»: سماء كحلية بنجوم رفيعة وشبكة نجوم هندسية خفيفة.
     ```text
     Vertical background, midnight blue to deep emerald gradient with delicate fine stars and a faint geometric Islamic star lattice, a thin crescent moon at the top, very low contrast in the center, no text, no people, calm, painterly.
     ```
  3. `card-lantern.webp` — «فانوس»: فانوس نحاسي معلق في الركن العلوي، خلفية داكنة دافئة، فراغ في الوسط.
     ```text
     Vertical background, dark warm brown-to-deep-emerald gradient, a single ornate brass lantern hanging in the top right corner glowing softly, the center of the frame empty and very low contrast, soft radial glow, no text, no people, painterly.
     ```
  4. `card-dome.webp` — «قبة»: قبة بعيدة بشبكة هندسية ذهبية رفيعة في الأسفل، سماء هادئة.
     ```text
     Vertical background, pale deep teal gradient sky, the delicate silhouette of a mosque dome and minaret at the bottom edge traced with fine gold geometric lines, the upper two thirds nearly empty and very low contrast, no text, no people, painterly.
     ```
  5. `card-mushaf.webp` — «مصحف»: رخام داكن بحواف ذهبية وزخرفة أرابيسك خفيفة في الأطراف، فراغ وسط.
     ```text
     Vertical background, dark emerald marble texture with faint gold arabesque ornament along the outer edges, the central area calm and empty, soft vignette, no text, no people, painterly.
     ```
  6. `card-reeds.webp` — «نور على ماء»: انعكاسات ذهبية على ماء داكن، أهداب قصب في الأسفل.
     ```text
     Vertical background, dark calm emerald water with soft golden ripple reflections, reeds silhouetted at the bottom edge, gentle glow at the top, very low contrast in the middle, no text, no people, painterly.
     ```

---

## 2) كيف تُستخدم بعد التوليد (اللي هعمله أنا)

1. تُحفظ الملفات بالأسماء أعلاه (WebP، جودة ~82، <250KB) تحت
   `client/public/visual-golden/art/mihrab/` و`.../cards/`.
2. لكل صفحة: `<img class="heroBg" src="/visual-golden/art/mihrab/<id>.webp" alt="" aria-hidden="true" loading="eager" decoding="async" />`
   خلف الـ`heroArt` الحالي، مع طبقة `linear-gradient` تعتيم (زمردي 85% ← شفاف في المنتصف)
   لضمان تباين النص ≥ 4.5:1 على كل المقاسات.
3. تسجَّل في `evidence` بمصدر التوليد (أداة/برومبت/تاريخ) — **لا صور مراجع مالك مُعدّلة** ولا نصوص مولّدة.
4. لوحة B17 الرقّية تُستخدم بتباين منخفض تحت نص المصحف (النص دائمًا من المصحف المحلي).

## 3) اللي مش محتاجه

- **صور UI mockups** (شاشات كاملة) — الواجهة حقيقية وتُبنى بالكود؛ الصور المرسومة للـUI كانت خطوة سابقة فشلت مع مزوّدي الصور، والبديل الأفضل هو اللوحات أعلاه.
- **أيقونات/لوجو** — موجودة.
- **نصوص أو آيات داخل الصور** — ممنوعة نهائيًا (تُعرض من النص الحقيقي في التطبيق).

---

## 4) حالة التسليم — الدفعة الأولى من لوحات المالك (2026-12-25)

الـ ZIP الذي أرسله المالك (`ya rasoollallah.zip`) فيه **21 لوحة PNG**. تم فحص كل لوحة
على حِدة (تكبير + تدقيق نص/أشخاص/لوجو)، وتحويل المقبول منها إلى WebP عبر
`scripts/mihrab-artwork-build.mjs`، وسجل كامل بالـ SHA-256 في
[`ARTWORK_MANIFEST.json`](./ARTWORK_MANIFEST.json).

### اللوحات المُركَّبة (15 لوحة hero + 5 خلفيات بطاقات)

| الملف | الصفحة | الصفحة (route) | ملاحظة |
|---|---|---|---|
| `hub-hero-arch.webp` | HUB | `/mihrab` | داخل تجويف المحراب (niche) |
| `hifz-arches-lanterns.webp` | B01 | `/mihrab/hifz` | خلف مشهد القوس |
| `river-pearls.webp` | B03 | `/mihrab/hifz/river` | خلف شريط اللآلئ |
| `atlas-constellation.webp` | B04 | `/mihrab/hifz/atlas` | خلف كوكبة الآيات |
| `tajweed-lab-hero.webp` | B05 | `/mihrab/hifz/tajweed` | |
| `cards/card-lotus.webp` (مُعاد استخدامها) | B06 | `/mihrab/hifz/meaning` | شريط من أعلى اللوحة العمودية — فانوس + قبة ومآذن |
| `khatma-orbit-sky.webp` | B07 | `/mihrab/hifz/khatma` | |
| `circle-hero.webp` | B08 | `/mihrab/hifz/circle` | |
| `shield-hero.webp` | B09 | `/mihrab/fortress/shield` | |
| `ruqyah-hero.webp` | B10 | `/mihrab/fortress/ruqyah` | |
| `times-hero.webp` | B11 | `/mihrab/service/times` | |
| `prayer-path-hero.webp` | B12 | `/mihrab/service/prayer` | |
| `cards/card-crescent.webp` (مُعاد استخدامها) | B13 | `/mihrab/service/calendar` | `position="50% 22%"` — الهلال ظاهر أعلى الشريط |
| `zakat-hero.webp` | B14 | `/mihrab/service/zakat` | |
| `library-hero.webp` | B15 | `/mihrab/service/library` | **مقصوصة من أعلى 48%** — الكتاب المفتوح في اللوحة الأصلية يحمل سطور خط مولّد (مرفوض) |
| `night-hero.webp` | B16 | `/mihrab/fortress/night` | |
| `begin-hero-sunrise.webp` | B18 | `/mihrab/service/begin` | |
| `cards/card-arches.webp` | B19 | `/mihrab/service/cards` | خلفية بطاقة (id 5) |
| `cards/card-dome.webp` | B19 | `/mihrab/service/cards` | خلفية بطاقة (id 6) |
| `cards/card-lantern.webp` | B19 | `/mihrab/service/cards` | خلفية بطاقة (id 7) |
| `cards/card-lotus.webp` | B19 | `/mihrab/service/cards` | خلفية بطاقة (id 8) |
| `cards/card-crescent.webp` | B19 | `/mihrab/service/cards` | خلفية بطاقة (id 9) |

### مرفوض (مخالفة قاعدة «لا نص مولّد داخل الصورة»)

| المصدر | السبب | القرار |
|---|---|---|
| `a9903dc7` (فانوس + مصحف مغلق + مسبحة) | ميدالية غلاف المصحف فيها **خط عربي مولّد** | **لم يُشحن** — مسجّل في `rejected` بالمانيفست |
| كتاب المكتبة في `97659545` | صفحات الكتاب فيها سطور خط مولّد | **قُصّت من اللوحة** (أعلى 48% فقط) |

### ناقص (لم تصل لوحاته بعد)

| اللوحة | الصفحة | البديل الحالي |
|---|---|---|
| `fortress-city.webp` + `fortress-gate.webp` | B02 `/mihrab/fortress` | SVG مسطّح (fallback) |
| `access-hero-parchment.webp` | B17 `/mihrab/service/accessibility` | SVG مسطّح |
| `hub-verse-scroll.webp` | HUB «آية اليوم» | CSS |

> B06 وB13 كانا بدون لوحة مخصّصة، فاستُخدمت لهما **شريط من لوحتَي البطاقات العموديتين**
> (`card-lotus` لـB06، `card-crescent` لـB13) بعرض الهيرو — مُسجَّل هنا بصراحة كإعادة استخدام
> مؤقتة لحد ما توصل لوحات مخصّصة لهما. B17 تُرك بدون لوحة عمدًا: أي لوحة متاحة
> (فانوس/زهور) تُفقِد العنوان تباينه على خلفية «مصحف للجميع» الكريمية.

### كيف تعمل الطبقة

- `client/src/visual-golden/components/mihrab/MihrabPlate.tsx` — عنصر `<span class="mh-plate">`
  فيه `<img>` زخرفي `aria-hidden` + `onError` يحذف نفسه (فيرجع الـSVG المسطّح تلقائيًا).
- `client/src/visual-golden/styles/mihrab-artwork.css` — التموضع (`inset:0; z-index:0`) وطبقة
  التعتيم (`scrim="soft|default|strong"`). المحتوى الحقيقي فوقه دايمًا (`z-index:1`)، وبالتالي كل
  النصوص العربية (العناوين، الآيات، الأرقام، الأزرار) تبقى DOM حقيقي.
- B19: الخلفيات الخمس الجديدة أُضيفت **بعد** الخلفيات التدرّجية (ids 5..9) حتى لا تتغير
  خلفيات البطاقات المحفوظة سابقًا في `localStorage`؛ الـCanvas export يرسمها بـ`draw cover`
  ثم طبقة تعتيم قبل الآية.
