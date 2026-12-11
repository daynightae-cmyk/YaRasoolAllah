# 01 — سجل الأدلة (Evidence Ledger)

**القاعدة:** كل سطر هنا قابل لإعادة الإنتاج. لا يوجد في هذا الملف أي قيمة سرية.
**نافذة القياس:** 2026-12-10 · 19:36–20:10 (+04).

---

## A. Git والحوكمة

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-01 | `git rev-parse HEAD main origin/main` | الثلاثة = `9e9f42d42a5cd3bde3ea30f1413990c9b6311ad6` |
| E-02 | `git status --porcelain=v1 -b` | `## main...origin/main` — نظيف |
| E-03 | `git worktree list` | worktree واحد: `K:/Knoux Projects/YaRasoolAllah/Base 9e9f42d4 [main]` |
| E-04 | `git stash list` | فارغ |
| E-05 | `git branch -avv` | `main` + فرعان ريموتان: `fix/google-oauth-default-redirect` (5b84378c)، `fix/vercel-api-entry-extension` (74d35743) |
| E-06 | `git cherry main <branch>` | `-` للفرعين ⇒ **patch-equivalent**، لا عمل فريد |
| E-07 | `git merge-base main <branch>` | `8418b0db` و`6e2b3982`؛ `main` يتقدم بـPR #138/#139 |
| E-08 | `gh pr list --state open` | `[]` |
| E-09 | `gh run list --limit 8` | Quality Gates + Visual Golden Verify = **success** على `9e9f42d4` (run 48545664019 / 48545663979) |
| E-10 | `gh api repos/.../branches/main/protection` | **404 — Branch not protected** |

---

## B. بوابات الجودة المحلية

| ID | الأمر | النتيجة |
|---|---|---|
| E-11 | `npm run check` | exit 0 |
| E-12 | `npm run lint` | exit 0 · 0 أخطاء · 1 تحذير (`scripts/capture-library-parity.mjs:20 MANIFEST` غير مستخدم) |
| E-13 | `npm run test:p0` | **1117 tests · 1117 pass · 0 fail** |
| E-14 | `npm run build` | exit 0 · ~1m · server `dist/index.js` 3.6MB |
| E-15 | `npm audit --omit=dev --json` | `critical=0 high=0 moderate=0 low=0` · 375 prod deps |
| E-16 | `npm run test:mushaf` (عبر CI) | success على نفس SHA |
| E-17 | `npm run validate:sources` | PASS: 21 source · 13 rights · 12 provider resources · 59 works · 150 digital versions · 20 provider policies · **0 rights-cleared audiobooks** · 45 children adaptations · **4 review-pending hadith samples** · **0 cleared media assets** |
| E-18 | `npm run review:seerah` | **206 records** (101 event/58 people/32 places/15 sources) · **0/206 human signed** · technical verified 1527 · open 459 · N/A 116 · 47 records بعناصر تقنية مفتوحة |

---

## C. بناء الحزم (dist)

| ID | القياس | النتيجة |
|---|---|---|
| E-19 | أكبر chunks | `review-gates` **10,540.62KB** (gzip 805.61KB) · `index` **1,335.22KB** (381.16KB) · `quranCorpus` **668.14KB** (266.63KB) · `LivingSeerahWorld` 348.58KB (112.53KB) · `KidsPage` 164.13KB (47.54KB) · CSS 321.10KB |
| E-20 | تحذير Vite | chunks > 500KB بعد minification |
| E-21 | سبب `review-gates` | `KidsPage` → `MediaLibrarySection` → `DISCOVERED_MEDIA_CATALOG` من `media-discovery.generated.ts` (**13,143,281 bytes** مصدر TS) |
| E-22 | سبب `quranCorpus` | `seerah-database.ts` يستورد `UTHMANI_VERSES` من `quranCorpus.ts` (1,222,442 bytes)؛ و`atlas-seerah.ts` يستورد `SEERAH_DATABASE` ⇒ الأطلس/السيرة يجذبانه |
| E-23 | تحميل فعلي | المتصفح على `/kids` سجّل `review-gates` بـ**12,033KB decoded** |

---

## D. أصول العميل

