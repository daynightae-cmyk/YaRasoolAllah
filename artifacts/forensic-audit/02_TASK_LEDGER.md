# سجل المهام الموحّد (Task Ledger) — YaRasoolAllah

**القاعدة:** الحالة تُمنح فقط بدليل. «قيل في المحادثة» ليس دليلًا. ملف `IMPLEMENTATION_LEDGER.json` القديم (71 سجلًا) اعتُبر ادّعاءً تاريخيًا وأُعيد التحقق منه، لا مصدرًا للحالة.

**الرموز:** ✅ `VERIFIED_COMPLETE` · 🟡 `IMPLEMENTED_NOT_VERIFIED` · 🟠 `PARTIALLY_IMPLEMENTED` · 🔵 `IN_PROGRESS` · ⛔ `BLOCKED` · ⚪ `NOT_STARTED` · ♻️ `SUPERSEDED` · 🔁 `DUPLICATE` · ⚠️ `CONFLICTING` · ❓ `UNKNOWN`

---

## أ) المنصة والهيكل

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T01 | SPA + 50 مسارًا (43 عرضًا + 7 تحويلات) | ✅ | `client/src/App.tsx` + `data/routes.csv` + CI `public-shell-routes` | لا شيء |
| T02 | الهيكل البصري الموحّد (header/main/footer/mobile nav) | ✅ | `InstitutionShell` + `institution-shell-contract` + 119 لقطة | لا شيء |
| T03 | RTL افتراضي + Dark/Light + design tokens | ✅ | `client/index.html` (`dir=rtl`, dark) + 80 لقطة visual-audit بلا overflow | لا شيء |
| T04 | الصفحة الرئيسية | ✅ | تشابه 81.9% + لقطات + e2e | دقة بكسل غير مقيسة |
| T05 | بوابة الدخول (Google/هاتف/passkey discovery) | 🟠 | `artifacts/access-portal/report.json` (discovery ok, 6 لقطات) + `auth-access` test | لا يمكن إثبات جلسة إنتاج |
| T06 | جلسات JWT في الإنتاج | ⛔ | `/api/health` 503 `RUNTIME_CONFIG_MISSING` | `JWT_SECRET` غائب |
| T07 | تقدّم القراءة والإشارات المرتبطة بالحساب | ⛔ | `db-persistence/report.json`: blocked | `DATABASE_URL` غائب |
| T08 | إعدادات الصلاة المحفوظة | ⛔ | نفس السبب + routes الموجودة | DB |
| T09 | الملف الشخصي | ⛔ | نفس السبب | DB |
| T10 | PWA shell + manifest | 🟡 | `manifest.webmanifest` + `pwa-shell` في CI | لا اختبار تثبيت/offline حقيقي |
| T11 | تطبيق Electron (Windows) | 🟡 | `desktop/main.cjs` + `electron-builder.config.cjs` + سكربتات | لا بناء/تشغيل موثّق في هذه الجولة |
| T12 | تطبيق Android (Capacitor) | 🟡 | `capacitor.config` + سكربتات APK | لا APK مبني/موقّع |
| T13 | البحث القانوني الموحّد | ✅ | `canonical-search` + `legacy-search-contract` في CI | لا شيء |
| T14 | عزل الـ legacy API (410) | ✅ | `server/routes.ts` + اختبار `vercel-main-api` | لا شيء |

