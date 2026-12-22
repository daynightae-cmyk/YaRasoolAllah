# الملف الجامع — «محراب النور» B01–B19
## التسليم الموحّد + كل ما تبقّى من المهمة الضخمة

- **تاريخ الإصدار:** 2026-12-22
- **المستودع:** `daynightae-cmyk/YaRasoolAllah` — `K:\Knoux Projects\YaRasoolAllah\Base`
- **الفرع:** `main` (الـ checkout الأساسي فقط)
- **HEAD وقت كتابة الملف:** `962951fa29ea5e4c3307a6441d074d319de618fe` (إعادة تصميم «اقرأ») — ويليه commit هذا الملف `389a065d4d3b41e2dcdb5ff5b2021565c16dc0ad` وما تلاه؛ **راجع `git log -1` و`git rev-parse origin/main` للحالة اللحظية.**
- **الحالة:** تم دمج ودفع ما أُنجز (P0 + P1 + حارس الميثاق + P4 + إعادة تصميم «اقرأ») — **والباقي: تدقيق تصميم شامل للتطبيق كله ثم P5 → P11 حتى النهاية.**

> **إلى المنفّذ التالي (أي وكيل أو مهندس يستلم المهمة):**
> هذا الملف هو خريطة الحالة الكاملة: ما تم (بأدلته)، ما تبقّى (بتفصيله)، القيود التي لا تُخترق، العوائق، وقواعد العمل.
> اقرأه كاملًا، ثم `docs/mihrab-delivery/START_HERE_AGENT_PROMPT.md` ثم `docs/mihrab-delivery/source-package/extracted/MIHRAB_EXECUTION_ADDENDUM.md` ثم الوثيقة الأم.
> **أول واجب عليك: مراجعة المالك البصرية (2026-12-22) — إعادة هيكلة كاملة لكل الأقسام، مش تحسينات تجميلية — ثم تدقيق تصميم شامل بأدلة، ثم P5 → P11.**
> **«يبذل قصارى جهده» في هذا العمل المبارك — ولا تدّعِ ما لم تثبته بدليل.**

> ⛔ **تحديث المالك — 2026-12-22 (أعلى أولوية، يعلو على كل ما سبق في التصميم):**
> راجع المالك التطبيق على `localhost:3000` وحكم بأن التصميم الحالي **مرفوض بالكامل** («العبث والكروت والخط الرديء والرؤية التي ستضيع»).
> - **إعادة هيكلة كاملة لكل الأقسام إلزامية** — ليست تحسينات تجميلية.
> - **الـ Splash الحالي («اقرأ») مرفوض** — المطلوب: شيل حصري، بطيء، انسيابي، بفكرة رائعة **غير تقليدية**.
> - **اللودينج/الانتقال بين الأقسام: سريع وسيئ جدًا** — يُعاد تصميمه.
> - **«إن لم تُنفَّذ إعادة الهيكلة الكاملة وتصبح التجربة أسطورية فلن أستطيع إكمال المشروع»** — قرار المالك الحرفي؛ المشروع «مشروع حياتي وآخرتي».
> - **تكملة 2026-12-22:** القرآن الكريم — **الكتاب نفسه جيد، ما حوله هو الذي يتغير**؛ وأي مكتبة/أي كتاب يُفتح للقراءة لازم يكون **كتابًا حقيقيًا** بأبعاد ومقاسات احترافية.
> - **تكملة 2 — 2026-12-22:** كل قسم يدخله المستخدم = **عالم آخر** (جمال تصميم + ارتياحية + هوية خاصة بكل قسم)؛ **full-stack حقيقي لكل شيء**؛ **ألعاب الأطفال قوية بصريًا** مش مجرد كروت؛ **كل شيء على أعلى مستوى**.
> - **تكملة 3 — 2026-12-22:** المنصة = **شيل قوي** (ويب + تطبيق كمبيوتر + تطبيق آيفون)؛ صفحة `kids/library` نموذج للرفض (صفحة كبيرة، التصميم في المنتصف، كروت غير ظاهرة، لا إبداع، خط صغير)؛ المنفّذ نموذج قوي (Qwen 35B A5B) — استخدم قدراتك الكاملة؛ **قاعدة العمل: لا تسأل المالك ولا تتوقف — أي طلب يُكتب في نهاية المهمة — وواصل قسمًا بعد قسم حتى الرضا الكامل**.
> - الدليل البصري (12 لقطة): `docs/mihrab-delivery/owner-review-2026-12-22/screenshots/` — والتوجيه الكامل: `docs/mihrab-delivery/owner-review-2026-12-22/DIRECTIVE.md`.

---

## 0) ملخص في عشرة أسطر

1. P0 (الفحص + Baseline) تم: `inventory.md` + 14 لقطة + `report.json` (كلها 200).
2. P1 (المخطط) تم: `migrations/0019_mihrab_core.sql` — 16 جدول `mh_*` forward-only على نمط المشروع (int identity) + RLS deny-all، وجداول التلاوة الثلاث جاهزة لـ P5 (لا migration جديد للصوت).
3. حارس الميثاق: `scripts/content-charter.ts` + `scripts/content-charter.test.ts`.
4. P4 (الختام الذهبي) تم: `MihrabSplash` + `MihrabLoader` ببوابة جاهزية حقيقية `useBootProgress()` — commit `11cd5754`، CI أخضر.
5. إعادة تصميم الـ Splash باعتماد المالك: «اقرأ» — النور الأول (نقطة نور في ليل حراء، الكلمة الأولى «اقرأ» تُكتب بالنور من اليمين لليسار) — commit `962951fa`، مدفوع الآن إلى `origin/main`.
6. الفروع B01–B19 لم تُبنَ بعد (باستثناء ما سبق): الصفحات الحالية موجودة بهيكل قديم، وبيانات مفبركة في `SurahList.tsx`/`AudioPlayer.tsx` يجب استبدالها.
7. P5 (المكتبة الصوتية) هي المرحلة التالية: `docs/specs/audio-library.md` ثم seed/verify `mh_recitation_*` (فارس عباد أولًا) ثم `GET /api/content/audio/library` ثم `MihrabAudioPlayer` ثم صفحة `/mihrab/audio`.
8. P6–P11 مفتوحة: الجدولة، الألعاب الأربع، الأذكار والرقية، المعلم والأسرة، الخدمات B11–B19، التدقيق النهائي.
9. العوائق البشرية/الخارجية: لا DB URL محليًا (اختبارات RLS معطلة)، لا مصدر صوتي مأذون بعد (الكل `unverified`)، لا corpus أذكار موثّق بعد، ومراجع شرعي/أجهزة/أسر تحتاج إنسانًا.
10. القاعدة الذهبية: لا mocks، لا أرقام مفبركة، لا «تحت المراجعة» في الواجهة، النص الشرعي حرفي بمصدر، والخطأ بالكهرماني `#ffcf7a` أبدًا أحمر.

---

## 1) الهوية والمستودع والحالة اللحظية (2026-12-22)