| ID | القياس | النتيجة |
|---|---|---|
| E-24 | حجم `client/public` | **208.82MB** |
| E-25 | توزيع المجلدات | `visual-golden` **155.08MB** · `data` **48.68MB** · `assets` 2.66MB · `draco` 1.02MB · `kids` 0.72MB · `hadith` 0.67MB |
| E-26 | أكبر ملف | `client/public/data/library-catalog.v1.json` = **10.28MB** |
| E-27 | أكبر الصور | 20 صورة PNG في `rar-living-gallery` بين **3.21–3.50MB** لكل صورة |
| E-28 | GLB متعقّب في Base | `client/public/assets/3d/seerah/atlas-table.glb` · `oasis-palace.glb` |
| E-29 | staging | `K:\Knoux Projects\YaRasoolAllah\_world-experience-staging` = 61 ملفًا · **39.62MB** · 7 GLB (1.38–2.29MB) · 20 JPG · 5 PNG · 14 JSON — **خارج Base** |
| E-29b | جرد 7 GLB | **11,497,324B** · **71,020 triangles** · 7 مواد و7 textures · **0 animations · 0 skins** · SHA256 الكامل في `07_LIVING_WORLD_ASSET_CONTRACT.md` §1 |

---

## E. الإنتاج (HTTP)

| ID | المسار | النتيجة |
|---|---|---|
| E-30 | `/api/health` | 200 · `{"ok":true,"persistence":"postgres","auth":"jwt-hs256","demoEndpoints":"quarantined"}` |
| E-31 | `/api/content/surahs` | 200 · 24,508B · 114 سورة |
| E-32 | `/api/content/hadith/collections` | 200 · 3,475B |
| E-33 | `/api/content/hadith/bukhari/records?limit=1` | 200 · 1,993B |
| E-34 | `/api/content/hadith/muslim/records?limit=1` | 200 · 1,099B |
| E-35 | `/api/content/hadith/search?q=الله` | 200 · **4,224B** (نتائج) |
| E-36 | `/api/content/hadith/search?q=رسول` | 200 · 1,144B (نتائج) |
| E-37 | `/api/content/hadith/search?q=النبي` | 200 · 1,099B (نتائج) |
| E-38 | `/api/content/hadith/search?q=صلاة` | 200 · **2B = `[]`** |
| E-39 | `/api/content/hadith/search?q=محمد` | 200 · 2B = `[]` |
| E-40 | `/api/content/quran/translation?sura=1&translation=en` | **404** |
| E-41 | `/api/content/quran/translations?surah=1&language=en` | 200 · 818B |
| E-42 | `/api/content/quran/tafsir?surah=1` | 200 · 4,502B |
| E-43 | `/api/content/library/search?q=fiqh` | 200 · 1,384B |
| E-44 | `/api/content/knowledge` | 200 · 12,345B |
| E-45 | `/api/auth/methods` | 200 · passkey true · biometric true · **google false** · phone true · **smsProvider none** · password true |
| E-46 | `/api/auth/google/start` | **501 Not Implemented** |
| E-47 | `/api/auth/google/callback` | **302** (إلى خطأ عدم التهيئة) |
| E-48 | `/api/prayer-times/Cairo` · `/api/daily-verse` | **410 Gone** (عزل legacy مقصود) |
| E-49 | `/robots.txt` | 200 · 23B (`User-agent: * / Allow: /`) |
| E-50 | `/sitemap.xml` | **404** |
| E-51 | `/manifest.webmanifest` | 200 · 745B |

---

## F. الأداء والكاش

| ID | القياس | النتيجة |
|---|---|---|
| E-52 | `/data/library-catalog.v1.json` | 200 · **10,775,801B** · بلا `Content-Encoding` · `Cache-Control: public, must-revalidate, max-age=0` · 2,000–2,475ms |
| E-53 | طلب gzip صريح للكتالوج | لا `Content-Encoding`؛ نفس الحجم |
| E-54 | `/assets/index-CIgnwSGI.js` | 200 · `max-age=0, must-revalidate` (لا immutable للحزم المهشّرة) |
| E-55 | `/visual-golden/art/logo.webp` | 200 · 29,826B · `max-age=0` |
| E-56 | HTML `/` | HSTS `max-age=63072000` · لا CSP على HTML · خطوط Google Fonts خارجية (5 عائلات) |
| E-57 | مسبار دافئ | `/api/health` 1769→613→499ms · `/api/content/surahs` 5126→1048→813ms · `/api/content/knowledge` 710–830ms · الكتالوج 2000–2475ms |

---

## G. المتصفح الحقيقي (Chromium، desktop، cache-disabled)