## ب) القرآن والعبادة

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T15 | نص القرآن 114/6,236 (Tanzil) | ✅ | `quranCorpus.ts` (6,236 مفتاحًا فريدًا) + `/api/content/surahs` 200 | لا شيء |
| T16 | ترقيم المصحف والصفحات | ✅ | `test:mushaf` ضمن CI الأخضر | لا جلسة قراءة يدوية |
| T17 | التفسير (QuranEnc الميسّر) | ✅ | probe إنتاج 200 + 4.5KB نص عربي | تغطية سور غير مقيسة |
| T18 | الترجمات (AlQuran Cloud / Saheeh) | ✅ | probe إنتاج 200 + نص إنجليزي | لا شيء |
| T19 | التلاوات (MP3Quran) | ✅ | probe 200 + 9 قرّاء + روابط CDN | لا اختبار تشغيل صوت فعلي |
| T20 | قبلة/مواقيت/تسبيح/تقويم/ذكر اليوم | 🟡 | مسارات + لقطات e2e | حسّاسات الجهاز والموقع غير مختبرة |
| T21 | مساحة دراسة القرآن | ✅ | `quran-sanctuary` + `quran-study` artifacts | لا شيء |

## ج) الحديث

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T22 | قاعة الحديث REF-04 | ✅ | `artifacts/reference-parity/hadith/verdict.md` = MATERIAL PARITY SHIPPED + 5 لقطات | لا درجة بكسل |
| T23 | استيراد 6 مجموعات / 34,153 | ✅ | `index.json` محلي وإنتاج (47KB، totals صحيحة) + `hadith-corpus-integrity` | 379 فراغًا مستبعدًا (معلن) |
| T24 | قارئ المجموعات الكامل في العميل | ✅ | `HadithCorpusShelf` يحمّل `index.json` والكتب + ترشيح داخلي | الترشيح بالاسم لا بحث نصي كامل |
| T25 | بحث الحديث على الخادم | ⛔ | `/api/content/hadith/search?q=صلاة` → `[]` | DB بها 4 سجلات فقط |
| T26 | صدق حالة الـ corpus | ✅ | `/status` = `fullCorpusAvailable:false`, blocker معلن | لا شيء |
| T27 | المراجعة العلمية والحقوق التحريرية | ⛔ | blocker `credentials_rights_editorial_review` | جهة مراجعة بشريّة |

## د) المكتبة والمخطوطات

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T28 | فهرس المكتبة 9,129 عملًا | ✅ | `library-catalog.v1.json` + `/search` 200 | 531 عملًا بلا عنوان عربي (معلن) |
| T29 | قاعات/أرفف/3D للمكتبة | ✅ | `library-3d-halls`/`stacks`/`full-shelves` + 18 لقطة smoke | لا جلسة قراءة بشرية |
| T30 | قارئ OpenITI وحقيقة العرض | ✅ | `library-reader-truth` + `iiif-reader` tests | يعتمد على شبكة خارجية |
| T31 | مخطوطات Gallica/QDL IIIF | 🟠 | إنتاج: 502 `provider_blocked` (403 upstream)؛ **مصدر جديد ناجح** (Internet Archive/BULAC) يعمل محليًا: 200 بمانيفست 188KB | المزوّدان محجوبان؛ المصدر الجديد **غير منشور** (commit محلي) |
| T32 | مخطوطات QDL IIIF | 🟡 | `qdl.qa` في allowlist الوكيل · الحالة الآن `provider_blocked` (403) | لا probe ناجح مسجّل |
| T33 | parity المكتبة REF-01/68 | 🟡 | commit محلي `9826d46`: قاعة المكتبة + صفحة تفصيل العمل + `verdict.md` + 9 لقطات «بعد» + `02-after-metrics.json` | غير منشور؛ suite p0 حمراء (§T65) |

## هـ) السيرة والأطلس

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T34 | قاعدة السيرة 101 حدثًا | ✅ | 53+48 في `events-*.ts` + `seerah-database` + `seerah-event-graph` | لا شيء |
| T35 | 15 عالمًا ثلاثي الأبعاد قابلًا للمشي | ✅ | `WORLD_SCENES` = 15 + WebGL في 119 لقطة + `seerah-world-contract` | العمق/اللعب غير مقيس |
| T36 | عمق اللعب والفيزياء | 🟡 | قائمة المشي موجودة | لا قياس FPS/أجهزة |
| T37 | 7 مشاهد غزوات | 🟡 | `GHAZAWAT_SCENES` = badr/uhud/khandaq/khaybar/fath/hunayn/tabuk | لا e2e لكل مشهد |
| T38 | الأطلس (تكوين/تفاعل/terrain) | ✅ | 77.2% + `atlas-*` tests + لقطات | لا شيء |
| T39 | خريطة العلاقات | ✅ | 69.8% + `relationships-contract` | لا شيء |
| T40 | صفحة Seerah AWS | 🟡 | `seerah-aws-contract` + `artifacts/seerah-aws` | لا تحقق نشر فعلي |
| T41 | 206 توقيعًا علميًا للسيرة | ⚪ | 0/206 في الـ ledgers | لا مراجع بشري |

