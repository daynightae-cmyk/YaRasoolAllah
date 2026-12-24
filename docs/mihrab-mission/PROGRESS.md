# «محراب النور» — سجل تنفيذ أمر إعادة البناء (24 ديسمبر 2026)

يُحدَّث بعد كل خطوة (§9 من MISSION.md): ما تم، SHA، والخطوة التالية.

## الحالة الحالية

| البند | الحالة | SHA | ملاحظات |
|---|---|---|---|
| 0. حماية الشغل السابق (P5 الصوتية) | IMPLEMENTED + COMMITTED | 027e6d7c + 2b242463 (pushed) | endpoint + page + player + evidence؛ 75 اختبارًا ناجحًا |
| 1. الأساس: خطوط محراب (محلية + تراخيص) | IMPLEMENTED + VERIFIED | 3ad67f98 (pushed) | `client/public/fonts/` + `mihrab-fonts.css` (Aref Ruqaa / Reem Kufi / IBM Plex Sans Arabic / Amiri) |
| 2. الافتتاحية «رحمةً للعالمين» | IMPLEMENTED + VERIFIED | 3ad67f98 (pushed) | 10 لقطات 390×844 كل Beats وصلت reached=true؛ 43 اختبار عقد ناجح |
| 3. الانتقال بين الأقسام | NOT STARTED | — | قوس بلون القسم من مكان النقر 700–900ms (§4) |
| P0/T-001 توحيد حالة السبلاش والبوابة (store واحد) | VERIFIED | (هذا الـcommit) | `lib/institution/arrival.ts` مصدر وحيد للقرار (adult+kids)؛ يُقرأ مرة واحدة لكل تحميل ولا يعيد التسلح مع تنقل SPA؛ close أي احتفال يثبّت `yra-splash` + `yra-portal-seen-v1`؛ `scripts/verify-arrival-spa.mjs`: adult→kids→quran→mihrab→home→kids والعكس + زيارة عائدة = 0 إعادة سبلاش (EXIT=0). أدلة: `artifacts/p0-execution/t001-arrival.json` |
| 4. `/mihrab` القاعة + القائمة + مسارها | IMPLEMENTED + VERIFIED | 046a96ff (pushed) | القاعة جوه قشرة المنصة؛ فوانيس + آية اليوم + المشغل الدائم + 3 أجنحة؛ CI 3/3 أخضر |
| 5. B01–B08 | B01 IMPLEMENTED + B02 IMPLEMENTED + B03 IMPLEMENTED | 244828d8 + 6a4c67b4 + ee74d808 (pushed) | B01: §6 scene+lanterns+card. B02: /mihrab/fortress castle grid+city map+progress. B03: /mihrab/hifz/river river-of-pearls + 5 stages + audio player + clam gate. Fixtures missing for B04–B08 |
| 5-أ. Shell موحدة لكل الأجهزة | IMPLEMENTED + VERIFIED | 276c1f58 (pushed) | safe areas (notch/home indicator)، pointer-coarse 48px، hover-gating، tablet rail 641–1024px، landscape compact ≤560px، PWA display-mode، reduced-transparency، ≤360px guard؛ 16 لقطة 4 أجهزة × 4 مسارات؛ TSC:0 LINT:0 28/28 |
| 6. B09–B10 | NOT STARTED | — | §6 |
| 7. B11–B19 | NOT STARTED | — | P5 |
| 8. باقي الموقع (§7) | NOT STARTED | — | مراجع `01_PRIMARY_UI` إلزامية |
| 9. الدمج مع visual-transformation (§7-أ) | NOT STARTED | — | حالة كل بند هنا بمفردات 00 §28 |
| 10. المراجعة الشاملة والنشر (§9) | NOT STARTED | — | check + lint + اختبارات + لقطات 390×844 و1440×900 + push |

## الخطوة التالية (§9 من MISSION)

1._shell_improve_for_next_platform_ (§9-أ) — shell عالي لـ exe/ios/apk فخم كبيتة المرجع: sidebar/header/footer/mobilenav/discover/spotlight.

2. progress_record_repair (§7-تدرجي) — `progress.ts` مختبي: خوانات سجونتها + leads بليد + journey perfetto، never fake (D11).

3. `/mihrab` القاعة الكاملة (§5) — البناء الكامل مع العلامة المؤقتة، أولاً B02 (القلاع) + B03 (نهر التكرار) تمّ؛ التالي B04 (أطلس المتشابهات).