| ID | المسار | LCP | CLS | DOM | نقل | فك تشفير | ملاحظة |
|---|---|---:|---:|---:|---:|---:|---|
| E-58 | `/` | **4,156ms** (IMG 530,720px²) | 0 | 871 | 511KB | 6,275KB | `index` 1,348KB + `quranCorpus` 1,169KB |
| E-59 | `/kids` | **4,264ms** (IMG 347,823px²) | 0 | 3,546 | 517KB | **17,057KB** | `review-gates` 12,033KB |
| E-60 | `/atlas` | **2,404ms** | 0 | 1,178 | 511KB | 5,079KB | `quranCorpus` 1,169KB + صور atlas |
| E-61 | `/seerah/world?scene=madinah-walk&view=entry` | **3,124ms** (SPAN) | 0 | 542 | 504KB | 2,629KB | canvas 1000×700 + 132×132 |
| E-62 | أخطاء console | **0** على المسارات الأربعة | — | — | — | — | لا أخطاء JS ظاهرة |

> قياس LCP يختلف بين تشغيل وآخر (شبكة/CDN). القيمة أعلاه من إعادة تحميل
> `ignoreCache` وليست benchmark معياريًا. الاتجاه واضح: 2.4–4.3s على desktop،
> وأسوأ على mobile.

---

## H. البيانات والمحتوى

| ID | القياس | النتيجة |
|---|---|---|
| E-63 | جداول DB | 19 جدولًا (`users`, `progress`, `quranSurahs`, `quranAyahs`, `hadithCollections`, `hadithRecords`, `knowledgeEntries`, `contentReviews`, …) |
| E-64 | migrations | 6 ملفات (`0002`–`0006` ظاهرة) |
| E-65 | عينات الحديث في DB | **4 سجلات** (بحسب `validate:sources`: `review-pending hadith samples`) |
| E-66 | فهرس الحديث في العميل | **34,153** حديثًا (`client/public/data/hadith/index.json` → `totals.hadiths`) · `sourceHadiths` 34,532 · `blankHadiths` 379 · 6 مجموعات |
| E-67 | كتالوج المكتبة | **9,129** عملًا · **9,106** رقمي (OpenITI) · **23** غير متحقق · **8,755** عربي · **351** فارسي · **4,898** غير مصنّف |
| E-68 | حقول الغلاف | لا `coverUrl`/`thumbnail` في الكتالوج؛ الغلاف يُولَّد زخرفيًا (`WorkCover` + `CoverOrnament`) |
| E-69 | توقيع السيرة | **0/206** |
| E-70 | kids | **45** تكييفًا مسجلًا (source governance) |
| E-71 | صفحات/مسارات | 50 `<Route>` · 29 صفحة visual-golden · 17 صفحة legacy |
| E-72 | API | 58 تسجيل route في 15 ملف server · 3 مداخل Vercel |

---

## I. الأمان والأسرار

| ID | القياس | النتيجة |
|---|---|---|
| E-73 | Gitleaks (سابق، محفوظ) | `D:\Temp\opencode\gitleaks\audit-20261210.json` · 202 finding تاريخي · 12 في الشجرة · **قيم محجوبة** |
| E-74 | `.env` في Git | غير متعقّب؛ `.gitignore` يغطيه؛ `.env.example` فقط متعقّب |
| E-75 | `K:\all keys.txt` (أسماء فقط) | يحتوي ذكر `SUPABASE` و`SERVICE_ROLE`؛ **لا** `GOOGLE_CLIENT_ID` ولا `VERCEL` ولا `JWT_SECRET` ولا `DATABASE_URL` |
| E-76 | هوية الدخول | `getIdentityStore()` يحفظ إلى `data/auth-identities.json` أو `AUTH_IDENTITY_FILE`؛ الكتابة best-effort |
| E-77 | knex/`app` registrations | `create-app.ts` يسجّل quranenc + auth؛ `create-public-content-app.ts` **لا** يسجّل quranenc ولا auth routes |
| E-78 | bootstrap | `api/public.ts` يشغّل `ensureDatabaseSchema()` + `seedDatabase()` عند كل cold start |

---

## J. البصريات

