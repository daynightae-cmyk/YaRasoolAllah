# 06 — ميزانية الإصدار وخطة الإغلاق (Release Backlog)

**القاعدة:** لا إصدار بلا دليل. كل بند له: دليل، ملفات، معيار قبول، أمر تحقق،
وrollback. **لا يُغلق بند بكود غير مدفوع** أو باختبار غير مشغّل.
**الترتيب إلزامي:** P0 أولًا، ثم P1. لا تبدأ P2/P3 قبل أن يصبح
`main == origin/main` وCI أخضر وكل P0 مغلق أو موثق كـ`BLOCKED_OWNER`.

---

## 0. بوابات الإصدار (Release Gates)

| البوابة | الشرط | الدليل |
|---|---|---|
| G-0 Git | `HEAD == main == origin/main` · شجرة نظيفة · لا stashes | `git rev-parse` + `git status` |
| G-1 CI | Quality Gates + Visual Golden Verify success على نفس SHA | `gh run list` |
| G-2 Build | `check` + `lint` + `test:p0` + `build` | exit 0 |
| G-3 Data | `validate:sources` PASS · `review:seerah` بلا ادّعاء توقيع | سجل الأوامر |
| G-4 Security | `npm audit --omit=dev` = 0 · لا أسرار جديدة | تقرير |
| G-5 Performance | `/kids` ≤ 350KB gzip JS · `/library` ≤ 1MB · LCP ≤ 4s | Playwright |
| G-6 Visual | 5 verdicts محدثة + لقطات AR/EN mobile/desktop | `verdict.md` |
| G-7 Deploy | Vercel READY + alias + SHA مطابق (أو `BLOCKED_VERIFICATION`) | لوحة Vercel/`vercel inspect` |
| G-8 Content | لا Route فارغ · لا زر ميت · كل كتاب له معاينة | تقرير جرد |

---

## 1. P0 — لا إطلاق قبلها

### P0-01 — إنهاء chunk الـ12MB على `/kids`

| العنصر | التفصيل |
|---|---|
| الدليل | `review-gates-CBJ5B0Af.js` = 10,540.62KB minified / 805.61KB gzip؛ `/kids` = 17,057KB decoded |
| السبب | `KidsPage` → `MediaLibrarySection` → `media-discovery.generated.ts` (13,143,281B) |
| الملفات | `pages/KidsPage.tsx` · `components/media/MediaLibrarySection.tsx` · `services/media/*` · `data/media-discovery.generated.ts` |
| الإصلاح | افصل الكتالوج إلى JSON/sharded API؛ `lazy()` للمكوّن؛ لا static import من Route |
| القبول | `/kids` ≤ 350KB gzip JS · لا `review-gates` في موارد الصفحة · `/media-review` يعمل |
| التحقق | Playwright: `performance.getEntriesByType('resource')` + `npm run build` |
| Rollback | feature flag `?media=off` أو revert الـlazy فقط |

### P0-02 — كتالوج المكتبة 10.7MB بلا ضغط/كاش

| العنصر | التفصيل |
|---|---|
| الدليل | 10,775,801B · بلا `Content-Encoding` · `max-age=0` · 2.0–2.5s |
| الإصلاح | `index.json` ≤ 300KB + shards ≤ 500KB + تفاصيل عند الطلب؛ Brotli/Gzip؛ `immutable` للأصول المهشّرة |
| الملفات | `client/public/data/*` · `LibraryPage.tsx` · `services/library*` · `vercel.json` |
| القبول | أول تحميل `/library` ≤ 1MB مضغوط · `Content-Encoding` موجود · `max-age` ليس 0 |
| التحقق | `curl -H 'Accept-Encoding: br,gzip' -D -` + Playwright transferSize |
| Rollback | أبقِ `library-catalog.v1.json` كنسخة احتياطية حتى نجاح الاختبارات |

### P0-03 — هويات الدخول إلى Postgres

| العنصر | التفصيل |
|---|---|
| الدليل | `server/auth-identities.ts:123` يكتب `data/auth-identities.json`؛ Vercel filesystem غير دائم |
| الإصلاح | جدول `auth_identities` + `PgIdentityStore` + migration غير مدمرة + backfill اختياري |
| الملفات | `shared/schema.ts` · `migrations/` · `server/auth-identities.ts` · `server/storage.ts` |
| القبول | إنشاء هوية → cold start/إعادة نشر → القراءة ناجحة · لا فقدان |
| التحقق | test تكاملي + سيناريو إعادة تشغيل + `/api/auth/me` |
| Rollback | أبقِ `FileIdentityStore` للتطوير/الاختبار فقط؛ لا تعتمد عليه في الإنتاج |

### P0-04 — صدق طرق الدخول (Google/SMS)