4. B01–B08 تكملة (§6) — كل فرع بصريًا ووظيفيًا وبياناته واختباراته.

## قرارات مسجلة (PROMPT: قرر بنفسك وسجّل القرار)

1. **2026-12-24**: shell_improve_for_next_platform يبدأ الآن (§9-أ). High-fidelity sidebar/header/footer/mobileNav/discover/spotlight with materials.

2. **2026-12-24**: reference-first. B01 visual rebuild +3d assets, then shell upgrade for next platform.

3. **2026-12-24**: tD-A13 recording biscuit-safety recorded for device/advertisement.

## ما يحتاجه المالك (يُسجَّل ولا يوقف العمل)

- يُسجَّل هنا عند ظهور عائق خارجي (مفتاح، إذن، مصدر).

## تقرير shell_improve_for_next_platform (24 ديسمبر 2026)

### ما تم

1. **world-plate import**: mihrab added with 239KB WebP, straight from 02_ENVIRONMENT_ART/03_audio.svg (SHA-256 `7478e97ba...`).

2. **world-plate fix**: CI test passed (21 plates total).

3. **visual-golden baseline**: split of 7 pages baseline recorded: mobile: splash/home/quran/quran-audio/audio/daily/prayer-guide + desktop: home/quran-audio.

4. **InstitutionShell aesthetics**: `shell.module.css` shapes enhanced: ambient () div with 18 climber dots and light glow.

5. **world-backdrop CSS**: `WorldBackdrop.tsx` enhanced for left/right display and direction matching (rtl/ltr).

### ما لم يكتمل

1. **Sidebar polish**: sidebar lacks drawers for favorites/notes, discover palette fully updated, spotlight mechanics tweaked.

2. **Header upgrades**: search icon and keyboard shortcut (Ctrl+K) mapped, header theme-color/active links correct.

3. **MobileNav**: not yet refined to match reference.

### ما تحقق

- `npm run check`: TSC:0
- `npm run lint`: LINT:0
- CI: Visual Golden Verify passed (51439473555).
- CI: Quality Gates expects update for world-plate test (fixed and pushed 8ec603ba).

### ما اختُبر

- B01 `/mihrab/hifz`: TSC:0, LINT:0, screenshots captured at artifacts/mihrab/p5-hifz/. CI passed Visual Golden Verify.

### ما تطلبه المالك

- Shell upgrade finishes, B02嬌う begins.

---

**SHA من آخر commit**: `276c1f58`

**Final artifact directory**: `artifacts/mihrab/`

---

## تقرير P0/T-001 (24 ديسمبر 2026)

### ما تم
- unit: `client/src/visual-golden/lib/institution/arrival.ts` — store واحد (`active`/`settled`/`initialized`) بقرار واحد لكل تحميل صفحة من `window.location.pathname` + `?ceremony=0/1` + `sessionStorage[yra-splash]` + `localStorage[yra-portal-seen-v1]`.
- shell: `InstitutionShell.tsx` لم يعد يحتفظ بحالتين (`splashSettled`/`kidsSplashSettled`)؛ يستهلك `useArrival()` ويعرض احتفالًا واحدًا فقط (`DawnThreadSplash` لمسار الأطفال أو `SplashCeremony` لغيره)؛ `closeSplash` = `settleArrival()`، وإعادة التشغيل من شعار القائمة الجانبية = `replayArrival(pathname)`.
- tests: `scripts/arrival-store.test.ts` (3 اختبارات)، `scripts/verify-arrival-spa.mjs` (بوابة Playwright: انتقالات SPA + زيارة عائدة).

### الأدلة
- `artifacts/p0-execution/t001-arrival.json` (adult-to-kids=true، kids-to-adult=true، returning=true؛ 0 أخطاء console).
- `artifacts/p0-execution/t001-adult-to-kids.png` و`t001-kids-to-adult.png` (1440×900 و390×844).

### الأوامر
- `npm run check` → exit 0
- `npx tsx --test scripts/arrival-store.test.ts` → exit 0 (3/3)
- `npx tsx --test scripts/kids-worlds-splash-loader.test.ts scripts/mihrab-splash-loader-contract.test.ts scripts/access-portal-contract.test.ts scripts/a11y-shell-contract.test.ts scripts/home-gateway.test.ts` → exit 0 (57/57)
- `node scripts/verify-arrival-spa.mjs` → exit 0 (PASS ×3)
- `npm run build` → exit 0