| البند | القيمة |
|---|---|
| مسار المستودع | `K:\Knoux Projects\YaRasoolAllah\Base` |
| GitHub | `daynightae-cmyk/YaRasoolAllah` |
| الفرع المعتمد | `main` — العمل في الـ checkout الأساسي نفسه فقط (ممنوع worktrees/branches جديدة) |
| HEAD | `389a065d4d3b41e2dcdb5ff5b2021565c16dc0ad` (commit هذا الملف) — قبله `962951fa29ea5e4c3307a6441d074d319de618fe` — `feat(mihrab): redesign splash ceremony as «اقرأ» — النور الأول (first revelation)` |
| origin/main | `389a065d4d3b41e2dcdb5ff5b2021565c16dc0ad` (تم `git fetch` والتحقق: متساويان) |
| شجرة العمل | نظيفة (`git status` لا يظهر أي تغييرات) |
| Stashes | لا يوجد |
| Worktree محفوظ (لا تلمسه) | `K:/Knoux Projects/YaRasoolAllah/_worktrees/main-verification-20261213` — فرع `feat/seerah-universe-p03-scene-manifest-20261215` @ `642ea30f` |
| خادم dev (هذه الجلسة) | المنفذ `3039` (pid 18264, node) — `/` يرجع 200 |
| خادم preview (جلسة rkBuddy) | المنفذ `3000` — `/api/health` → `{"ok":true,"service":"ya-rasool-allah","persistence":"memory","auth":"jwt-hs256","demoEndpoints":"quarantined"}` |
| منافذ ممنوعة نهائيًا | `3337` / `3342` / `3345` (KNOuX Store — لا توقفها ولا تعدّلها) |
| CI لـ `962951fa` | ✅ أخضر مؤكد: Quality Gates `50958991265` success + Visual Golden Verify `50958991113` success (تحقق مباشر بـ `gh run view --json`) |
| CI لـ `389a065d` | ✅ Quality Gates `50959431227` success + Visual Golden Verify `50959431189` success؛ Deploy Production `50960156044` in_progress وقت التحقق |

**ملاحظة عن الـ push:** GitHub أعاد عند الدفع:
`remote: Bypassed rule violations for refs/heads/main: 2 of 2 required status checks are expected.`
أي أن الدفع نجح بصلاحية bypass (قاعدة الحماية تتوقع الـ checks)، والـ CI يعمل على الـ commit. **لا تعتبر الـ commit «verified» حتى ترى الـ runs خضراء فعلًا.**

**ملاحظة عن الجلسة الموازية (rkBuddy AI):** شغّلت preview على المنفذ 3000، وحدّدت 3 مهام (تحسين مكونات P4، P5 المكتبة الصوتية، استبدال بيانات `SurahList` المفبركة) وقرأت الملفات والـ contract test (13/13) — **لا commits منها**؛ الـ HEAD الرسمي هو `962951fa`.

---

## 2) ما تم إنجازه — سجل الـ commits مع الأدلة

| # | SHA | الرسالة | المضمون | CI |
|---|---|---|---|---|
| 1 | `0c0c1e21` | `docs(mihrab): baseline inventory, real audio-source probes and before-capture script` | inventory + فحوصات مصادر الصوت الحقيقية + سكربت لقطات Baseline | Quality Gates فشل (run 50943497111) → أُصلح بـ `46958b37` |
| 2 | `1a5fb055` | `feat(mihrab): content charter guard + forward mh_* schema (0019) with deny-all RLS` | حارس الميثاق + migration 0019 | Quality Gates فشل (run 50947322858) → أُصلح بـ `46958b37` |
| 3 | `46958b37` | `fix(ci): satisfy eslint no-undef in the mihrab capture script` | إصلاح ESLint | أخضر (Quality Gates / Visual Golden Verify / Deploy) |
| 4 | `11cd5754` | `feat(mihrab): P4 golden ceremony - MihrabSplash/MihrabLoader with real boot gating` | 29 ملف، +1700/−758 | أخضر: Quality Gates `50954665590`، Visual Golden Verify `50954665418`، Deploy Production `50955427995` |
| 5 | `962951fa` | `feat(mihrab): redesign splash ceremony as «اقرأ» — النور الأول (first revelation)` | 4 ملفات، +124/−124 | أخضر: Quality Gates `50958991265`، Visual Golden Verify `50958991113` |
| 6 | `389a065d` | `docs(mihrab): master handoff - full state, remaining scope P5-P11, design-audit directive` | هذا الملف (395 سطرًا) | أخضر: Quality Gates `50959431227`، Visual Golden Verify `50959431189` |

### 2.1 P0 — الفحص والأساس
- `docs/mihrab-delivery/reports/inventory.md`: baseline HEAD `0f61a32e`؛ `tsc`/`lint`/`tests` كلها EXIT=0؛ seed: **114 سورة / 6236 آية / 7 مجموعات حديث**.
- `artifacts/mihrab/baseline/`: 14 لقطة PNG + `report.json` (مُتتبَّعة في git).
  - اللقطات: desktop/mobile × `home, quran, quran-audio, audio, daily, prayer-guide, splash`.
  - `report.json` مؤكد: كل الحالات `status: 200`، مصفوفات `failed` فاضية، عناوين/عناوين h1 عربية صحيحة.
  - أبطأ الصفحات: `mobile-home` 14031ms و`desktop-home` 14070ms؛ الباقي ~2700–4400ms.
- `scripts/capture-mihrab-baseline.mjs` — سكربت الالتقاط.

### 2.2 P1 — المخطط (migration 0019) + حارس الميثاق
- `migrations/0019_mihrab_core.sql` — forward-only على نمط المشروع (Drizzle + int identity، بلا UUID Supabase): 16 جدول `mh_*`، أعمدة status نصية + CHECK على enum الست درجات (`verified|licensed_asset|original_reviewed|needs_review|source_required|rejected`)، RLS deny-all.
  - الجداول: `mh_content_registry`, `mh_recitation_sources`, `mh_recitations`, `mh_recitation_tracks`, `mh_adhkar_items`, `mh_service_content`, `mh_child_profiles`, `mh_hifz_items`, `mh_hifz_reviews`, `mh_game_sessions`, `mh_family_circles`, `mh_family_circle_members`, `mh_khatma_campaigns`, `mh_khatma_claims`, `mh_teacher_links`, `mh_ruqyah_evidence`.
- **جداول التلاوة الثلاث (جاهزة لـ P5 — لا migration جديد للصوت، وممنوع إنشاء `mh_audio_*` موازية):**
  - `mh_recitation_sources`: `permission` = `unverified|terms_allow|written_permission|refused`؛ أعلام stream/embed/offline؛ CHECK يفرض permission+evidence+attribution للمصادر المأذونة.
  - `mh_recitations`: `reciter_name_ar/en`, `riwaya`, `style`, `surah_list`, `embed_url`, `is_default`, `UNIQUE(source_id, external_id)`.
  - `mh_recitation_tracks`: `audio_url` https فقط؛ PK `(recitation_id, surah, ayah)`.
- `scripts/content-charter.ts` + `scripts/content-charter.test.ts` — حارس الميثاق (اختبارات CI).
- **مفتوح:** اختبارات RLS وقت التشغيل معطلة — تحتاج DB URL (انظر §7).