| ID | القياس | النتيجة |
|---|---|---|
| E-79 | مراجع معتمدة | 11 صورة في `artifacts/visual-references/approved` (1672×941 غالبًا) |
| E-80 | verdicts | 5 فقط: `hadith`, `kids`, `library`, `quran`, `sources` |
| E-81 | parity المقيس | 12 مسارًا: 68.3–81.9 على مقياس مركّب؛ سيرة 68.3–72.6؛ أطلس 77.2؛ أطفال composition PASS/material OPEN |
| E-82 | reference-only | 10 أهداف بلا سطح منفذ |
| E-83 | `artifacts/visual-parity/report.json` | `generatedAt=2026-12-06T22:05:54Z` · **entries=0** (بنية التقرير لا تطابق التوقع) |
| E-84 | الأطلس | `/atlas` → `AtlasPage` + `AtlasReferenceStage` + `LivingTerrainTheatre` (3D terrain) — لا first-person walk مستقل |
| E-85 | العالم الحي | `LivingSeerahWorld` + `FirstPersonController` + `WorldTravel` + 15 scene — موجود لكنه غير موصول بتجربة أطلس موحّدة |
| E-86 | من هو محمد | 12 فصلًا · 52,793B بيانات · صفحة قراءة بتقدم، لا تجربة سينمائية |

---

## K. إعادة إنتاج سريعة

```powershell
# حالة Git
git rev-parse HEAD main origin/main
git status --porcelain=v1 -b
git cherry main origin/fix/google-oauth-default-redirect
git cherry main origin/fix/vercel-api-entry-extension
gh api repos/daynightae-cmyk/YaRasoolAllah/branches/main/protection

# بوابات
npm run check
npm run lint
npm run test:p0
npm run build
npm run validate:sources
npm run review:seerah
npm audit --omit=dev --json

# إنتاج (بدون أسرار)
curl -sS -D - https://www.yarasoolallah.it.com/api/health
curl -sS -D - "https://www.yarasoolallah.it.com/api/content/hadith/search?q=%D8%A7%D9%84%D9%84%D9%87"
curl -sS -D - "https://www.yarasoolallah.it.com/api/content/quran/translation?sura=1&translation=en"
curl -sS -D - https://www.yarasoolallah.it.com/data/library-catalog.v1.json -o NUL
```

> عند إعادة القياس: سجّل الوقت وSHA والجهاز، ولا تحوّل فرق LCP الطبيعي إلى «تحسن»
> أو «تدهور» بلا عتبة معلنة.

---

## L. جلسة الإغلاق 2026-12-11 (P0-01b)

**الأساس:** `main = origin/main = bd8a7b713cce03e3d3da6e2f4c410aeb9386fed5` · شجرة نظيفة · 0 stashes.

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-90 | `git rev-parse HEAD origin/main` | متطابقان `bd8a7b7` · `git status --short` فارغ · 0 stashes |
| E-91 | `curl -H "Accept-Encoding: br,gzip" /data/library-catalog.v1.json` (إنتاج) | **200 · `Content-Encoding: br` · 899,160B · 1.00s** — وتصحيح لـE-52/E-53: الإنتاج يضغط الآن؛ يبقى `Cache-Control: public, max-age=0, must-revalidate` |
| E-92 | `curl -H "Accept-Encoding: identity"` لنفس الملف | 10,775,801B · 3.76s |
| E-93 | sourcemap الـentry قبل التغيير | `three` = **748,290B** من 1,323,377B (56% من الحزمة) |
| E-94 | `/kids` قبل التغيير (build + Chromium) | entry **380,187B gzip** · إجمالي JS **533,424B gzip** · 1,890,740B decoded |
| E-95 | `/kids` بعد التغيير | entry **181,775B gzip** · إجمالي JS **335,200B gzip** · 1,120,682B decoded · `three-runtime` غير محمّل |
| E-96 | `npm run check` / `lint` / `test:p0` / `build` / `validate:sources` | exit 0 · 0 أخطاء · **1120/1120** · exit 0 · PASS |
| E-97 | نقرة `[data-kids-anees]` بعد الترقية التدريجية | `yra:assistant-open` + لوحة المساعد ظاهرة · صفر أخطاء صفحة |

التفاصيل: `evidence/p0-01b-entry-chunk/README.md` + `kids-before.json` + `kids-after.json`.

---

## M. جلسة الإغلاق 2026-12-11 (P0-02 / P0-04 / P0-05 / P0-06 / P0-07)