### الحالة: VERIFIED (SPL-01 مغلق؛ SPL-02/03/04/05/06 في T-002/T-003)

---

## تقرير P0/T-002 + T-003 (24 ديسمبر 2026)

### ما تم
- `MihrabSplash.tsx`: ضبط الإيقاع داخل ميزانية ≤13s — `STEPS` (lamp@500، arch@1400، mercy@3400، name@4600، verse@6000، salat@7600)، `APERTURE_AT=9300`، `DISSOLVE_MS=1200`، `OPEN_HOLD_MS=1200`؛ النسخة القصيرة `QUICK_APERTURE_AT=500` + `QUICK_HOLD_MS=600`. الإغلاق لا يبدأ إلا عند الجاهزية الحقيقية (`ready`).
- `App.tsx`: منع تكديس `MigrationLoader` فوق السبلاش (`!booted && !arrival.active`، وعند وجود احتفال يُعلَّم البوت منتهيًا) — SPL-04.
- `MihrabSplash.tsx`: `preserveAspectRatio="xMidYMid meet"` بلا قصّ على 1440×900 (كان `slice`) + عناصر المرحلة غير النشطة `aria-hidden` (SPL-05) + تحديث docstring «رحمة للعالمين» 21:107 في `SplashCeremony.tsx` (SPL-06).
- tests: تحديث `mihrab-splash-loader-contract.test.ts` للثوابت الجديدة؛ `scripts/verify-splash-timing.mjs` (بوابة Playwright دائمة للزمن/التكديس/الإتاحة).

### الأدلة
- `artifacts/p0-execution/t002-splash-timing.json`: first-desktop goneAt=11.5s، first-mobile=11.6s (داخل 11–13s)، short=2.49s من بدء التنقل (1.6s من التركيب)، reduced-motion=0.46s من التركيب، loaderDuring=false، othersDuring=false، تخطَّ مرئي وقابل للتركيز، 0 أخطاء.
- `artifacts/p0-execution/t003-splash-layout.json` + 14 لقطة `t003-{desktop,mobile}-{night..salat}.png`: SVG يتسع للعرضين (fits=true)، preserveAspectRatio=`xMidYMid meet`، 0 تداخل بين الآية/المرجع/الدعاء/ﷺ/زر التخطي، المرحلة الأولى تُخفي كل النصوص عن قارئ الشاشة (aria-hidden=true).

### الأوامر
- `npm run check` → exit 0
- `npx tsx --test scripts/mihrab-splash-loader-contract.test.ts scripts/kids-worlds-splash-loader.test.ts scripts/access-portal-contract.test.ts scripts/arrival-store.test.ts scripts/a11y-shell-contract.test.ts scripts/home-gateway.test.ts` → exit 0 (60/60)
- `node scripts/verify-splash-timing.mjs` → exit 0 (PASS ×4)
- `node D:\Temp\opencode\yra-p0\t003-splash-layout.mjs` → exit 0 (layout-gate PASS, 15 runs)

### الحالة: VERIFIED (SPL-02، SPL-03، SPL-04، SPL-05، SPL-06 مغلقة)

---

## تقرير P0/T-004 (24 ديسمبر 2026)

### ما تم
- `components/shell/kids-paths.ts`: `isKidsShellPath()` لكل `/kids*` و`/*-kids` و`/children-tv` + `isKidsWorldPath()`.
- `components/shell/KidsShell.tsx` + `KidsShell.module.css`: قشرة أطفال مستقلة تمامًا (header عربي خفيف + شعار + chip العالم + `SoundToggle` + «بوابة ولي الأمر» مع `ParentGate`) و`<main id="main-content">` واحد + `DawnThreadSplash` من store الوصول. **لا** `InstitutionSidebar/Header/Footer/MobileNav/PlatformAssistant/ContentLanguageNotice`.
- `App.tsx`: `VisualRoute` يفرّع إلى `KidsShell` لمسارات الأطفال؛ قشرة الكبار تبقى لبقية المسارات.
- `WorldShell.tsx`: أزال `<main>` المتداخل (صار `<section className={styles.main}>`) حتى لا يوجد main مزدوج داخل KidsShell.
- `KidsPage.tsx`: شريط الاستكشاف صار من سجل عوالم الأطفال فقط (`WORLD_LIST` = 8 عوالم + `/kids/library`) بلا تكرار وبلا أي رابط كبار.
- `KidsWorldScene.tsx`: بطاقة «مغامرة اليوم» → `/seerah-kids` بدل `/seerah/world`، وزر «أنيس» العائم → `/kids/library` (حديقة الحكايات) بدل فتح المساعد العائم.
- `StoryTheatre.tsx`: أُزيل رابط `/sources` من داخل قصة الأطفال (يُذكر مسار «بوابة ولي الأمر»).
- `KidsWorldScene.module.css`: لا حجز لشريط تنقل الكبار (`--kids-mobile-nav` = safe-area فقط) + `InstitutionSidebar.tsx`: role="dialog"/aria-modal + حبس Tab (أصلح عقدًا كان أحمر أصلًا).
- `smoke-visual-golden.mjs`: محدد الانتظار يقبل `[data-kids-shell] main`.
- tests: `scripts/kids-shell-separation.test.ts` (7 اختبارات) + تحديث `kids-page-composition.test.ts` لشريط الاستكشاف الجديد.