### 2.3 P4 — الختام الذهبي (`11cd5754`)
- المكونات: `client/src/visual-golden/components/mihrab/{MihrabSplash.tsx, MihrabLoader.tsx, mihrab-splash.module.css, mihrab-loader.module.css}`؛ التوكنز: `client/src/visual-golden/styles/mihrab-tokens.css`؛ `client/src/visual-golden/lib/boot-progress.ts`.
- الأغلفة الثابتة الأسماء: `components/ceremony/SplashCeremony.tsx` و`components/motion/MigrationLoader.tsx` (رفيعة، تمرر الـ props فقط).
- `InstitutionShell.tsx` **نظيف (لا diff)**: يستورد `SplashCeremony` (سطر 12)، يحسب `portalSplashReady = splashReady && !authLoading` (سطر 86)، ويرندر `<SplashCeremony onDone={closeSplash} ready={portalSplashReady} reducedMotion={reducedMotion} />` (سطر 280).
- Loader: `useBootProgress()` حقيقي، أرضية منع الوميض 350ms، حجز البوابة 620ms، التلميح بعد 1.2s، حالات error/offline/retry.
- Contract test: `scripts/mihrab-splash-loader-contract.test.ts` — 13 اختبارًا (كلها خضراء).
- البوابات: `npm run check` (tsc) EXIT=0، `npm run lint` (eslint) EXIT=0، `npx tsx --test scripts/mihrab-splash-loader-contract.test.ts` EXIT=0.

### 2.4 «اقرأ» — النور الأول (اعتماد المالك، `962951fa`)
- استبدل احتفال النجمة «فجر النور» القديم (الذي كان مرجعه: نجمة `(195,300)` `#ffc46b` وحلقة تيل r108) — **لا ترجع إليه؛ النية المعتمدة من المالك هي «اقرأ».**
- الفكرة: نقطة نور في ظلمة ليل حراء؛ أول كلمة منزلة **«اقرأ»** تُكتب بالنور من اليمين إلى اليسار (سورة العلق 96:1).
- التفاصيل التقنية المثبتة:
  - `Phase = "night" | "light" | "word" | "dawn" | "open"`؛ `STEPS`: light@600، word@1400، dawn@2000، open@2500.
  - `OPEN_HOLD_MS = 480`؛ `SLOW_READY_MS = 4000`؛ `IQRA = "اقرأ"`؛ `ORNAMENT_ARC = "M75 330Q195 264 315 330"`.
  - `SKY_STARS` حتمية (12 ذهبية + 4 تيل)؛ props `{ onDone, ready = true, reducedMotion = false }` مع `finished` ref guard + `doneTimer` cleanup.
  - تقليل الحركة: إطار ثابت + `window.setTimeout(finish, 600)`.
  - CSS: سماء `#070b1f→#0b1230→#0e1638`، `mhTwinkle 2600ms`، `.lightHalo` `mhHalo 1200ms ease-out 620ms forwards`، `.arc` `mhArcDraw 900ms 1450ms forwards`، `.name` كشف RTL (mask sweep) بـ `--mh-word-top` و`width: min(300px, 70vw)`، `--mh-canvas-h: calc(var(--mh-canvas-w) * 844 / 390)`.
  - الحركة على transform/opacity/stroke-dashoffset فقط.
- الملفات: `MihrabSplash.tsx`, `mihrab-splash.module.css`, `SplashCeremony.tsx`, `mihrab-splash-loader-contract.test.ts` (4 ملفات، +124/−124).
- البوابات: tsc EXIT=0، lint EXIT=0، contract suite «اقرأ» — النور الأول EXIT=0 (13 pass).
- ⛔ **تحديث 2026-12-22:** المالك رفض السبلاش الحالي («في غاية الرداءة») — يُستبدل بمفهوم «شيل حصري، بطيء، انسيابي، غير تقليدي» — انظر `docs/mihrab-delivery/owner-review-2026-12-22/DIRECTIVE.md`.

---

## 3) القيود الثابتة — لا تُخترق

### 3.1 الميثاق الشرعي والمحتوى
- النص القرآني/الأحاديث/الأذكار **حرفي من مصادر موثوقة فقط**، لا توليد من نموذج؛ سجّل المرجع والطبعة/الإصدار والبصمة؛ لا تغيير نص/تشكيل/تقسيم الكلمات القرآنية.
- لا فتاوى مولّدة؛ لا تشخيص مس/سحر/عين؛ لا وعد شفاء؛ لا استبدال للطبيب؛ لا تخويف أطفال.
- **لا تجسيد** للأنبياء/الصحابة/الملائكة/القراء/الجن — الرمز للنور والحصن الهندسي؛ لا صور بشرية حقيقية للأطفال ولا صور علماء/قراء كأيقونات.
- الخطأ بالكهرماني `#ffcf7a` **أبدًا أحمر**؛ WCAG ≥4.5:1 للنص؛ RTL؛ responsive 360×800 → 1920×1080؛ احترام `prefers-reduced-motion`.
- درجات النشر: `verified|licensed_asset|original_reviewed|needs_review|source_required|rejected` — **لا يظهر للمستخدم إلا أول ثلاثة**؛ اختبارات حارس CI.
- **لا شاشات «تحت المراجعة»/«قريبًا» عامة**: اعرض المحتوى الموثق الموجود، واخفِ العنصر الفردي غير المعتمد، وأكمل القسم.
- لا Paywall/تسجيل إجباري على القرآن والأذكار والمصادر المفتوحة؛ الدخول فقط للحفظ الخاص/دوائر الأسرة.
- **لا mocks/أرقام عشوائية/سجلات مفبركة** في منتج المستخدم؛ كل زر ظاهر له أثر حقيقي؛ لا مؤقت Progress وهمي.

### 3.2 إضافات الصوت (الملحق §3)
- **لا مصدر مأذون بلا `permission` + دليل**؛ سحب الإذن يخفي التلاوة **فورًا**؛ النسبة (القارئ/المصدر/الرواية) ظاهرة دائمًا في المشغل والـEmbed.
- حالات المشغل الداخلية: `idle|loading|playing|paused|offline|error`؛ الرابط المعطل يعطي رسالة لا صمتًا.
- Embed ذاتي فقط إذا `embed_allowed=true`: `/embed/recitation/{recitationId}/{surah}` + تقييد `frame-ancestors` + تحقق من المعرّفات على الخادم.
- المستورِد: `fetch → تحقق من المخطط → upsert recitation_sources (unverified) → recitations → recitation_tracks`؛ idempotent على `(source_id, external_id)`؛ فحص HEAD لعينة والرابط الفاشل يُسجَّل ولا يُعرض؛ **المستورد لا يغيّر `permission` أبدًا — يغيّره إنسان مع الدليل.**
- لا تخترع روابط Embed؛ ابدأ بلا Autoplay؛ لا إعادة استضافة ملفات خارجية في `public/` أو Storage.
- حالة المصادر الموثقة (الملحق §3.1): **لا شيء مأذون بعد** — Quran Foundation المرشح الأول (شروطه: لا إعادة استضافة؛ التنزيل للاستماع دون اتصال بطلب المستخدم في تخزين التطبيق الخاص مع النسبة والحذف عند الطلب وغير ذلك ≤ أسبوع؛ لا توزيع في مستودع عام؛ لا تدريب نماذج)، MP3Quran `unverified` حتى إذن كتابي، AlQuran.cloud `unverified` لتطبيق عام، QUL تُفحص تلاوةً تلاوة، EveryAyah لا يُستعمل.
- **قرار التنفيذ الحالي (P5):** تنطلق المكتبة بمصادر معلنة/unverified بنسبة ظاهرة، والمشغل الداخلي للبث المأذون **معطل بوضوح** حتى يُسجَّل إذن (قبول P5: «مصدر واحد مأذون على الأقل، أو المشغل معطل بوضوح»).
- **فارس عباد هو الافتراضي المفضل**؛ لا تنسب له تسجيلًا غير مثبت (أذكار النوم غير مثبتة له — قدّم النص من مرجع موثوق أو قارئًا آخر باسمه الصريح).