**الأساس:** `df454e7bbd761d6771d00abfc73fb24ee9771a5e` (بعد P0-01b) · شجرة نظيفة.

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-100 | `curl` الإنتاج للكتالوج بـ`Accept-Encoding: br` | 200 · `Content-Encoding: br` · 899,160B · `Cache-Control: public, max-age=0, must-revalidate` |
| E-101 | `vercel.json` `headers` | `/data/(.*)` ⇒ `public, max-age=3600, stale-while-revalidate=86400` (الـrewrites لم تُمسّ) |
| E-102 | `server/public-route-contract.ts` (جديد) | المصنعان يستدعيان `registerPublicContentRoutes` · `create-app` يمرّر `contentRoutes: false` |
| E-103 | `server/public-route-contract.test.ts` (جديد، ضمن `test:p0`) | 8 مسارات عامة غير 404 على المصنعين · تطابق الحالة بين المصنعين · `/api/content/quran/translation` = 400 بالرسالة العربية |
| E-104 | probe محلي على `createPublicContentApp()` | `?sura=1&translation=english_rwwad` ⇒ **200** · `provider: QuranEnc.com` (البيئة المضيفة فيها `NODE_TLS_REJECT_UNAUTHORIZED=0`) |
| E-105 | `server/auth-routes.ts` `/api/auth/methods` | `phone.enabled = smsProvider !== "none"` · اختبار الإنتاج يؤكد `enabled: false` مع `smsProvider: "none"` |
| E-106 | `client/public/sitemap.xml` + `robots.txt` | 30 مسارًا عامًا · `Sitemap:` في robots · `scripts/sitemap-contract.test.ts` يتحقق أن كل مسار معلَن في `App.tsx` |
| E-107 | بوابات الجودة بعد التغيير | `check` exit 0 · `lint` 0 أخطاء · `test:p0` **1128/1128** · `build` exit 0 · `validate:sources` PASS |
| E-108 | `gh api .../branches/main/protection` | **BLOCKED_OWNER** — `gh` غير مُصادق في هذه البيئة |
| E-109 | `vercel inspect` | **BLOCKED_VERIFICATION** — لا `VERCEL_TOKEN` |

التفاصيل: `evidence/p0-02-library-catalog/` · `evidence/p0-04-auth-methods/` ·
`evidence/p0-05-06-route-contract/` · `evidence/p0-07-sitemap/`.

---

## N. CI — Visual Golden Verify

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-110 | `GET /repos/.../actions/runs` (مستودع عام، بلا مصادقة) | `Visual Golden Verify` = success حتى `a0cb18e4`، ثم **failure** على `017aea31` · `bd8a7b71` · `df454e7b` · `3395dfae` |
| E-111 | الخطوة الفاشلة | `Capture live visual golden screenshots` |
| E-112 | إعادة إنتاج محلية قبل الإصلاح | `Error: Timed out waiting for kids-transport-1440-rtl theatre remote` |
| E-113 | السبب | `017aea31` جعل `KidsTVRoom` يُركَّب عند فتح عالم القصص فقط، والحالة كانت تنتظر الريموت مباشرة بعد فتح `/kids` |
| E-114 | الإصلاح | `scripts/smoke-visual-golden.mjs`: `openTvRoom: true` ينقر `[data-kids-card="video"]` قبل فحص الريموت |
| E-115 | تحقق محلي | حالة واحدة `{"ok":true,"captured":1}` · المجموعة الكاملة `{"ok":true,"captured":44}` |

التفاصيل: `evidence/ci-visual-golden/README.md`.

---

## O. إثبات الإغلاق على `b7a20204`

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-116 | `GET /repos/.../actions/runs?head_sha=b7a20204…` | `Quality Gates` = **success** · `Visual Golden Verify` = **success** (أول أخضر منذ `a0cb18e4`) |
| E-117 | `curl /sitemap.xml` (إنتاج) | **200** · 3,798B |
| E-118 | `curl -H "Accept-Encoding: br, gzip" /data/library-catalog.v1.json` (إنتاج) | 200 · `Content-Encoding: br` · **`Cache-Control: public, max-age=3600, stale-while-revalidate=86400`** |
| E-119 | `curl /api/content/quran/translation?sura=1&translation=english_rwwad` (إنتاج) | **200** — عقد QuranEnc يعمل على دالة المحتوى العامة |
| E-120 | `git rev-parse HEAD origin/main` | متطابقان `b7a202048928c58914dc510a450426445d08f676` |
| E-121 | `git stash list` · `git branch -a` | 0 stashes · `main` + فرعان ريموتان قديمان |
| E-122 | SHA النشر على Vercel | **BLOCKED_VERIFICATION** — لا `VERCEL_TOKEN`؛ السلوك مُثبت بالـcurl، لا الـSHA |