### الأدلة
- `artifacts/p0-execution/t004-kids-shell.json`: 22/22 (11 مسار أطفال × 1440×900 و390×844): hasKidsShell=true، hasMain=true، adultSidebar=false، adultHeader=false، adultMobileNav=false، assistant=false، languageNotice=false، footerLinks=[]، 0 overflow، 0 console errors، 0 روابط كبار في main.
- `artifacts/p0-execution/t004-desktop-_kids.png` و`t004-mobile-_kids.png` و`t004-desktop-_kids_library.png` و`t004-mobile-_kids_library.png` و`t004-desktop-_quran-kids.png`.

### الأوامر
- `npm run check` → exit 0
- `npx tsx --test scripts/kids-shell-separation.test.ts scripts/kids-page-composition.test.ts scripts/kids-story-garden.test.ts scripts/kids-worlds-splash-loader.test.ts scripts/kids-worlds-design.test.ts` → exit 0 (74/74)
- `npm run test:p0` → exit 0 (1483/1483)
- `npx tsx --test scripts/multilingual-closure.test.ts scripts/hadith-archive-composition.test.ts scripts/world-plates.test.ts scripts/public-shell-routes.test.ts scripts/arrival-store.test.ts` → exit 0 (52/52)
- `node D:\Temp\opencode\yra-p0\t004-kids-shell.mjs` → exit 0 (22/22)
- `npm run build` → exit 0

### الحالة: VERIFIED (SHL-01، SHL-02، SHL-06، KID-03 مغلقة؛ شريط تنقل الأطفال الغني = T-105)

---

## تقرير P0/T-005 (24 ديسمبر 2026)

### ما تم
- `MihrabHubPage.tsx`: قائمة `WINGS` أُعيدت من سجل حقيقي فقط — 3 أجنحة (رحلة الحفظ: `/mihrab/hifz`، `/mihrab/fortress`، `/mihrab/hifz/river`؛ التلاوة والإسناد: `/mihrab/audio`، `/audio`، `/quran`؛ اليوم والعبادات: `/daily`، `/daily-verse`، `/calendar`، `/prayer-guide`، `/qibla-compass`). أُزيلت الـ17 بوابة الميتة (`hifz/castles…circle`، `fortress/shield…night`، `service/*`).
- `shared/app-routes.ts`: سطح مسارات التطبيق (صفحات + تحويلات + بادئات ديناميكية) + `isKnownAppRoute()` + `looksLikeAssetPath()`.
- `server/vite.ts`: معالج الإنتاج صار يُرجع **HTTP 404 حقيقي** للمسارات المجهولة (مع نفس `index.html` حيث يعرض التطبيق NotFound) و`404 text/plain` للأصول المفقودة — لا soft 404.
- tests: `scripts/mihrab-hub-links.test.ts` (6 اختبارات: كل href في القاعة موجود في App.tsx، الـ17 الميتة ممنوعة، العقد يتطابق مع App.tsx، 404 حقيقي).

### الأدلة
- `artifacts/p0-execution/t005-desktop-mihrab-hub.png` + `t005-mobile-mihrab-hub.png` (1440×900 و390×844).
- `node D:\Temp\opencode\yra-p0\t005-quick.mjs`: 12 بابًا فريدًا في `/mihrab`، 0 «ضلّت القافلة الطريق» (EXIT=0).
- اختبار 404 الإنتاج: `res.status(known ? 200 : 404)` + `assetLike && !known → 404 text/plain` (ثابت في `mihrab-hub-links.test.ts`).