| العنصر | التفصيل |
|---|---|
| الدليل | `google.enabled=false` · `/start` 501 · `phone.enabled=true` مع `smsProvider=none` |
| الإصلاح | اربط `phone.enabled` بـ`smsProvider`؛ فعّل Google بعد P0-03؛ أو أخفِ الخيار |
| الملفات | `server/auth-routes.ts` · `pages/AccessPage.tsx` (أو ما يعرض الخيارات) |
| القبول | كل طريقة ظاهرة تعمل فعليًا · لا 501/503 من زر ظاهر |
| التحقق | `/api/auth/methods` + رحلة كاملة + cold start |
| Rollback | أعد `enabled=false` وأخفِ الزر؛ لا تترك وعدًا |

### P0-05 — توحيد عقود المسارات العامة

| العنصر | التفصيل |
|---|---|
| الدليل | `/api/content/quran/translation` = 404؛ `create-public-content-app` لا يسجّل `registerQuranEncTranslationRoutes` |
| الإصلاح | `server/public-route-contract.ts` يستدعيه المصنعان + اختبار قائمة المسارات |
| الملفات | `server/create-app.ts` · `server/create-public-content-app.ts` · جديد `server/public-route-contract.ts` |
| القبول | كل مسار موثق يعمل من المصنع العام · لا 404 لعقد مسجّل |
| التحقق | `supertest`/fetch لكل مسار + `npm run test:p0` |
| Rollback | أبقِ المصنعين مع استدعاء العقد الجديد؛ لا تحذف القديم قبل نجاح CI |

### P0-06 — إثبات الإصدار وحماية `main`

| العنصر | التفصيل |
|---|---|
| الدليل | GitHub protection = 404 · هاش الإنتاج `index-CIgnwSGI.js` يختلف عن بناء محلي `index-CDiS4blz.js` |
| الإصلاح | فعّل branch protection (PR + required checks + منع force-push) · وثّق SHA النشر |
| الملفات | GitHub settings · `vercel.json` · `artifacts/production-audit-20261210/evidence/deploy.md` |
| القبول | `main` محمي · كل دمج عبر PR · Vercel READY + SHA مطابق أو `BLOCKED_VERIFICATION` صريح |
| التحقق | `gh api .../protection` + `vercel inspect`/لوحة |
| Rollback | لا تعطّل الحماية؛ إن تعذّر الوصول، وثّق `BLOCKED_OWNER` |

### P0-07 — حقيقة البيانات (حديث/سيرة/مكتبة)

| العنصر | التفصيل |
|---|---|
| الدليل | 4 عينات حديث في DB مقابل 34,153 في العميل · 0/206 توقيع سيرة · 58/9,129 قراءة |
| الإصلاح | `HadithRepository` موحد · وسم «عينة/فهرس» · خفض ادّعاء السيرة · عرض تغطية المكتبة |
| الملفات | `server/hadith.ts` · `server/storage.ts` · `services/seerah-database.ts` · `pages/LibraryPage.tsx` |
| القبول | `q=صلاة` لا يعيد `[]` إن الفهرس متاح · لا «verified» بلا توقيع · لا «9,129 كتابًا للقراءة» |
| التحقق | API probes + `review:seerah` + `catalogCapabilityReport` |
| Rollback | لا تحذف بيانات؛ أضف `source/indexed` وتراجع عن الادّعاء فقط |

### P0-08 — دمج أصول العالم الحي (7 GLB)

| العنصر | التفصيل |
|---|---|
| الدليل | 7 ملفات في `_world-experience-staging` (1.38–2.29MB) · 0 animations · 0 skins · static |
| الإصلاح | انسخ + حسّن + manifest + loader + placements + tests + حقوق |
| الملفات | `client/public/assets/3d/living-world/` · `components/seerah/world/*` · `services/world-assets.ts` |
| القبول | تظهر في 5 مشاهد على الأقل · لا تزيد وزن `/kids` · ≤ 250KB gzip/مشهد إضافي |
| التحقق | GLB parse + manifest hash + Playwright screenshot للمشهد |
| Rollback | feature flag `?worldProps=off`؛ الأصول الأصلية تبقى في staging |

### P0-09 — توحيد السيرة/الأطلس

| العنصر | التفصيل |
|---|---|
| الدليل | 4 تجارب سيرة + أطلس خريطة/مسرح؛ parity 68.3–72.6 |
| الإصلاح | «رحلة السيرة» بأربع بوابات (05 §3) · خريطة/مشهد · جواز مسافر |
| الملفات | `SeerahPage.tsx` · `SeerahWorldPage.tsx` · `AtlasPage.tsx` · `WorldSceneRegistry.ts` |
| القبول | 8 فصول + 15 مشهدًا + 206 سجلات بلا مسار ميت · لمس/كيبورد · reduced-motion |
| التحقق | Playwright AR/EN + screenshots + `npm run test:p0` |
| Rollback | أبقِ المسارات القديمة كـaliases حتى اكتمال التحويل |