## P. جلسة الإكمال 2026-12-11 (P0-03 / Sprint B / P0-08 / P0-09 / P0-10)

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-123 | `mcp supabase apply_migration 0007_auth_identities` على مشروع `vlecleuquyblgyjzspqj` | `success: true` — جدول + 4 فهارس + RLS + REVOKE |
| E-124 | `pg_class/relrowsecurity` + `pg_indexes` (قاعدة حقيقية) | `auth_identities` RLS=true · 5 فهارس (pkey + provider_account_idx unique + user/email/phone) |
| E-125 | `information_schema.role_table_grants` (anon/authenticated) | **[] صفر صلاحيات** — قفل 0006 مُحترم |
| E-126 | DO-block probe: INSERT + unique_violation + cascade + ROLLBACK | نجح بلا استثناء؛ `leftover_users=0` · `total_identities=0` |
| E-127 | `npm run test:p0` على `5b0638e1` | **1134/1134** (6 اختبارات عقد IdentityStore الجديدة) |
| E-128 | `npm run check` · `lint` · `build` | 0 · 0 · exit 0 |
| E-129 | Commit + push P0-03 | `5b0638e138b4c196457ed6a032b1898a2a140898` على `origin/main` |
| E-130 | Branch protection على `main` | **BLOCKED_OWNER** — `gh auth status`: «not logged into any GitHub hosts»؛ المطلوب: صلاحية مالك + `gh api -X PUT /repos/daynightae-cmyk/YaRasoolAllah/branches/main/protection` بـ required checks `Quality Gates` + `Visual Golden Verify` |
| E-131 | Vercel deployment SHA | **BLOCKED_VERIFICATION** — لا `VERCEL_TOKEN` ولا `vercel` CLI؛ سلوك الكاش/الأصول مُثبت بالـcurl فقط |
| E-132 | `curl -H "Accept-Encoding: br,gzip" /assets/review-gates-CBJ5B0Af.js` (إنتاج بعد النشر) | **200** · `Cache-Control: public, max-age=31536000, immutable` · `Content-Encoding: br` |
| E-133 | `curl /assets/3d/seerah/atlas-table.glb` + `/assets/3d/living-world/manifest.json` (إنتاج) | **200** · `Cache-Control: public, max-age=3600, must-revalidate` — GLB غير المهشّر لا يأخذ immutable |
| E-134 | `curl /assets/3d/living-world/nature/date-palm.glb` (إنتاج) | **200** · 308,896B = حجم الmanifest بالضبط |
| E-135 | `curl /api/auth/methods` (إنتاج) | `phone.enabled=false` (`smsProvider=none`) · `google.enabled=false` — صدق الطرق مستمر |
| E-136 | `curl /api/health` (إنتاج) | `persistence: postgres` → `getIdentityStore()` يعيد `PgIdentityStore` في الإنتاج (عقد الاختيار E-127) |
| E-137 | SHA-256 × 7 (staging sources) | مطابقة حرفيًا لعقد `07_LIVING_WORLD_ASSET_CONTRACT.md` §1 |
| E-138 | `gltf-transform optimize` × 7 (meshopt + webp 1024, simplify=false) | 11,497,324B → **985,544B**؛ triangles محفوظة 100% (8028/8264/5923/4977/9316/6637/27875) |
| E-139 | `scripts/world-assets.test.ts` | 9/9 — sha256 + glTF magic + 0 animations/skins + budgets + scenes ⊆ registry |
| E-140 | Commit + push P0-08 | `4cc181e2b91fe172e277bd828a9abae029f590f8` |
| E-141 | `scripts/seerah-page-composition.test.ts` (+passport test) | 20/20 — جواز المسافر يقرأ `seerah.world.visited.v1` + `seerah-read-chapters-v1` |
| E-142 | Commit + push P0-09 | `0841fb2cc780f97774570c3af26794532edee44a` |
| E-143 | `scripts/kids-games.test.ts` + `scripts/mishkat-noor.test.ts` | 7/7 + 6/6 — ثلاث ألعاب بحالة فوز حقيقية + مشكاة النور |
| E-144 | Commit + push P0-10 | `6b97f537` (ألعاب + معاينة الكتب) · `6e2a5842` (مشكاة النور) |
| E-145 | `npm run test:p0` على `6e2a5842` | **1166/1166** |
| E-146 | CI على `6e2a5842f6fff8ec70e8adff15afc63d0750dee7` | `Quality Gates` = **success** · `Visual Golden Verify` = **success** |
| E-147 | `npm run validate:sources` | PASS (21 sources, 45 children adaptations, 59 works) |
| E-148 | `git rev-parse HEAD origin/main` | متطابقان `6e2a5842f6fff8ec70e8adff15afc63d0750dee7` · 0 stashes |