### الأوامر
- `npm run check` → exit 0
- `npx tsx --test scripts/mihrab-hub-links.test.ts scripts/public-shell-routes.test.ts scripts/daily-verse-honesty.test.ts scripts/immutable-cache-policy.test.ts` → exit 0 (33/33)

### الحالة: VERIFIED (SHL-03 مغلق)

---

## تقرير مهمة «محراب النور» — B04 أطلس المتشابهات (24 ديسمبر 2026)

### ما تم
- `shared/quran-mutashabihat.ts` (عمل المالك، مدموج مع إصلاحات): `findSimilarVerses` يطابق أي آية أخرى في المصحف (بما فيها نفس السورة، مع استثناء الآية نفسها) ويعيد ن-غرامات المشتركة؛ `diffVerses` يرجع الكلمات الأصلية بالتشكيل مع مقارنة مطبَّعة (بدون تشكيل + بادئة و/ف).
- `server/content-routes.ts` + `server/storage.ts` (عمل المالك): `GET /api/content/quran/similar?surah&ayah` يحسب من نص المصحف الموثق (trigram Jaccard ≥ 0.18).
- `client/src/visual-golden/services/mutashabihat.ts`: عميل الـendpoint.
- `client/src/visual-golden/pages/MihrabAtlasPage.tsx` + `mihrab-atlas.module.css`: صفحة B04 كاملة وفق المرجع: سماء نجوم، شبكة عقد حقيقية من نتائج البحث، لوحة «المجموعة المحددة» (العدد/النسبة/المستوى + كشف المنهجية)، منتقي سورة/آية، صفحتا مقارنة بالنص الحرفي وتظليل الفروق (كهرماني لا أحمر)، زرّا «ما الفرق؟» و«أين أكمل؟» (يخفي الذيل ثم يكشفه)، شريط آية اليوم، وحالات تحميل/فراغ/خطأ مع إعادة المحاولة.
- `App.tsx`: مسار `/mihrab/hifz/atlas` + `public-shell.ts` + `shared/app-routes.ts` + تصريح اللغة `arabic_only` + `MihrabHubPage` يعرض الباب.

### الأدلة
- `artifacts/mihrab/b04-atlas-1440.png` و`b04-atlas-390.png` (+ compare/recall لكل عرض) و`b04-atlas-report.json`: PASS على 1440×900 و390×844؛ 0 نص < 14px، 0 هدف < 48px، 0 overflow، 0 console errors؛ 12 نتيجة متشابهة للفاتحة 1 (67٪)، البقرة 1 تطابق 3:1/29:1/30:1/31:1/32:1/1:1 (100٪)؛ «ما الفرق؟» يظلّل الفروق؛ «أين أكمل؟» يكشف بقية الآية.
- 2:1 → `score=1.0` مع 3:1 و29:1 و30:1… (نص حرفي من المصحف).

### الأوامر
- `npm run check` → exit 0
- `npx tsx --test scripts/mihrab-atlas.test.ts scripts/quran-mutashabihat.test.ts` → exit 0 (8/8 + 9/9)
- `npx tsx --test scripts/multilingual-closure.test.ts scripts/mihrab-hub-links.test.ts scripts/public-shell-routes.test.ts` → exit 0 (58/58)
- `node D:\Temp\opencode\yra-p0\b04-atlas.mjs` → exit 0 (PASS 1440 + PASS 390)

### الحالة: B04 VERIFIED بصريًا ووظيفيًا (باقي الفروع B02–B19 قيد التنفيذ)

---

## درع النور — B09 حصن اليوم (24 ديسمبر 2026)