### 3.3 قيود P4 المثبتة بالاختبار (لا تكسرها عند تحسين الـ ceremony)
المصدر الملزم: `scripts/mihrab-splash-loader-contract.test.ts` — أي تحسين يجب أن يُبقيها كلها خضراء.

**Splash (`MihrabSplash.tsx`):**
- `role="dialog"`، `aria-modal="true"`، `aria-label="يا رسول الله"`، `data-ceremony="splash"`، لا `<h1`، النص «يا رسول الله».
- `{ phase: "light", at: 600 }`، `{ phase: "word", at: 1400 }`، `{ phase: "dawn", at: 2000 }`، `{ phase: "open", at: 2500 }`؛ `const OPEN_HOLD_MS = 480`؛ `onClick={finish}`؛ «تخطَّ»؛ CSS: `min-width: var(--mh-tap, 48px)` و`min-height: var(--mh-tap, 48px)`.
- `ready?: boolean`؛ السطر بالحرف: `if (reduced || phase !== "open" || !ready) return;`؛ `SLOW_READY_MS = 4000`؛ `OPEN_HOLD_MS` داخل أول 400 حرف بعد ذلك السطر.
- `if (reduced) { ... window.setTimeout(finish, 600) ... }`؛ CSS `@media (prefers-reduced-motion: reduce)` + `animation: none !important;`.
- لا `<video`/`<audio`/`new Audio`/`.play(`؛ لا `silhouette|person|face|figure|human` في JSX.
- `const ORNAMENT_ARC = "M75 330Q195 264 315 330"` + `d={ORNAMENT_ARC}`؛ `const IQRA = "اقرأ"` + `{IQRA}`؛ `y="386"`، `height="88"`، `rx="16"`؛ `M0 640Q195 560 390 640V844H0z`؛ `a60.0 60.0 0 0 1 120 0V844z`؛ `@keyframes mhHalo` و`mhArcDraw` و`mhNameReveal` و`mhPulse`؛ `.plate {`؛ `clip-path: inset(0 0 0 100%)` **وممنوع** `inset(0 100% 0 0)`.
- `SplashCeremony.tsx` بالحرف: `<MihrabSplash onDone={onDone} ready={ready} reducedMotion={reducedMotion} />`.

**Loader (`MihrabLoader.tsx`):**
- `role="status"`، `aria-live="polite"`، `role="progressbar"`، `aria-valuenow={percent}`، `data-visual="mihrab-loader"`، `data-progress={percent}`، `aria-label="نسبة تحميل محراب النور"`.
- `const p = Math.min(1, Math.max(0.04, progress))`؛ `const litDots = Math.min(DOTS.length, Math.floor(p * DOTS.length))`؛ `width={Math.max(20, Math.round(250 * p))}`.
- **≤ 3** `window.setTimeout(` إجمالًا؛ `MIN_VISIBLE_MS = 350`؛ `OPEN_HOLD_MS = 620`؛ `TIP_AFTER_MS = 1200`.
- `error?: string | null`؛ `onRetry?: () => void`؛ `window.addEventListener("offline"`؛ `role="alert"`؛ «إعادة المحاولة»؛ `tip?: { text: string; source: string } | null`؛ `if (!tip || done || error)`؛ `<small>المصدر: {tip.source}</small>`.
- الهندسة: `d="M75 500V320.0a120.0 120.0 0 0 1 240 0V500z"`؛ `x="70" y="600" width="250" height="10" rx="5"`؛ `x="50" ... y="660" ... width="290" ... height="90" ... rx="18"`؛ CSS reduced-motion + `.pearl,...animation: none !important;`.

**App.tsx / Shell:**
- `useBootProgress()`؛ `{!booted ? ( ... <MigrationLoader progress={bootProgress} done={bootDone} onFinished={finishBoot} /> ... ) : null}`؛ `import "@/visual-golden/styles/mihrab-tokens.css";`؛ wrapper `MigrationLoader` يمرر `progress/done/onFinished`؛ `bootProgress` فيه `fonts.ready.then`.
- `InstitutionShell.tsx`: `const { loading: authLoading } = useAuth();`؛ `requestAnimationFrame(() => requestAnimationFrame(afterPaint))`؛ `fonts.ready.then(mark)`؛ `const portalSplashReady = splashReady && !authLoading;`؛ `<SplashCeremony onDone={closeSplash} ready={portalSplashReady} reducedMotion={reducedMotion} />`.

**التوكنز (`mihrab-tokens.css`):**
`--mh-night-950: #070b1f`؛ `--mh-night-900: #0b1230`؛ `--mh-night-800: #121c45`؛ `--mh-night-700: #1b2a63`؛ `--mh-dawn-400: #ffc46b`؛ `--mh-dawn-500: #ffab3d`؛ `--mh-teal-400: #3fd1c4`؛ `--mh-pearl-50: #fff9ee`؛ `--mh-soft-ok: #7fe0a8`؛ `--mh-soft-try: #ffcf7a`؛ `--mh-text-error: var(--mh-soft-try)`؛ ممنوع `#ff0000|#f00|: red`؛ لا توكنز `--(night|dawn|teal|pearl|soft)-` بدون بادئة `mh-`.
**حقائق التباين:** `#ffc46b`, `#ffab3d`, `#3fd1c4`, `#fff9ee` على خلفيات الليل ≥4.5:1؛ muted `#c9d4f5` = 12.44، `#9db2e8` = 8.72؛ تجنب `#7f93c8` على night-700.

---

## 4) ما هو موجود فعليًا في الخادم والعميل (نقاط الارتكاز للـ P5)

- **`server/content-routes.ts`** — نقطة تسجيل مسارات المحتوى: `registerContentRoutes(app, options?)` (سطر 17) بافتراضي fail-closed 401. تُستدعى من:
  - `server/routes.ts:244` → `registerContentRoutes(app, { requireAuth: authenticateToken })`
  - `server/public-route-contract.ts:53` → `registerPublicContentRoutes` → `server/create-public-content-app.ts:32`
  - `server/create-app.ts:47` يسجّل بـ `contentRoutes: false` (فلا تُركب إلا في التطبيقين اللذين يمرران auth)
  - ⇒ **أضف مسارات P5 داخل `registerContentRoutes`** (نقطة تسجيل واحدة) مع MemStorage fallback للتطوير المحلي.
- **`server/mp3quran-catalog.ts`** — تكامل MP3Quran حي: `GET /api/content/audio/reciters?sura=N` مع تحقق مخطط Zod، فحص HTTPS ومضيف MP3Quran، Cache + Rate Limit. **وسّعه؛ لا تنشئ adapter مكررًا.**
- **المسارات الحالية:** `/quran-audio` و`/audio` → صفحة الصوت. P5 يضيف `/mihrab/audio` (wouter في `client/src/App.tsx`) وفق `design-refs/audio-library.png`.
- **بيانات مفبركة يجب استبدالها (مشروع P5/قبله):**
  - `client/src/components/QuranAudio/SurahList.tsx` أسطر 150–154: `Math.random()` لعدد الآيات والنوع (مكية/مدنية) والمدة.
  - `client/src/components/QuranAudio/AudioPlayer.tsx` سطر 57: `Math.random()` للمشاهدات.
  - `client/src/data/quranAudio.ts`: يصف نفسه `UNREVIEWED external-recording index` بإحصاءات وروابط غير موثقة — لا تعرض قيمه.