### P0-10 — «مشكاة النور» + معاينة كل كتاب + ألعاب حقيقية

| العنصر | التفصيل |
|---|---|
| الدليل | 12 فصلًا/39,913B لكن قارئ نصي · 58/9,129 قراءة · 12MB أطفال |
| الإصلاح | تنفيذ 05 §4 (مشكاة) + §5 (معاينة كل كتاب) + §6 (3 ألعاب) |
| الملفات | `WhoIsMuhammadPage.tsx` · `LibraryWorkDetail.tsx` · `KidsPage.tsx` · مكونات جديدة |
| القبول | 12 مشكاة · كل عمل له معاينة · 3 ألعاب قابلة للعب · لا زر ميت |
| التحقق | Playwright + screenshots + `scripts/route-content-audit.test.ts` |
| Rollback | feature flags لكل تجربة؛ لا تحذف الصفحات القديمة |

---

## 2. P1 — بعد P0

| # | البند | القبول |
|---|---|---|
| P1-01 | تحسين 208.82MB أصول: WebP/AVIF، حذف/أرشفة غير المستخدم، `immutable` | أكبر صورة ≤ 300KB؛ لا أصل > 1MB بلا مبرر |
| P1-02 | `quranCorpus` 1.2MB: lazy/JSON + عدم تحميله في الأطلس | لا يظهر في موارد `/atlas` إلا عند فتح آية |
| P1-03 | CSP للـHTML + خطوط محلية | لا `unsafe-inline` للـscripts؛ fonts self-hosted |
| P1-04 | Rate limit موزّع + `trust proxy` | لا حجب جماعي؛ لا تجاوز عبر instances |
| P1-05 | `/api/health?deep=1` + sitemap + structured data | DB check + 200 sitemap + JSON-LD |
| P1-06 | SEO/OpenGraph/alternates + robots | كل Route رئيسي له title/description/canonical |
| P1-07 | A11y: axe على 10 Routes | 0 critical/serious |
| P1-08 | إزالة/توحيد 17 legacy page | لا صفحة مكررة موصولة |
| P1-09 | تغطية قراءة المكتبة 500+ | كل دفعة موثقة الحقوق |
| P1-10 | Gitleaks triage + تدوير عند اللزوم | تقرير بلا قيم + قرار مالك |

---

## 3. P2/P3 — تحسين لا يمنع الإطلاق

- **P2:** تصنيف 4,898 `UNCLASSIFIED_OPENITI`؛ إثراء أغلفة حقيقية؛ إصلاح `artifacts/visual-parity/report.json` (entries=0)؛ تسمية `review-gates`؛ توحيد `WhoIsMuhammadPage` المكرر.
- **P2:** Service Worker/PWA caching؛ offline للقراءة المحفوظة؛ مشاركة بطاقة النور.
- **P3:** مساعد أذكى بمصادر؛ audio مرخص؛ 3D إضافي؛ تحليلات احترام الخصوصية؛ i18n أوسع.

---

## 4. خطة التنفيذ الزمنية (مقترحة)

| المرحلة | المدة | المخرج |
|---|---|---|
| Sprint 0 | 1–2 يوم | P0-01/P0-02/P0-05 (أداء + عقد) |
| Sprint 1 | 2–3 أيام | P0-03/P0-04 (هويات + دخول) |
| Sprint 2 | 2–3 أيام | P0-08/P0-09 (عالم + سيرة) |
| Sprint 3 | 2–3 أيام | P0-10 (مشكاة + مكتبة + ألعاب) |
| Sprint 4 | 1–2 يوم | P0-06/P0-07 + بوابات الإصدار |

> المدد تقديرية، وليست وعدًا. كل Sprint ينتهي بـcommit + push + CI + دليل.

---

## 5. Rollback عام

1. كل ميزة جديدة خلف flag (`?experience=...` أو env) حتى إثبات الاستقرار.
2. لا تحذف بيانات/أصول؛ انسخ ثم استبدل.
3. احتفظ بآخر SHA إنتاج ناجح في `artifacts/production-audit-20261210/evidence/release.md`.
4. عند فشل النشر: أعد alias إلى آخر deployment READY، ثم أصلح على فرع/PR.
5. لا `git reset --hard` على `main`؛ استخدم revert commit.

---

## 6. تعريف «منتهي» (Definition of Done)

- [ ] البند مغلق بدليل في `01_EVIDENCE_LEDGER.md`.
- [ ] الاختبارات/البناء/اللقطات مرفقة.
- [ ] `main == origin/main` بعد الدمج.
- [ ] CI أخضر على نفس SHA.
- [ ] لا أسرار/بيانات مستخدم في الـartifacts.
- [ ] تم تحديث `06` و`README` إن تغيّر النطاق.
- [ ] لا ادّعاء «RELEASED» قبل G-7.