## و) الأطفال

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T42 | قاعة الأطفال REF-05 | ✅ | `kids/verdict.md`: Composition PASS + 12 لقطة | Material OPEN |
| T43 | 45 قصة كاملة | ✅ | 45 `adaptationId` + `kids-story-content` + `story-engine` | لا شيء |
| T44 | Material parity (فوتوريال) | 🟠 | فرق خام 47.0% (diff لا parity) | خشب/معدن/أوراق مبسّطة |
| T45 | سجل يوتيوب للأطفال | ✅ | `validate:kids-youtube` ضمن CI الأخضر | 9 تحذيرات postMessage من ودجت خارجي |

## ز) نور والوسائط

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T46 | مسرح نور | 🟠 | 79.4% + `smoke:noor` + 8 جلسات عمل | تشغيل المزوّد غير مُثبت حيًّا |
| T47 | بوابات المراجعة الإعلامية | 🟡 | `media-review-integrity` + صفحة review | لا جلسة مراجعة فعلية |
| T48 | بيانات discovery (4,389 سجلًا) | ✅ | `media-discovery.generated.ts` (13.1MB) | حجمها عبء أداء |

## ح) المعرفة والحوكمة

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T49 | سجل المصادر (12) والمعرفة (72) | ✅ | `shared/source-registry.ts`, `knowledge-registry.ts`, `validate:sources` | لا شيء |
| T50 | سياسة اللغتين AR/EN | ✅ | `multilingual-closure` + chip لغة صادق في الأطفال | لا ترجمة كاملة للـ corpus |
| T51 | رسم بصيرة المعرفي | ✅ | `basirah-knowledge-graph` | لا شيء |
| T52 | المساعد الذكي | 🟡 | `assistant-mount` + `assistant-authority-boundary` | يتطلب مزوّدًا/مفتاحًا؛ لم يُجرَّب حيًّا |

## ط) الهوية البصرية

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T53 | 12 مسارًا مقيسًا بصريًا | 🟠 | `visual-parity/report.json` 68.3–81.9% | مقياس تشابه لا بكسل |
| T54 | 10 أهداف reference-only | ⚪ | `REFERENCE_ONLY_TARGETS.md` | إنتاج فني/مشاهد |

## ي) التشغيل والأمن والجودة