- **`assets/audio-ledger.json`** — مؤثرات WorldAudio الإجرائية: حافظ على الفصل التام — التلاوة القرآنية ميزة محتوى مستقلة بمشغلها ومصادرها ولا تتحول إلى SFX في WorldAudio.
- **`docs/specs/`** فارغ — أول ملف P5: `docs/specs/audio-library.md`.
- **الـ migrations الحالية:** `0001_identity` … `0019_mihrab_core` (شاملة 0006_rls_lockdown, 0007_auth_identities, 0008_ingestion_schema, 0018_kids_core_schema).
- **`.env` المحلي (gitignored):** أسماء المفاتيح فقط: `NVIDIA_API_KEY, NVIDIA_BASE_URL, NVIDIA_CHAT_MODEL, JWT_SECRET, ALLOW_EPHEMERAL_PERSISTENCE, PORT` — **لا DB URL**. (لا تطبع القيم أبدًا.)
- **سكربتات اختبار ذات صلة:** `content-charter.test.ts`, `mihrab-splash-loader-contract.test.ts`, `audio-page-composition.test.ts`, `quran-player.test.ts`, `mp3quran-stream.test.ts`, `quran-audio-failure-states.test.ts`, `capture-mihrab-baseline.mjs`, وغيرها.

---

## 5) المطلوب من المالك — إعادة هيكلة كاملة لكل الأقسام (تحديث 2026-12-22) + التدقيق الشامل

> **توجيه المالك الأصلي (سابق):** تدقيق تصميم شامل للتطبيق كله أولًا، واستخدام نتائجه لتحسين كل شيء («لأجل التحسينات»).
> **⛔ تحديث المالك 2026-12-22 (يعلو عليه):** بعد فتح التطبيق على `localhost:3000` حكم بأن التصميم الحالي **مرفوض بالكامل** («العبث والكروت والخط الرديء والرؤية التي ستضيع») وأمر بـ:
> - **إعادة هيكلة كاملة لكل الأقسام** (ليست تحسينات تجميلية).
> - **Splash شيل حصري**: بطيء، انسيابي، بفكرة رائعة **غير تقليدية** — السبلاش الحالي «في غاية الرداءة» ويُستبدل بالكامل (بما فيه «اقرأ»).
> - **اللودينج/الانتقال بين الأقسام** «سريع وسيئ جدًا» — يُعاد تصميمه.
> - **الخط العربي** «الرديء» — منظومة خطوط جديدة؛ **الكروت** المتكررة مرفوضة — عوالم بصرية حقيقية.
> - **المعيار: «أسطوري»** — «إن لم تُنفَّذ إعادة الهيكلة الكاملة وتصبح التجربة أسطورية فلن أستطيع إكمال المشروع».
> - **تكملة 2026-12-22:** القرآن الكريم — الكتاب نفسه جيد، ما حوله هو الذي يتغير؛ أي مكتبة/أي كتاب يُفتح للقراءة = كتاب حقيقي بأبعاد ومقاسات احترافية.
> - **تكملة 2 — 2026-12-22:** كل قسم = عالم آخر (جمال + ارتياحية + هوية)؛ full-stack لكل شيء؛ ألعاب الأطفال قوية بصريًا مش كروت؛ كل شيء على أعلى مستوى.
> - **تكملة 3 — 2026-12-22:** المنصة = شيل قوي (ويب + كمبيوتر + آيفون)؛ `kids/library` مرفوضة (تصميم في المنتصف، كروت غير ظاهرة، لا إبداع، خط صغير)؛ النموذج قوي (Qwen 35B A5B)؛ **قاعدة العمل: لا تسأل المالك ولا تتوقف — الطلبات تُكتب في نهاية المهمة — وواصل حتى الرضا الكامل**.
> - **الدليل:** `docs/mihrab-delivery/owner-review-2026-12-22/DIRECTIVE.md` + `screenshots/capture-091..102.png` (12 لقطة).

- **المخرج:** وثيقة تدقيق تحت `docs/mihrab-delivery/reports/` (مثل `DESIGN_AUDIT_2026-12-22.md`) بأدلة حقيقية:
  - سجل git/CI (الجدول في §2 + الـ runs).
  - الـ 14 لقطة Baseline + `report.json` (§2.1).
  - تغطية: **الإتاحة (accessibility)، الأداء (performance)، الأسرار (secrets)** — ضمن نطاق P11 (الملحق §7، أسطر 241–253).
  - **قائمة صريحة بما لم يُختبر** (شرط P11).
  - نتائج فحص الأسرار: نقطة واحدة بالاسم فقط `artifacts/forensic-audit/sprint-0/SUPABASE_KEY_CONFIGURATION_AUDIT.md` — مُتحقق أنها خالية من أي سر (آمنة للاستشهاد).
- **الاستخدام:** حوّل نتائج التدقيق إلى قائمة تحسينات منفَّذة فعلًا (إصلاحات تصميم/إتاحة/أداء) قبل/بجانب P5+ — ليس تقريرًا للدرج.
- **«يبذل قصارى جهده»** — التوجيه الصريح من المالك لهذا العمل المبارك.

---

## 6) المتبقّي — المراحل بالتفصيل

### 6.1 P5 — المكتبة الصوتية (التالي فورًا)
1. اكتب `docs/specs/audio-library.md` (المكونات الفعلية من المشروع + حالات التحميل/الفراغ/الخطأ/دون اتصال) قبل أي كود.
2. Seed/verify صفوف `mh_recitation_*` (فارس عباد أولًا) — الجداول موجودة في `0019`؛ **لا migration جديد**.
   - **TVQuran (روابط تم التحقق من صفحاتها العامة — START_HERE §5):**
     - صفحة فارس عباد: `https://www.tvquran.com/ar/scholar/64/profile/فارس-عباد`
     - المصحف المرتل (114 سورة، Embed): `https://www.tvquran.com/ar/recitation/29/collection_embeddable`
     - الرقية الشرعية (Embed): `https://www.tvquran.com/ar/selection/946/embeddable`
     - أذكار الصباح (Embed): `https://www.tvquran.com/ar/selection/5/embeddable`
     - أذكار المساء (Embed): `https://www.tvquran.com/ar/selection/6/embeddable`
     - MP3 مباشر: الرقية `https://download.tvquran.com/download/selections/64/590e62138dcdf.mp3`؛ الصباح `https://download.tvquran.com/download/TvQuran.com__Athkar/TvQuran.com_athkar_05.mp3`؛ المساء `..._06.mp3`
   - **MP3Quran:** فارس عباد id `81:81` → `https://cdn.mp3quran.net/audio/fares-abbad/r1/001.mp3` (تحقق أثناء الفحص).
   - **نتائج الفحوصات الحية (2026-12-22):** Fares embed 200 / 342KB بلا `X-Frame-Options` مع 228 مشغلًا؛ ruqyah `selection/946/embeddable` 200؛ athkar 05/06 embeds 200.
   - **أذكار النوم:** لا تسجيل مثبت لفارس عباد — لا تنسبه له.