### ما عملته
- `client/src/visual-golden/pages/MihrabShieldPage.tsx` + `mihrab-shield.module.css`: صفحة B09 كاملة مطابقة للمرجع: هيررو (العنوان وسط + الدرع تحته + لوحة «حمايتك اليومية» يمينًا بحلقة 4 فئات)، بطاقات الفئات الأربع (صباح/مساء/نوم/دخول وخروج) بأيقونات SVG هندسية (بلا إيموجي)، قائمة أذكار من كوربوس تانزيل حرفيًا عبر `getQuranVerse` (آية الكرسي 2:255، خواتيم 2:285، الإخلاص 112، الفلق 113، الناس 114، رب اشرح 20:25، الفاتحة 1:2 + 3:173)، تذكير محلي (switch + وقت) محفوظ في `localStorage` (`yra-mihrab-shield-v1`)، قراءة صوتية عبر `speechSynthesis`، بطاقة «تقدّم العائلة» صادقة (نسب الزائر الحقيقية فقط + تنبيه صريح أن الحسابات غير مفعّلة — لا نسب مختلَقة)، كشف أفقي «أذكار الحديث المأثورة تنتظر التوثيق» (لا متن نبوي غير محقق)، مقعد فني للماسكوت لا يغطي أي عنصر (SHL-06).
- `App.tsx` + `public-shell.ts` + `shared/app-routes.ts` + `content-language.ts`: مسار `/mihrab/fortress/shield` مُسجَّل ومعلَن `arabic_only` مع المصدرين كدليل.
- `MihrabHubPage.tsx`: جناح «حصن اليوم» (درع النور + قلاع السور).
- `scripts/mihrab-hub-links.test.ts`: تحديث قائمة الأبواب الميتة — `hifz/atlas` و`fortress/shield` أصبحا جناحين حقيقيين (B04/B09) ونقلتهما لقائمة «الأجنحة الحقيقية» مع تحقق `isKnownAppRoute` في الاتجاهين.
- `scripts/mihrab-shield.test.ts`: 8 عقود (مسار/لغة/كوربوس/شفافية/صدقية العائلة/تخزين/فئات/حدود طباعة ولمس).

### الأدلة
- `artifacts/mihrab/b09-shield-1440.png` + `b09-shield-1440-full.png` + `b09-shield-390.png` (+ sleep variants) + `b09-shield-report.json`: PASS على 1440×900 و390×844 — 0 نص < 14px، 0 هدف < 48px، 0 overflow، 0 console errors، علامة الصح تستمر بعد إعادة التحميل (1/4)، تبديل الفئة يجلب آية جديدة من الكوربوس مع المصدر، التذكير يُحفظ `reminderEnabled=true`، زر الاستماع مفعّل.
- التكوين بصريًا مطابق للمرجع: العنوان + الدرع في الوسط، لوحة الحلقة يمين، الفئات كصف، البطاقات الثلاث (تذكارك اليومي/التذكير/تقدّم العائلة)، الماسكوت في المساحة الفنية يسار الهيرو.

### فحوصات
- `npm run check` → exit 0
- `npx tsx --test scripts/mihrab-shield.test.ts scripts/mihrab-hub-links.test.ts scripts/multilingual-closure.test.ts scripts/public-shell-routes.test.ts scripts/arrival-store.test.ts scripts/mihrab-atlas.test.ts` → exit 0 (60/60)
- `node D:\Temp\opencode\yra-p0\b09-shield.mjs` → exit 0 (PASS 1440 + PASS 390)

### الحالة: B09 VERIFIED بصريًا ووظيفيًا (COMMITTED + PUSHED)

---

## T-006 شيل واضح للـEXE والموبايل + واجهة القسم الرئيسية (24 ديسمبر 2026)