## Q. Branch protection — جلسة 2026-12-11 (بعد مصادقة المالك)

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-149 | الأساس الجنائي (`git rev-parse/fetch/status/stash`) | `main == origin/main == 046294f9e92508722e3347cf38f36627f4f05dfb` · 0 stashes · غير متعقّب فقط: `SCORECARD-living-k-20261210-clean.md` و`knoux-vision/` (محفوظان، PRESERVED) |
| E-150 | `gh api .../commits/046294f9…/check-runs` (مُصادق) | أسماء فحوصات CI الفعلية: `quality` = success · `verify` = success — «Quality Gates» و«Visual Golden Verify» أسماء workflows، وسياقات الحماية يجب أن تكون أسماء الjobs: `quality` + `verify` |
| E-151 | `gh api -X PUT .../branches/main/protection` (مُصادق، gho_ token بنطاقات repo/workflow) | نجح — API أعاد العقد: `required_status_checks.contexts=["quality","verify"]` · `strict=false` · `enforce_admins=false` · `allow_force_pushes=false` · `allow_deletions=false` · بلا مراجعات PR · supersedes E-130 (كان BLOCKED_OWNER) |
| E-152 | `gh api .../branches/main/protection` (GET مستقل بعد التطبيق) | مُعاد قياسه حديثًا: `contexts=[quality, verify]` · `strict=false` · `enforce_admins=false` · `allow_force_pushes=false` · `allow_deletions=false` — الحماية نشطة فعليًا |

الأدلة: `evidence/branch-protection/E-149..E-152-{command,output}.txt`.

## R. Production recovery + data staging — جلسة 2026-12-11 (handoff)

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-153 | أساس جنائي + `curl /api/health` + مسارات الإنتاج | `HEAD == origin/main == 666ab7b175d1d5962d15dbfeffa1be11f43bce3d` · 0 stashes · `/api/health` = **200** `{"ok":true,"persistence":"postgres"}` · `/` `/kids` `/seerah` `/library` = 200. **ملاحظة جوهرية:** `server/routes.ts:49` — health لا يلمس قاعدة البيانات (config-only)، لذا كان الـ503 التاريخي من طبقة runtime/gateway لا من DB، ولم يعد قابلًا للإعادة |
| E-153b | إثبات DB حقيقي عبر routes تخزينية | `/api/content/surahs` = **114** · `surahs/1/ayahs` = نص عربي حي (`storage.getAyahsBySurah` → PgStorage → Postgres) · hadith collections = **6** · knowledge = **11** — مسار التطبيق↔Postgres يعمل فعليًا في الإنتاج |
| E-153c | OAuth Google | `/api/auth/methods`: `google.enabled=false` · `/api/auth/google/start` = **501** — صدق مُطبَّق، لا كسر؛ إتمامه يحتاج `GOOGLE_CLIENT_ID/SECRET` في بيئة Vercel (BLOCKED_VERIFICATION) |
| E-154 | تدقيق staging `_data-staging` | 346 ملف · 113,084,020B (يطابق 107.85MB التاريخي) · **341/341 مدخلات SHA256_MANIFEST مُتحقق منها، 0 mismatch، 0 missing** · الفارق 5 ملفات = تقارير التحقق الذاتية (بعد توليد المانيفست) |
| E-154b | إصلاح عقد استيراد القرآن | `18_IMPORT_PACKAGES/quran/quran_corpus_import.json` كان metadata-only (تراخيص بلا نصوص) — رُقّي إلى **v2**: `arabic_corpus` (HAFS_FULL sha256=`1102ef9e…b91f`، 6236 آية/114 سورة/0 فارغة) + editionان public-domain مُتحقق منهما SHA (Yusuf Ali `cf37ea59…` · Pickthall `aaff752d…` — كلٌّ 6236/114/0 فارغة) + 6 تراخيص QuranEnc موسومة `NOT_ACQUIRED`/`LIVE_QURANENC_PROXY`. النسخة الأصلية محفوظة `evidence/p0-data-import/quran_corpus_import.json.orig.bak` |
| E-155 | البوابات الثمانية | `check`=0 · `lint`=0 أخطاء · `test:p0` **1166/0 فشل** · `build`=0 · `validate:sources` PASS · `db:migrate:status`/`db:verify-rls` exit=2 **BLOCKED** (بلا `SUPABASE_DATABASE_URL` محليًا) · `verify:db-persistence` تقرير BLOCKED بنجاح فاشل-مغلق |
| E-155b | التسوية المهاجرات | مستودع = 7 ملفات SQL (0001–0007) يطابق صفوف `schema_migrations` السبعة المرصودة (E-previous handoff)؛ قائمة API بالتسع = تشمل مدخلات منصة Supabase (baseline) خارج سجل التطبيق. إعادة قياس حية للجدول تظل BLOCKED محليًا (E-155) |
| E-156 | CI + حماية main على `666ab7b1` | check-runs مُصادق: `quality`=success · `verify`=success · protection GET: `contexts=[quality,verify]` · `enforce_admins=false` — نشطة |