3. API: **`GET /api/content/audio/library`** داخل `registerContentRoutes` — مصادر مفلترة بالصلاحية، سحب الإذن يخفي فورًا، فارس افتراضي عبر fallback MP3Quran `81:81`، TVQuran ruqyah/athkar بنسبة، MemStorage fallback.
4. المشغل الموحد **`MihrabAudioPlayer`**: `Track`/`PlayerState` كما في الملحق §3.4 — تشغيل/إيقاف/سابق/تالي/تكرار آية/A–B/سرعة مع حفظ الطبقة/مؤقت نوم/Media Session؛ النسبة ظاهرة دائمًا.
5. صفحة **`/mihrab/audio`** وفق `design-refs/audio-library.png` (قائمة قراء + مشغل سفلي؛ الحالة الفارغة «لا تلاوات مأذونة بعد»).
6. Embed ذاتي فقط لمصدر `embed_allowed=true`: `/embed/recitation/{recitationId}/{surah}` + `frame-ancestors`.
7. اختبارات (سحب إذن، رابط معطل، نسبة ظاهرة) + لقطات قبل/بعد + commit + push + التحقق من SHA.
- **قبول P5 (الملحق §3.5):** لا تلاوة ظاهرة بلا إذن ودليل؛ سحب الإذن يخفيها فورًا؛ الرابط المعطل يعطي رسالة لا صمتًا؛ النسبة ظاهرة في المشغل والـEmbed. (سطر الخطة: «مصدر واحد مأذون على الأقل، أو المشغل معطل بوضوح».)

### 6.2 P6–P11 — جدول المراحل (الملحق §7)

| # | المرحلة | المخرجات | القبول | الاختبارات |
|---|---|---|---|---|
| P6 | الجدولة | `submit_review` وجلسة اليوم | لا تكرار بعد المزامنة | وحدة + تكامل + Offline |
| P7 | الألعاب | الأربع: الفوانيس، ترميم القلعة، النهر، نجوم السورة | §4.4: تُنهى باللمس وبالكيبورد؛ تعمل دون صوت مأذون؛ الاستئناف بعد الإغلاق؛ `recall_self` وحده يغيّر الجدولة؛ تجربة 3 أسر | E2E لمس وكيبورد |
| P8 | الأذكار والرقية | المحتوى المعتمد والمشغل | §2.5: لا عنصر دون `source_ref`؛ العدد يطابق المصدر؛ لا حقل إدخال صحي؛ لا يصل الطفل للقسم؛ اختبار العبارات المحظورة ينجح؛ توقيع المراجع مسجّل | محظورات، بوابة الأطفال |
| P9 | المعلم والأسرة | الربط والتوثيق والختمة | إلغاء الربط يقطع الوصول فورًا | مصفوفة RLS |
| P10 | الخدمات | B11–B19 واحدًا واحدًا | عمود القبول في §5 من الملحق | لكل خدمة |
| P11 | التدقيق | تقرير نهائي | **ما لم يُختبر مذكور** | الإتاحة، الأداء، الأسرار |

### 6.3 الفروع B01–B19 — النطاق الكامل المطلوب (START_HERE §6)

| الفرع | الاسم | النتيجة الحقيقية المطلوبة |
|---|---|---|
| B01 | المحراب الرئيسي | Dashboard من تقدم فعلي وآية اليوم ومهام واستمرار؛ حالة البداية الجديدة مفيدة لا أرقام مصطنعة |
| B02 | قلاع السور | عالم بصري للسور الـ114، قلعة لكل سورة، لبنات آيات، مدينة القلاع، حالة حفظ ومراجعة حقيقية |
| B03 | نهر التكرار | جلسات استماع وترديد وإخفاء تدريجي وتسميع ذاتي مع حفظ الحالة واستئنافها |
| B04 | أطلس المتشابهات | مجموعات متشابهات ومقارنة حرفية بين الآيات مع تحديد مواضع الفرق دون تغيير النص |
| B05 | معمل التجويد | أحكام مرتبطة بمصدر، تلوين موثّق، صوت وتكرار A–B إن توفرت التوقيتات، اختبارات حقيقية |
| B06 | خريطة المعنى والتدبر | معاني كلمات وتفسير ميسّر من مصادر معروفة، طبقات عمرية ومراجع واضحة |
| B07 | فلك الختمة | ختمة قراءة/حفظ/استماع بخطة قابلة للتعديل و30 جزءًا وبيانات حقيقية |
| B08 | حلقة العائلة والمعلم | ولي أمر/طفل/معلم، دعوة وموافقة وصلاحيات وتسميع وتقارير؛ لا وصول دون إذن |
| B09 | درع النور | أذكار صباح/مساء/نوم وغيرها بنصوص صحيحة وصوت ومصدر وسجل شخصي اختياري |
| B10 | الوعي والرقية الشرعية | رحلة هادئة للبالغين، آيات وأذكار ثابتة، تشغيل/قراءة، مراجع، منع التشخيص والترهيب |
| B11 | مواقيت الصلاة والقبلة | مدينة أو موقع بإذن المستخدم، طريقة حساب واضحة، اتجاه قبلة وبوصلة وتنبيهات عملية |
| B12 | طريق الصلاة | دروس وضوء وصلاة خطوة بخطوة ونص وصوت ورسوم مجردة ومصادر |
| B13 | الصيام والتقويم الهجري | تقويم ومناسبات وتنبيهات مع اختلاف الرؤية وإعداد البلد والجهة |
| B14 | ميزان الزكاة | حاسبة شفافة، مدخلات محلية، أسعار مؤرخة، افتراضات وحساب قابل للتفسير، ليست فتوى |
| B15 | مكتبة الموثوق | كتب ومصادر ومقالات ودليل جهات وروابط فعلية وبحث لا يولّد فتاوى |
| B16 | مصباح الليل | جلسة ليلية، قرآن وأذكار ومؤقت وخفوت وصوت يتوقف فعليًا عند نهاية الجلسة |
| B17 | مصحف للجميع | تكبير خط وتباعد وتباين عالٍ وقارئ شاشة وتنقل صوتي وإتاحة كاملة |
| B18 | بداية الطريق | مسار لطيف للمسلم الجديد والمبتدئ مع لغة وتدرج وتقدم محفوظ |
| B19 | بطاقات النور | إنشاء بطاقة آية/ذكر بخلفية وتصدير PNG ومشاركة، والتحقق من النص والمرجع قبل التصدير |

**تفاصيل قبول خدمات B11–B19 (الملحق §5):**
- B11: مطابقة تقويم رسمي ليومين في مدينتين (منها أبوظبي) بفارق متفق عليه؛ حالات رفض الإذن/حساس غير معاير/خطوط عرض عالية.
- B12: كل خطوة بمصدر؛ لا تجسيد؛ حالة مذهب غير متوفر.
- B13: التنبيه ظاهر؛ تعديل الجهة ±يوم يعمل؛ اختلاف الرؤية.
- B14: سيناريوهات يعتمدها مراجع؛ **صفر طلبات شبكة بالمبالغ**؛ مدخل سالب/سعر قديم/لم يحل الحول.
- B15: لا إجابة مولّدة؛ حالات لا نتائج/رابط معطل.
- B16: يتوقف الصوت في موعده على iOS وAndroid؛ قفل الشاشة/انقطاع.
- B17: axe بلا أخطاء حرجة + تجربة يدوية؛ قارئ شاشة + صوت التلاوة معًا.
- B18: يُستأنف؛ الترجمة معتمدة؛ تخطٍّ وعودة.
- B19: تُرفض الآية الطويلة بدل قصها؛ المرجع إلزامي.

**المراجع البصرية:** `docs/mihrab-delivery/source-package/extracted/design-refs/` (48 ملفًا: 23 SVG + 24 PNG منها Contact Sheet + المولّد)؛ `references/originals/` عالية الدقة عبر `asset-manifest.json`؛ الصورتان `UNMAPPED` تُحفظان وتُفحصان. `design-refs/*.png` مخططات تركيب/لون **تُبنى بالكود** — ليست خلفيات ولا فنًا نهائيًا. `splash`/`loader` في الجدول القديم (نجمة/بوابة) استُبدلا باعتماد المالك بـ«اقرأ».