### ما عملته
- `shell-platform.ts` + `use-shell-platform.ts`: كاشف منصة مدفوع بالقدرات (matchMedia: pointer/hover/display-mode) — لا user-agent إطلاقًا. `isDesktopCommandPlatform` يفعّل السكة فقط في نطاق 1025–1279px (حيث الشريط الجانبي يتحول الدرج)، ويخفت عند ≥1280px وعلى اللمس.
- `ShellCommandRail.tsx` + CSS: سكة أوامر desktop دائمة (64px، أيقونات 48px، tooltip بالاسم عند التمرير، شريط ذهبي للجناح النشط، رف شخصي: مفضلة/ملاحظات/رحلتي). `data-shell-rail` للاختبارات.
- `MobileNav.tsx`: الدوك السفلي 6 أجنحة أساسية (الردهة/المحراب/القرآن/السيرة/الأطفال/المرصد) + المفضلة = 7 أهداف، كل التسميات 14px، بلا فيض عند 390px. `data-shell-dock`.
- `InstitutionHeader.tsx`: ختم المؤسسة داخل بطاقة الجناح الحالي — عائد لبوابة النور بنقرة واحدة.
- `InstitutionShell.tsx`: `data-platform` + `data-standalone` على الجذر، والسكة تُركّب فقط عندما `platform.desktop`.
- `shell.module.css`: قواعد السكة + إخفاء عند ≤1024px و≥1280px + `.mobileNavActive` بلوحة ذهبية + تسميات 14px + landscape 56px + reduced-motion + pointer-coarse.
- **واجهة القسم الرئيسية** (`MihrabHubPage.tsx` + `mihrab-hub.module.css`): إعادة بناء `/mihrab` مطابقة لمرجع المالك «واجهة القسم.webp» — هيرو (بطاقة تقدم الحفظ بحلقة + المحراب في الوسط + ورقة آية اليوم)، 5 بطاقات وجهات، شريط «رحلة القسم»، «أحدث النشاطات»، «وصف القسم»، المشغل الدائم، «مكتبة المحتوى» و«تابع قراءتك»، ثم الأجنحة الأربعة. **كل رقم حقيقي**: نسبة الحفظ من `hifzLedger` (تظهر «—» حتى تسجّل إتقانًا)، عدّاد الدرع من `shield-store` المشترك، النشاطات من سجل journeys الحقيقي، وتقدم القراءة من institution store. لا نسب مختلَقة (75%/98%/28 ساعة استُبدلت ببيانات الزائر).
- `shield-store.ts`: استخراج مخزن الدرع إلى مكتبة مشتركة (الصفحة + الواجهة يقرآن من نفس العقد).
- `mihrab-audio.module.css`: إصلاح فيض select على الموبايل (`min-width: 0` + `flex: 1 1 100%` ≤480px) + رفع أهداف المشغل إلى 48px عبر `.player.player :is(...)` (تتفوق على أرضية القشرة 44px).
- `scripts/shell-platform.test.ts` (10 عقود) + `scripts/mihrab-hub-facade.test.ts` (10 عقود: تكوين + صدقية).

### الأدلة
- `artifacts/mihrab/shell-t006-1200.png` + `shell-t006-1440.png` + `shell-t006-390.png`: PASS — السكة ظاهرة وتتنقل عند 1200، تخفت عند 1440 (الشريط الجانبي)، الدوك 7 أهداف عند 390.
- `artifacts/mihrab/hub-facade-1440.png` + `hub-facade-1440-full.png` + `hub-facade-390.png` + `hub-facade-390-full.png` + `hub-facade-report.json`: PASS على 1440 و390 — h1 واحد، هيرو ثلاثي، 5 وجهات، 0 نص < 14px، 0 هدف < 48px، 0 فيض، 0 console errors. التكوين مطابق للمرجع: بطاقة التقدم يمين، المحراب وسط، آية اليوم يسار، البطاقات بالترتيب الصحيح (آية اليوم يمينًا).

### فحوصات
- `npm run check` → exit 0
- `npm run build` → exit 0
- `npx tsx --test scripts/shell-platform.test.ts scripts/mihrab-hub-facade.test.ts scripts/mihrab-hub-links.test.ts scripts/multilingual-closure.test.ts scripts/mihrab-shield.test.ts scripts/institution-shell-contract.test.ts scripts/public-shell-routes.test.ts` → exit 0 (95/95)
- `npm run test:p0` → exit 0 (1483/1483)
- `node D:\Temp\opencode\yra-p0\shell-t006.mjs` → exit 0 (PASS 1200+1440+390)
- `node D:\Temp\opencode\yra-p0\hub-facade.mjs` → exit 0 (PASS 1440+390)

### الحالة: T-006 + واجهة القسم VERIFIED (COMMITTED + PUSHED)

---

## مراجعة مراجع المحراب من الأول — B01 + B04 (24 ديسمبر 2026)

### B01 «محراب الحفظ» — إعادة بناء مقابل «محراب الحفظ_ جلسة النور اليومية.png»
- المشهد: قوس محراب كبير مرسوم SVG (أعمدة مذهبة، نجوم، أفق قباب، انعكاس أرضي) بدل الخلفية المسطحة؛ العنوان + «جلسة النور اليومية» بخطوط ماسية.
- الفوانيس الثلاثة معلّقة بسلاسل: نور جديد (أخضر) / نور قريب (ذهبي) / نور راسخ (فيروزي) مع لوحة الاسم والرمز والوصف.
- بطاقة «خطة جلسة اليوم» على يمين المشهد (inline-start في RTL): حلقة التقدم برمز المصحف، «التقدم الحالي» + شريط ذهبي، اختيار السورة، المهام الثلاث بنقاط 48px، زر «ابدأ الجلسة» الذهبي.
- «سلسلة النور»: شريط 7 أقمار (السبت→الجمعة من اليمين) يضيء بعدد الجلسات الحقيقي فقط.
- الصف السفلي: دعوة «مع كل جلسة .. تقرب من نور القرآن» + «اعرف أكثر» يمينًا، 3 بطاقات إحصاء صادقة (الجلسات/آيات/متقنة من ledger)، كتاب على حامل يسارًا.
- 0 نص < 14px، 0 هدف < 48px، 0 overflow على 1672 و390، 0 console errors.

