# تقرير الجرد والخطة التنفيذية — «محراب النور» B01–B19

- الريبو: `daynightae-cmyk/YaRasoolAllah` — `K:\Knoux Projects\YaRasoolAllah\Base`
- الفرع: `main` — HEAD وقت الجرد: `0f61a32e9c9cd66992a27b64d62ef2cb0bab4191` (= `origin/main` قبل أي تعديل)
- GitHub Actions لـ HEAD: Quality Gates ✅، Visual Golden Verify ✅، Deploy Production ✅، Production Content Probe ✅
- حالة شجرة العمل قبل التعديلات: نظيفة (`git status` فارغ)

---

## 1. حالة الأدلة الأساسية (Baseline)

| الفحص | الأمر | النتيجة |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | EXIT=0 (57s) |
| Lint | `npm run lint` | EXIT=0 (44s) |
| اختبارات مختارة | `npx tsx --test server/auth.test.ts server/content-routes-auth.test.ts server/public-route-contract.test.ts scripts/quran-audio-failure-states.test.ts scripts/mp3quran-stream.test.ts` | EXIT=0 (9s) |
| تشغيل الخادم | `PORT=3039 ALLOW_EPHEMERAL_PERSISTENCE=true npm run dev` | `serving on port 3039` — seed: 114 سورة، 6236 آية، 7 مجموعات حديث |
| `GET /` و `GET /quran-audio` | `Invoke-WebRequest` | 200 / 200 |
| `GET /api/content/audio/reciters?sura=1` | نفس الخادم | 200، 44KB، يحوي «فارس عباد | حفص عن عاصم - مرتل | moshaf=81 | https://cdn.mp3quran.net/audio/fares-abbad/r1/001.mp3» |
| لقطات ما قبل | `node scripts/capture-mihrab-baseline.mjs http://localhost:3039 artifacts/mihrab/baseline` | 14 لقطة (7 مسارات × جوال 390×844 + سطح مكتب 1366×768) كلها 200، `failed=0` |

اللقطات في `artifacts/mihrab/baseline/` مع `report.json` (غير متعقبة عبر `.gitignore` = `artifacts/`).
الملفات: `mobile-{splash,home,quran,quran-audio,audio,daily,prayer-guide}.png` و `desktop-*.png`.

### ملاحظات حقيقية من اللقطات
- **Splash الحالي** (`SplashCeremony` ثم `DawnThreadSplash` للأطفال): ليس تصميم `splash.svg` (قوس + نجمة ثمانية + دائرتان). الحالي «بوابة النور — يا رسول الله ﷺ».
- **`/quran-audio` و`/audio`** الحاليان: صفحة «عالم من التلاوة والصوت» تعرض أرقامًا (114، 1، 222) وبطاقات مزودين MP3Quran وموسوعة مشغّل، ولا تعرض مشغّل الفارس الافتراضي وتصميم `audio-library.svg`.
- **`/quran`** شغّال ببيانات Uthmani حقيقية (الفاتحة 7 آيات) — يجب إعادة استخدام خدماته لا استبدالها.
- مسار طلب `reciters?sura=1` يعمل فعلًا ويُعيد فارس عباد من MP3Quran.

---

## 2. فحص مباشر لمصادر الصوت (TVQuran + MP3Quran)

فُحصت الروابط الفعلية بـ `Invoke-WebRequest` و`node scripts/probe-tvquran.mjs` (Playwright-Chromium حقيقي):

| المصدر | الرابط | نتيجة الفحص الحقيقي |
|---|---|---|
| Fares collection embed | `https://www.tvquran.com/ar/recitation/29/collection_embeddable` | HTML 200، 342KB، لا `X-Frame-Options` ولا `Content-Security-Policy` ⇒ قابل للتضمين. يحوي روابط `//download.tvquran.com/download/TvQuran.com__Fares.Abbad/001.mp3 … 114.mp3` و228 مشغّل صوت. عند التحميل بدأ العرض `001.mp3` (206) دون أي autoplay مسموع. |
| Fares 001/114/038 | `https://download.tvquran.com/download/TvQuran.com__Fares.Abbad/001.mp3` إلخ | HEAD 200، `Content-Type: audio/mpeg`، `Accept-Ranges: bytes`، أحجام 360KB / 244KB / 6.3MB. |
| Ruqyah embed + MP3 | `…/ar/selection/946/embeddable` و `…/selections/64/590e62138dcdf.mp3` | HTML 200 (10.5KB)، يحوي `//download.tvquran.com/download/selections/64/590e62138dcdf.mp3`، المجلد أعطى 206. |
| Athkar صباح/مساء embed + MP3 | `…/ar/selection/5|6/embeddable` و `…/TvQuran.com__Athkar/TvQuran.com_athkar_05|06.mp3` | 200، 06 حجم 9.8MB، المجلد أعطى 206 للـ 05. |
| أذكار نوم بفارس عباد | — | **غير موجود/غير متحقق** ⇒ لا ننسبها لفارس إطلاقًا (نصوص فقط + تلاوة مسائية اختيارية). |