### 6.4 معايير الإنجاز لكل فرع (10 نقاط — START_HERE §11)
1. الواجهة مبنية بالكود وتطابق مرجعها بصريًا، وليست صورة ثابتة.
2. كل زر/بحث/مشغل/نموذج/تفاعل يعمل فعلًا.
3. البيانات من DB/API/مصدر حقيقي، لا Array تجريبية.
4. الكتابة والحفظ وإعادة القراءة واستئناف الحالة تعمل.
5. حالات Empty/Loading/Error/Offline/Success مكتملة.
6. الصلاحيات تحمي البيانات الخاصة.
7. النصوص الشرعية مطابقة للمصدر ومرجعها متاح.
8. Responsive وRTL ولوحة المفاتيح والإتاحة مختبرة.
9. Unit/Integration/E2E مناسب + سجل Screenshot قبل/بعد.
10. Commit على `main` ودفعه والتحقق من SHA البعيد.

---

## 7) العوائق (Blockers) وما يحتاج إنسانًا

| العائق | التفصيل | المطلوب لإغلاقه |
|---|---|---|
| **قاعدة البيانات / RLS** | لا psql/docker/WSL محليًا، ولا DB URL في `.env`؛ اختبارات RLS وقت التشغيل معطلة | `SUPABASE_DATABASE_URL` + `SUPABASE_CA_CERT` من المالك. (اختبارات الحزمة `tests/run.sh` تحتاج PostgreSQL 16 + pgvector، ولا تُجرَّب على Production؛ تسقط قاعدة `mihrab_test` — افحص وجودها أولًا) |
| **إذن المصادر الصوتية** | لا مصدر بـ `permission=terms_allow/written_permission` بعد؛ الكل `unverified` والأعلام false | إذن كتابي/دليل من المالك أو المصدر (Quran Foundation مرشح أول) |
| **corpus الأذكار** | لا نصوص أذكار موثّقة في المستودع بعد | النص يصل عبر migration بمصدر/درجة، وإلا `source_required` ومخفي |
| **بشري فقط** | مراجع شرعي (يطابق النص والدرجة)، إذن القراء/المصادر، مشروع Supabase تجريبي، أجهزة iOS/Android، أسر للتجربة (3 أسر على الأقل للألعاب) | لا يُستطاع بالوكيل — يُسجَّل عائقًا ولا يُتجاوز بادعاء |

> قاعدة الملحق §7: «غياب أحدها يُسجَّل عائقًا ولا يُتجاوز بادعاء».

---

## 8) خريطة الملفات الحرجة

| الملف | الدور |
|---|---|
| `client/src/visual-golden/components/mihrab/MihrabSplash.tsx` + `mihrab-splash.module.css` | احتفال «اقرأ» (P4، `962951fa`) |
| `client/src/visual-golden/components/mihrab/MihrabLoader.tsx` + `mihrab-loader.module.css` | اللودر «لؤلؤة في محراب» (P4) |
| `client/src/visual-golden/components/ceremony/SplashCeremony.tsx` | غلاف رفيع لـ MihrabSplash (أسماء/مسارات ثابتة) |
| `client/src/visual-golden/components/motion/MigrationLoader.tsx` | غلاف رفيع لـ MihrabLoader |
| `client/src/visual-golden/components/shell/InstitutionShell.tsx` | نظيف بلا diff — يستضيف SplashCeremony بجاهزية حقيقية (سطر 280) |
| `client/src/visual-golden/styles/mihrab-tokens.css` | توكنز `--mh-*` |
| `client/src/visual-golden/lib/boot-progress.ts` | تقدّم الإقلاع الحقيقي (`fonts.ready.then`) |
| `scripts/mihrab-splash-loader-contract.test.ts` | بوابة P4 الثابتة (13 اختبارًا) |
| `scripts/content-charter.ts` + `.test.ts` | حارس الميثاق |
| `migrations/0019_mihrab_core.sql` | مخطط `mh_*` + جداول التلاوة الثلاث |
| `server/content-routes.ts` | نقطة تسجيل مسارات المحتوى (سطر 17) — P5 هنا |
| `server/mp3quran-catalog.ts` | تكامل MP3Quran الحي — وسّعه |
| `server/routes.ts:244`, `server/public-route-contract.ts:53`, `server/create-public-content-app.ts:32`, `server/create-app.ts:47` | مواضع ربط registerContentRoutes |
| `client/src/App.tsx` | توجيه wouter — أضف `/mihrab/audio` |
| `client/src/components/QuranAudio/SurahList.tsx` (150–154), `AudioPlayer.tsx` (57), `client/src/data/quranAudio.ts` | **بيانات مفبركة — استبدلها** |
| `assets/audio-ledger.json` | مؤثرات WorldAudio — لا تخلطها بالتلاوة |
| `docs/mihrab-delivery/reports/inventory.md` | أساس P0 |
| `artifacts/mihrab/baseline/` | 14 لقطة + `report.json` |
| `docs/specs/` | فارغ — ابدأ بـ `audio-library.md` |
| `docs/mihrab-delivery/START_HERE_AGENT_PROMPT.md` | الأمر الكامل B01–B19 |
| `docs/mihrab-delivery/source-package/extracted/MIHRAB_EXECUTION_ADDENDUM.md` | الملحق الحاكم (SQL/الصوت/الترتيب) |
| `docs/mihrab-delivery/source-documents/QURAN_HIFZ_AND_SERVICE_SECTION_MASTER_DOC.md` | الوثيقة الأم |
| `docs/mihrab-delivery/03_AUDIO_SOURCES_FARES_ABBAD.md` | توثيق مصدر فارس عباد |
| `docs/mihrab-delivery/source-package/extracted/design-refs/` | 48 ملف مراجع (SVG/PNG/مولّد) |

---

## 9) سجل الأدلة (Evidence Ledger)

- **Git:** `0c0c1e21` → `1a5fb055` → `46958b37` → `11cd5754` → `962951fa` (كلها على `main`؛ آخر أربعة مدفوعة؛ `origin/main` = `962951fa29ea...` بعد التحقق).
- **CI أخضر مؤكد:** `46958b37` و`11cd5754` (Quality Gates `50954665590`، Visual Golden Verify `50954665418`، Deploy Production `50955427995`).
- **CI فشل تاريخي (مادة التدقيق):** `0c0c1e21` Quality Gates `50943497111`، `1a5fb055` Quality Gates `50947322858` — أُصلحا بـ `46958b37`.
- **CI لـ `962951fa`:** ✅ Quality Gates `50958991265` success + Visual Golden Verify `50958991113` success (تحقق مباشر بـ `gh run view --json conclusion,status,name,headSha`).
- **CI لـ `389a065d`:** ✅ Quality Gates `50959431227` success + Visual Golden Verify `50959431189` success؛ Deploy Production `50960156044` in_progress وقت التحقق.
- **Baseline:** `artifacts/mihrab/baseline/report.json` — 14 لقطة، كلها 200، `failed` فاضي، عناوين عربية صحيحة؛ أبطأ: mobile-home 14031ms / desktop-home 14070ms.
- **`inventory.md`:** baseline HEAD `0f61a32e`؛ tsc/lint/tests EXIT=0؛ seed 114/6236/7.
- **فحص الأسرار:** نقطة اسم واحدة `artifacts/forensic-audit/sprint-0/SUPABASE_KEY_CONFIGURATION_AUDIT.md` — مُتحقق أنها خالية من السر.
- **فحوصات الصوت الحية (2026-12-22):** TVQuran Fares embed 200/342KB بلا X-Frame-Options (228 مشغلًا)؛ ruqyah `selection/946/embeddable` 200؛ athkar 05/06 embeds 200؛ MP3Quran Fares `81:81` → `https://cdn.mp3quran.net/audio/fares-abbad/r1/001.mp3`.
- **توثيق إضافي:** `docs/mihrab-delivery/reports/PREPARATION_REPORT.md`، `docs/mihrab-delivery/reports/source-manifest.json`.