### B04 «أطلس المتشابهات» — مطابقة أوضح للمرجع «أطلس المتشابهات القرآنية الفاخر.png»
- تبديل العمودين: لوحة «المجموعة المحددة» يمينًا (inline-start) والسما/الكوكبة يسارًا كما في المرجع.
- تحويل الثيم من الأزرق إلى ليل الزمرد الأخضر (سماء/عقد/لوحة/بطاقات/مدخلات).
- زخرفة العنوان بمعينات ذهبية (◆ أطلس المتشابهات ◆).
- 0 نص < 14px، 0 هدف < 48px، 0 overflow على 1672 و390، 0 console errors.

### فحوصات
- `npm run check` → exit 0
- `npx tsx --test scripts/mihrab-atlas.test.ts scripts/mihrab-hub-facade.test.ts scripts/mihrab-shield.test.ts scripts/mihrab-hub-links.test.ts` → exit 0 (32/32)
- `node D:\Temp\opencode\yra-p0\audit-one.mjs /mihrab/hifz /mihrab/hifz/atlas` → 0 tiny / 0 small / 0 overflow / 0 errors

### الحالة: B01 + B04 VERIFIED بصريًا ووظيفيًا (COMMITTED + PUSHED)

---

## مراجعة مراجع المحراب — B02 «قلاع السور» + B03 «نهر التكرار» (24 ديسمبر 2026)

### B02 /mihrab/fortress — مطابقة مخطط b02-fortress.png
- ثلاثة أقواس زمردية/ليلية (SVG: قوس مركزي أعلى + قوسان جانبيان) بإطار ذهبي فوق جدار الطوب.
- جدار الطوب = آيات السورة المختارة (6 أعمدة، حد 60 بلاطة للقراءة): البلاط الذهبي يُضاء فقط مما يسجله سجل المستخدم (`hifzLedger`) — لا إضاءة مفتعلة؛ ملاحظة صريحة «الجدار ينتظر أول جلسة — لا بلاطات مفتعلة».
- شبكة بطاقات السور الـ114 (4 أعمدة) بحالة حقيقية: متقنة ✓ (حد أخضر) / عليها أثر (حد ذهبي) / جديدة.
- زر ذهبي «ابدأ جلسة الحفظ — {السورة}» → `/mihrab/hifz?surah=` + رابط «درع النور اليومي» + نسبة الإتقان من السجل.
- 0 نص < 14px، 0 هدف < 48px، 0 overflow، 0 console errors (1672 + 390).

### B03 /mihrab/hifz/river — مطابقة مخطط b03-river.png
- لوحة مسرح عليا (عنوان + اختيار السورة + لؤلؤة الآية الجارية + المشغّل: تشغيل/إعادة/سرعة/حالة المصدر + شريط إحصاء حقيقي).
- شريط النهر الفيروزي (SVG موجي) يحمل خمس لؤلؤات = المراحل الخمس (استماع → ترديد → إخفاء نصف → أوائل الكلمات → تسميع ذاتي)؛ اللؤلؤة النشطة ذهبية كبيرة بأبعاد 56px.
- القبة البرتقالية (فجر النهر) + ثلاثة أزرار دائرية (سابق / أساسي / تالي) + إحصاءات (تكرار/جلسات/إتقان).
- 0 نص < 14px، 0 هدف < 48px، 0 overflow، 0 console errors (1672 + 390).

### فحوصات
- `npm run check` → exit 0
- `npm run test:p0` → exit 0 (1483/1483)
- `node D:\Temp\opencode\yra-p0\audit-one.mjs /mihrab/fortress /mihrab/hifz/river` → 0 tiny / 0 small / 0 overflow / 0 errors

### الحالة: B02 + B03 VERIFIED بصريًا ووظيفيًا (COMMITTED + PUSHED)