| ID | المهمة | الحالة | الدليل | الفجوة |
|---|---|---|---|---|
| T55 | CI على HEAD | ✅ | Quality `48341427517` + Verify `48341427617` نجحا | لا شيء |
| T56 | نشر المحتوى العام | ✅ | `/`, `/surahs`, `/knowledge`, `/library/search` = 200 | لا شيء |
| T57 | الطبقة الشخصية في الإنتاج | ⛔ | health 503 | env |
| T58 | حماية فرع `main` | ⚪ | GitHub API 404 | لا branch protection |
| T59 | أمن التبعيات | 🟠 | 1 critical + 3 high (`npm audit --omit=dev`) | ترقيات SemVer |
| T60 | ميزانية الأداء | 🟠 | chunk 12MB + public 208.8MB + Google Fonts | لا Lighthouse |
| T61 | إتاحة آلية (RTL/labels/overflow) | ✅ | 119 حالة + `hadith-kids-accessibility-contract` | لا شيء |
| T62 | تدقيق WCAG بقارئ شاشة | ⚪ | لا يوجد | جهد بشري |
| T63 | seed قاعدة البيانات عند cold start | 🟡 | `api/public.ts` | يفشل مع غياب DB؛ سلوك غير مقيس |
| T64 | تسليم commit المكتبة/المخطوطات إلى `origin/main` | ⛔ | `git push` → 403 (بريد GitHub غير مُتحقَّق) | قرار/إجراء من المالك |
| T65 | سلامة `npm run test:p0` على الـcommits المحلية | ⛔ | على `9826d46`: 113 اختبارًا · 112 ناجح · **1 فاشل** (`scripts/iiif-reader.test.ts:28`)؛ أُعيد الفحص على `4504093`: 8 · 7 · 1 فاشل | تحديث الاختبار أو إعادة حالة المصدر |
| T66 | parity المصادر REF-02/REF-21 | 🟡 | commit محلي `4f2e54a` (22:01) «source library hub + verification desk» | غير منشور؛ لم أفحص لقطاته |
| T67 | parity القرآن REF-03/REF-63 | 🟡 | commit محلي `4504093` (22:16) «Qur'an knowledge chamber + reader dashboard» | غير منشور؛ لم أفحص لقطاته |

---

## ملخّص الحالات

| الحالة | العدد |
|---|---|
| ✅ VERIFIED_COMPLETE | 33 |
| 🟡 IMPLEMENTED_NOT_VERIFIED | 14 |
| 🟠 PARTIALLY_IMPLEMENTED | 7 |
| 🔵 IN_PROGRESS | 0 |
| ⛔ BLOCKED | 9 |
| ⚪ NOT_STARTED | 4 |
| ❓ UNKNOWN | 0 |
| **الإجمالي** | **67** |

> **ملاحظة:** لا يوجد أي سجل بحالة `SUPERSEDED` أو `DUPLICATE` أو `CONFLICTING` بين مهام المنتج الحالية: العمل المكرر في المحادثات أُزيح فعليًا بالدمج على `main`، ولم يبقَ منه إلا ملفات لقطات غير متعقَّبة ومعلنة.

---

## تحديث Sprint 0 (2026-12-09) — الوكيل التقني الرئيسي (KNOUX MAX)

| ID | المهمة | الحالة الجديدة | الدليل | الفجوة المتبقية |
|---|---|---|---|---|
| **T59** | أمن التبعيات | 🟡 → 🟢 جزئي (استثناء آمن) | `ws` → ^8.23.1، `cross-spawn` → ^7.1.2 (dev) مثبتان. `zod` يُترك ^3.24.2 لأن الإصلاح 4.6.7 Major كاسر. | ترقية zod في Sprint لاحق مع تقييم توافق |
| **T64** | تسليم commit المكتبة/المخطوطات إلى origin/main | ⛔ (بدون تغيير) | `git push origin main` يرجع 403 (بريد GitHub غير مؤكد) | تأكيد بريد الحساب من المالك → push → CI → نشر |
| **T65** | سلامة P0 على المحليات | ⛔ → ✅ | `scripts/iiif-reader.test.ts` مصلح (`provider_blocker` يطابق الحقيقة). `npm run test:p0` = 1098/1098 ناجح. `npx tsc --noEmit` exit 0. `npm run build` ناجح. | النشر معلق على T64 |
| **SEC-1 / B-02** | كتابة المراجعات غير المصادقة + reviewerId من العميل | ✅ على مستوى الكود | `server/content-routes.ts`: fail-closed افتراضي + reviewerId من `req.user` فقط. `server/create-public-content-app.ts`: تمرير `requireAuth`. | النشر معلق على T64 |

**ملحوظة:** جميع التعديلات أعلاه موجودة على `main` المحلية (ahead 3 عن `origin/main`) وتجتاز TypeScript + البناء + P0 بالكامل. لا شيء نُشر إلى الإنتاج بعد بسبب T64/G-27.