الأدلة: `evidence/p0-data-import/E-153..E-155-*.txt` + `quran_corpus_import.json.orig.bak`.

## S. تنفيذ التوجيه — حماية الأدلة وتعميق التحقق (2026-12-11)

| ID | الأمر / المسبار | النتيجة المسجلة |
|---|---|---|
| E-156b | `gh api …/commits/f924b259…/check-runs` (gh keyring، بلا استخراج توكن) | `quality`=completed success · `verify`=completed success على `f924b2597a2f77d1157fede32ce86dde20fa780b` (الليدجر E-153..E-156) |
| E-157 | تقارير persistence — **الاثنان محفوظان** | (1) التقرير المتعقّب PASS بقيامته: commit `98f66d18` — restart-persistence كامل (register 201 → إعادة تشغيل → 200 → حذف) على 2026-12-10 بإنتاج Supabase — مُستعاد كما هو دون أي تعديل؛ (2) نتيجة BLOCKED المحلية لهذه البيئة حفُظت كأثر تدقيق منفصل: `evidence/p0-data-import/persistence-report.local-blocked-20261211.json` — تعني غياب متطلبات التحقق محليًا ولا تلغي ولا تستبدل الدليل الإنتاجي التاريخي |
| E-157b | تحقق عميق لعقد الاستيراد المُصلَح — **31/31 PASS** (`E-157-quran-deep-validation.txt`) | تطابق مجموعات المعرفات `chapter:verse` عبر الثلاث corpora (عربي/Yusuf/Pickthall = 6236/6236/6236، صفر تكرار، صفر نص فارغ) · مطابقة عدد آيات كل سورة للبيانات الكنسية (0 mismatch) · التسلسل في الملفات الثلاثة **canonically ordered** (لا انزياح) · معرفات corpus المُدمج في المستورد (UTHMANI_VERSES) == staging (فرق 0/0) |
| E-157c | Importer dry-run + idempotency | `seedDatabase` على `MemStorage`: 114 surahs · 6236 ayahs · 6 collections · 11 knowledge · تشغيل ثانٍ = **0 صفوف جديدة** (idempotent كما صُمم في `server/seed.ts`) |
| E-157d | الحقوق والتوزيع | عربي Tanzil: `CLEARED_WITH_ATTRIBUTION` (عرض+كاش مع نسبة؛ **redistribution=false** وفق `16_RIGHTS_LEDGER`) · Editionان الإنتاج العام (Yusuf Ali 1934، Pickthall 1930 — المصدر وأساس الحق في `TRANSLATIONS_MANIFEST_20261210`) · **لا ت訳 NEEDS_REVIEW (مثل Khattab) داخل العقد** · الست QuranEnc تبقى `NOT_ACQUIRED`/proxy — لا ادعاء تخلص غير مثبت |
| E-157e | مسار IdentityStore الإنتاجي | `/api/login` ببيانات غير موجودة = **401** (استعلام `PgStorage.getUserByEmail` على Postgres فعلي، بدون كتابة) + `persistence: postgres` ⇒ مسار الإنتاج يعمل على PgIdentityStore وفق العقد المدموج (`5b0638e1`) |
| E-157f | الملفات غير المتعقّبة | `.qoder-input-files/` ظهرت في الجلسة — ليست من عملي، PRESERVED دون مساس (كما `SCORECARD…` و`knoux-vision/`) |

الأدلة: `evidence/p0-data-import/E-157-quran-deep-validation.txt` · `persistence-report.local-blocked-20261211.json`.