---

## 10) قواعد العمل (Git / Agents / Environment)

- **main فقط** في الـ checkout الأساسي؛ لا worktrees/branches/ clones جديدة. الـ worktree التاريخي `main-verification-20261213` يُحفظ ولا يُلمس.
- **Preserve-first:** ممنوع `git reset --hard` / `git clean` / `git restore` مدمر / `git stash drop|pop|clear` / حذف فروع/worktrees / force-push. Stage صريح للملفات فقط (`git add <paths>` — لا `git add -A`).
- **بعد كل قسم:** اختبارات → دليل → مراجعة diff → commit → push → `git fetch` + مقارنة `rev-parse HEAD` مع `origin/main` → تأكيد CI.
- **أسلوب الـ commit:** `feat(mihrab): ...` / `fix(ci): ...` / `docs(mihrab): ...`.
- **تحذيرات git:** `LF will be replaced by CRLF` على Windows — متوقعة وليست أخطاء. بعض ملفات TS بأسطر CRLF.
- **البيئة:** PowerShell 7 (`pwsh.exe`) لكل أوامر Git/الاختبارات/البناء.
- **البوابات:** `npm run check` = tsc؛ `npm run lint` = eslint؛ الاختبارات `npx tsx --test <files>`.
- **الخوادم:** dev على 3039 (pid 18264)؛ preview على 3000 (rkBuddy)؛ **لا تلمس 3337/3342/3345**. لا تقتل عملية لم تبدأها في مهمتك.
- **الأسرار:** لا قيم في أي مخرجات/لقطات/commits/ملفات؛ `.env` gitignored.
- **النطاق:** `docs/evidence/pNN/` عرف لحفظ أدلة المراحل (الملحق §7)؛ `docs/specs/<branch>.md` قبل كل شاشة (الملحق §6).
- **الترتيب عند التعارض:** AGENTS.md/توجيه المشروع > الميثاق الشرعي (الوثيقة الأم) > ملحق التنفيذ (SQL/الصوت/الترتيب) > الصور الأصلية + شرح B01–B19 > الكود/DB الفعليان.

---

## 11) قائمة التحقق النهائية (Checklist)

| البند | الحالة | الدليل / الخطوة التالية |
|---|---|---|
| P0 الفحص + Baseline | ✅ DONE | `inventory.md` + 14 لقطة + `report.json` |
| P1 المخطط `0019` + RLS deny-all | ✅ DONE (schema) / ⏳ RLS runtime | `0019_mihrab_core.sql`؛ اختبار RLS محجوب بـ DB URL |
| حارس الميثاق | ✅ DONE | `content-charter.test.ts` |
| P4 الختام + «اقرأ» | ✅ DONE + مدفوع + CI أخضر | `11cd5754`، `962951fa` (QG `50958991265`، VG `50958991113`) |
| ⛔ إعادة هيكلة التصميم الكاملة (قرار المالك 2026-12-22) | ⬜ OPEN — **أول واجب** | `owner-review-2026-12-22/DIRECTIVE.md` + 12 لقطة دليل — إعادة هيكلة كل الأقسام + سبلاش شيل حصري بطيء انسيابي غير تقليدي + لودر/انتقال جديد + خطوط جديدة |
| تدقيق تصميم شامل بأدلة (P11) | ⬜ OPEN | وثيقة تدقيق بأدلة + قائمة ما لم يُختبر |
| P5 المكتبة الصوتية | ⬜ OPEN — التالي | §6.1 |
| استبدال بيانات `SurahList`/`AudioPlayer` المفبركة | ⬜ OPEN | `Math.random()` في 150–154 و57 |
| P6 الجدولة | ⬜ OPEN | §6.2 |
| P7 الألعاب الأربع | ⬜ OPEN | §6.2 |
| P8 الأذكار والرقية | ⬜ OPEN (يحتاج corpus موثّق) | §6.2 |
| P9 المعلم والأسرة | ⬜ OPEN | §6.2 |
| P10 الخدمات B11–B19 | ⬜ OPEN | §6.2–6.3 |
| P11 التدقيق النهائي (ما لم يُختبر مذكور) | ⬜ OPEN | §5 + §6.2 |
| B01–B19 كصفحات/فروع | ⬜ OPEN | §6.3 |
| DB URL / RLS runtime tests | ⛔ BLOCKED | يحتاج `SUPABASE_DATABASE_URL` + `SUPABASE_CA_CERT` |
| إذن مصدر صوتي | ⛔ BLOCKED (بشري) | §7 |
| corpus أذكار موثّق | ⛔ BLOCKED (بشري) | §7 |

---

## 12) أول خطوات المنفّذ التالي (بالترتيب)

1. `cd "K:\Knoux Projects\YaRasoolAllah\Base"` → `git fetch origin` → تأكد `HEAD == origin/main` (≥ `389a065d`) وشجرة نظيفة → `gh run list --limit 6` وتأكد أن آخر runs خضراء (إن لا، أصلح أولًا).
2. اقرأ كاملًا: `START_HERE_AGENT_PROMPT.md` → `MIHRAB_EXECUTION_ADDENDUM.md` → الوثيقة الأم → هذا الملف (تم).
3. **إعادة هيكلة كاملة لكل الأقسام (قرار المالك 2026-12-22)** — اقرأ `docs/mihrab-delivery/owner-review-2026-12-22/DIRECTIVE.md` + افتح اللقطات الـ12 بنفسك → وثيقة رؤية/تدقيق بأدلة + قائمة ما لم يُختبر → إعادة تصميم كاملة (سبلاش شيل حصري بطيء انسيابي غير تقليدي + لودر/انتقال جديد + كل الأقسام + خطوط) → ثم P5 → P11.
4. **P5** بخطوات §6.1 (spec → seed → API → المشغل → الصفحة → اختبارات → لقطات → commit+push → تحقق SHA/CI).
5. **P6 → P11** بالترتيب مع `docs/specs/<branch>.md` قبل كل فرع، ولقطات قبل/بعد، واختبارات، وcommit+push لكل إنجاز.
6. لا تدّعِ PASS بلا دليل؛ سجّل BLOCKED بوضوح؛ أكمل لأقصى حد ممكن دون انتظار موافقات بين الفروع.

---

## 13) عهد التسليم

> **هذه مهمة تنفيذ وليست مهمة إعداد خطة أو تقرير.**
> ابنِ «محراب النور» كعالم إسلامي رقمي جميل، مبهج، رحيم، غني بالمحتوى والصوت والتفاعل — منتج حقيقي يفتحه الزائر فيقرأ ويسمع ويبحث ويتعلم ويحفظ ويستفيد.
> احفظ كل مرحلة على `main` بدليلها، ولا تدّعِ ما لم تثبته، **وابذل قصارى جهدك في هذا العمل المبارك.**

*— نهاية الملف الجامع —*