### تفسير سياسة الحقوق (Addendum §1)
- «لا مصدر يُعد مؤذونًا بعد»: `recitation_sources.permission` يبدأ `unverified`، وكل ما يُبنى يُعرض **باسم المصدر والرابط** وتصريحه، دون ادعاء إذن مكتوب.
- لذلك: مشغّل `audio-library` يبني على `GET /api/content/audio/reciters?sura=N` الموجود (شرط موثّق في `server/mp3quran-catalog.ts` + سلوك فعلي واضح)؛ وعناصر TVQuran (رقية + أذكار) تُعرض **بذات الروابط** مع `permission: unverified` في سجل المصادر و`attribution` ظاهر دائمًا، وتُخفى تلقائيًا إذا مُنع المصدر.
- لا نُعيد استضافة أي MP3 في الريبو؛ المشغّل يقرأ الروابط الخارجية فقط.

**قرار الإخفاء الفوري:** أي `recitation_sources` بحالة `refused` أو (`permission=unverified` بلا رابط مصدر) لا يُعاد في `/api/content/audio/library` ولا `/api/content/audio/reciters`.

---

## 3. جرد البنية القائمة واتخاذ قرار «تمديم / إنشاء»

| المجال المطلوب (B01–B19) | موجود حاليًا | الملفات | القرار |
|---|---|---|---|
| التوجيه والهيكل | wouter + `VisualRoute` + `InstitutionShell` + `public-shell.ts` | `client/src/App.tsx`, `visual-golden/components/shell/*`, `lib/public-shell.ts` | **تمديم** — إضافة مسارات `/mihrab/*` إلى `isCanonicalVisualPath` + `INSTITUTION_WINGS` |
| التصميم والتوكنز | `visual-base.css` (obsidian/ivory) + `.module.css` | `visual-base.css`, `components/*/*.module.css` | **تمديم + طبقة توكنز جديدة** `--mh-*` من `design-refs` (#0b1230,#121c45,#1b2a63,#ffab3d,#ffc46b,#3fd1c4,#fff9ee) دون كسر الثيم الحالي، وإضافة `--soft-try` (كهرماني) |
| Splash/Loader | `SplashCeremony` (بوابة النور) + `DawnThreadSplash` (أطفال) + `MigrationLoader` (قافلة) + `boot-progress.ts` (تقدّم حقيقي) | `components/ceremony/SplashCeremony.tsx`, `lib/boot-progress.ts` | **إعادة تصميم** شاشة الافتتاح لتطابق `splash.svg` والحفاظ على الميلستونات الحقيقية؛ وتوحيد Loader لكل قسم بناءً على `loader.svg` (قوس + 8 نقاط + تقدّم). لا مؤقتات وهمية |
| القرآن | `/quran` + `storage.getAllSurahs/getAyahsBySurah` + `migrations` `quran_surahs/quran_ayahs` | `pages/QuranPage.tsx`, `services/quranService`, `server/storage.ts` | **إعادة استخدام** — نصوص المصحف تُقرأ من قاعدة البيانات، لا نولّد نصًا دينيًا |
| الصوت | `server/mp3quran-catalog.ts` + `GET /api/content/audio/reciters?sura=N` + `AudioPage.tsx` + `quran-recitation.ts` (Fares 81:81) + `services/audio.ts` | كما سبق | **تمديم** — إضافة `/api/content/audio/library` (المصادر + الفارس + الرقية + الأذكار من DB)، مشغّل موحّد `MihrabAudioPlayer` للاستخدام في B01/B03/B05/B09/B10/B16 |
| الأذكار والرقية/درع النور | `daily` + `worship-tools.ts` + `knowledge-registry` | `pages/DailyPage.tsx`, `services/worship-tools.ts` | **إنشاء** B09/B10 (`adhkar_items`, `ruqyah_evidence`) مع بوابات نصية من مصادر موثّقة في الريبو فقط، وما لا يوجد له مصدر ⇒ `source_required` ولا يُعرض |
| المواقيت والقبلة | `prayerTimesService`, `QiblaCompassPage`, `PrayerGuidePage`, `IslamicCalendarPage` | `services/prayer/*`, `visual-golden/pages/*` | **إعادة استخدام + تمديم** B11–B13 |
| الحفظ والألعاب | لا يوجد في visual-golden (جدول `game_sessions` غير موجود) | — | **إنشاء** B01–B07 + `hifz_items/hifz_reviews/game_sessions` |
| العائلة والمعلّم | `auth` JWT فقط (`users.id integer`)، لا `teacher_links` | `server/auth.ts`, `server/auth-routes.ts` | **إنشاء** B08 بمعرّف `integer` وربط `user_id INTEGER`، وسياسة عزل DB+API |
| المكتبة | `LibraryPage` + `storage` | `pages/LibraryPage.tsx` | **تمديم** B15 |
| الإتاحة والإعداد | `AccessPage`, `BabAlsamaaSettings` | `pages/AccessPage.tsx` | **تمديم** B17/B18/B19 |
| الجداول/الهجرات | 18 هجرة + `BOOTSTRAP_MIGRATIONS` + عقد `schema-bootstrap-contract.test.ts` | `migrations/*`, `server/schema-bootstrap.ts` | **إضافة هجرة `0019_mihrab_core.sql` وما بعدها** بنفس النمط + اختبار عقد |

### قرارات معمارية (Addendum §0/§2)
1. **لا Supabase Auth ولا UUID ولا `auth.uid()`**: نستخدم `users.id integer`، عمود `owner_user_id INTEGER REFERENCES users(id)` في جداول الأسرة/الآباء، و«RLS-equivalent» = تنقية استعلامات على مستوى الخادم مفروضة دائمًا + `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL` كما يفعل `0006_rls_lockdown.sql` (لا سياسات permissive).
2. **عزل DB**: سكربت `scripts/verify-rls.mjs` يتطلب أن يكون لكل جدول public تفعيل RLS؛ أي جدول جديد بدون `ENABLE ROW LEVEL SECURITY` + `REVOKE` يُفشل الفحص الثابت (`schema-bootstrap-contract.test.ts`).
3. **الحالة بعدم وجود DB محلية**: npm run dev يعمل بـ MemStorage (`ALLOW_EPHEMERAL_PERSISTENCE=true`)؛ اختبارات PostgreSQL/RLS الحقيقية **محجوبة** حتى توفير `SUPABASE_DATABASE_URL`+CA. لذا: (أ) نكتب SQL صحيحًا وعقدًا ثابتًا واختبارات وحدة للمنطق على MemStorage؛ (ب) نوثّق الحجب بنص صريح.
4. **النصوص الدينية**: لا توليد آلي. كل نص يُجلب إما من `quran_ayahs` في DB (المصحف) أو من `adhkar_items` بمرجع موثّق مضاف عبر هجرة مع رقم المصدر؛ وإن لم يوجد ⇒ `status='source_required'` ولا يُعاد للواجهة (الاستعلام يرشّح `status IN ('verified','licensed_asset','original_reviewed')`).
5. **أرقام حقيقية فقط**: حذف أي أرقام من `client/src/data/quranAudio.ts` وعدم عرض عدّادات مشاهدات/تقييمات.
6. **فارس عباد افتراضي** عبر MP3Quran (81:81 موجود فعلًا للـ 114 سورة) + TVQuran embeds الروابط أعلاه.

---

## 4. خطة التنفيذ بترتيب Addendum (P1→P11) مع ملفات فعلية

| المرحلة | المحتوى | الملفات الرئيسية |
|---|---|---|
| **P1 — الميثاق + الاختبارات** | حارس عبارات ممنوعة + enum درجات المحتوى + تحقق استعلام «عرض المؤكد فقط» | `shared/content-charter.ts`, `scripts/content-charter.test.ts` |
| **P1 — الهجرة** | `0019_mihrab_core.sql` + `0020_mihrab_ruqyah_family.sql`: `content_registry`, `recitation_sources`, `recitations`, `recitation_tracks`, `adhkar_items`, `ruqyah_evidence`, `service_content`, `child_profiles`, `teacher_links`, `family_circles`, `family_circle_members`, `khatma_campaigns`, `khatma_claims`, `hifz_items`, `hifz_reviews`, `game_sessions` + RLS lockdown + REVOKE | `migrations/0019_*.sql`, `migrations/0020_*.sql`, `server/schema-bootstrap.ts`, `scripts/schema-bootstrap-contract.test.ts` |
| **P2 — سلامة نص القرآن** | manifest + اختبار انعدام التغيّر | `scripts/quran-text-integrity.test.ts` |
| **P3 — أدوار المراجعة** | ربط `content_registry.status` بالـ API | `server/content-registry.ts` |
| **P4 — التوكنز + Splash + Loader** | `--mh-*` + `--soft-try`، إعادة تصميم الافتتاح طبق `splash.svg`/`loader.svg` مع احترام `useBootProgress` و`prefers-reduced-motion` | `client/src/visual-golden/styles/mihrab-tokens.css`, `components/mihrab/MihrabSplash.tsx`, `MihrabLoader.tsx` |
| **P5 — الصوت** | `GET /api/content/audio/library` + مشغّل `MihrabAudioPlayer` (idle/loading/playing/paused/offline/error, repeat, A–B, speed, sleep timer, MediaSession) + صفحة `/mihrab/audio` بتصميم `audio-library.svg` + فارس افتراضي | `server/mihrab-audio.ts`, `client/src/visual-golden/components/mihrab/MihrabAudioPlayer.tsx`, `pages/MihrabAudioPage.tsx` |
| **P6 — الحفظ والألعاب** | B01–B07 + `game_sessions.state` | `server/mihrab-hifz.ts`, `pages/MihrabHifzPage.tsx` إلخ |
| **P8 — الأذكار والرقية** | B09 + B10 (بوابة كبار + 3 شروط تأريض + intent picker بلا خيارات تشخيص + «نسأل الله العافية» + evidence `needs_review`) | `pages/MihrabShieldPage.tsx`, `MihrabRuqyahPage.tsx`, `server/mihrab-adhkar.ts` |
| **P9 — العائلة والمعلّم** | B08 مع `approved_by_parent` | `pages/MihrabFamilyPage.tsx`, `server/mihrab-family.ts` |
| **P10 — B11–B19** | واحدًا واحدًا مع تمديد ما هو موجود | `pages/MihrabPrayerPage.tsx` … |
| **P11 — التدقيق النهائي** | axe + responsive 360/390/768/1366/1920 + reduced-motion + لقطات قبل/بعد | `scripts/` |

---

## 5. العوائق الصريحة (Blocked) — لا تُخفي
1. **PostgreSQL حقيقي**: لا `psql`/Docker/WSL ولا `SUPABASE_DATABASE_URL` في `.env`؛ كل فحوص RLS الديناميكية محجوبة حتى توفيرها من المالك. البديل الحالي: عقد ثابت + وحدة.
2. **إذن الصوت**: لا `permission=terms_allow/written_permission` موثّق لأي مصدر (طبقًا لِـ Addendum) ⇒ كل الصوت يعمل بسياسة «المصدر المعلن، غير مُصرَّح» مع نسبة ظاهرة.
3. **أذكار بأسانيد موثقة**: لا يوجد في الريبو حتى الآن محتوى أذكار مُخرّج؛ لا نولّد نصًا.
4. **السطحية البشرية**: مراجع شرعي، أجهزة iOS/Android، عائلات اختبار.
5. **Preview**: السيرفر المحلي على 3039؛ بورتات 3337/3342/3345 لمشاريع أخرى ولا تُوقف.

## 6. أوامر مكافئة للتحقق بعد كل مرحلة
```powershell
npx tsc --noEmit
npm run lint
npx tsx --test scripts/schema-bootstrap-contract.test.ts scripts/content-charter.test.ts ...
node scripts/capture-mihrab-baseline.mjs http://localhost:3039 artifacts/mihrab/<phase>
```

---

## P1 — content charter + forward schema (DONE, verified by unit/contract tests)

Evidence from this checkout (exit codes captured):

- migrations/0019_mihrab_core.sql (16 mh_* tables, forward-only, no Supabase Auth / no UUID / no `auth.uid()`; identity stays `users.id integer`; every table gets `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL` with zero permissive policies, same posture as `0006`).
- `server/schema-bootstrap.ts` mirrors all 45 statements of 0019 verbatim (BOOTSTRAP_MIGRATIONS last entry `0019_mihrab_core.sql`).
- `scripts/content-charter.ts` + `scripts/content-charter.test.ts`: six-grade enum, showable-only rule (first three), banned-phrase scan (diagnosis / exorcism / guarantee / fear / fake-counter families with Arabic normalisation) over all `client/src`, `server`, `shared` sources, ruqyah intent allow-list (4 non-diagnostic intents), 3 grounding keys, closing `نسأل الله العافية`, adult gate `هذا الركن للكبار فقط`.
- `scripts/verify-rls.mjs` + `scripts/verify-rls-fresh.mjs` table lists extended with the 16 `mh_*` tables so live/fresh RLS verification asserts them once a PostgreSQL URL is available (still BLOCKED here: no psql / no DB URL).
- Commands: `npx tsx --test scripts/schema-bootstrap-contract.test.ts scripts/content-charter.test.ts` → 22 tests, 0 fail, EXIT=0; `npx tsc --noEmit` → EXIT=0; `eslint` on the five changed files → EXIT=0.

Note for later phases: the rejected first draft named tables without the `mh_` prefix and was removed before commit; the committed schema uses `mh_*` exclusively so it cannot collide with the 0018 kids tables (which remain untouched, legacy Supabase-oriented SQL that the runtime never executes).