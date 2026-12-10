# تدقيق الـAPI (API Audit)

**المصادر:** `server/*.ts` (تعريفات المسارات) · `api/public.ts` + `server/create-public-content-app.ts` (سطح الإنتاج) · probes مباشرة على `https://www.yarasoolallah.it.com`.

---

## 1) البنية

```
Vercel rewrite: /api/content/:path*  →  /api/public?__content_path=:path*
                                        └─ createPublicContentApp()
Express محلي:  createApiApp()  →  كل الراوترات + auth + personal + legacy
```

| الملف | ما يُحمِّله | يُستخدم في |
|---|---|---|
| `create-public-content-app.ts` | OpenLibrary, IIIF, MP3Quran, QuranTranslations, QuranTafsir, HadithStatus, OpenITI Reader, Assistant, ContentRoutes | **الإنتاج (Vercel)** |
| `create-app.ts` | كل ما سبق + **QuranEnc** + Auth + Routes (personal + legacy) | محلي/self-hosted |

**العدد الكلي لتعريفات المسارات:** **55** (بما فيها `env` غير الـAPI). المجموعات:

| المجموعة | أمثلة | العدد التقريبي |
|---|---|---|
| Auth | `/api/auth/google/start`, `/passkey/*`, `/phone/*`, `/session` | 12 |
| Personal | `/api/progress`, `/api/bookmarks`, `/api/prayer-settings`, `/api/user/profile`, `/api/login`, `/api/register` | 11 |
| Content | `/api/content/surahs`, `hadith/*`, `knowledge/*`, `library/*`, `quran/*`, `reviews`, `assistant`, `iiif` | 19 |
| Legacy | `/api/quran/surahs`, `/api/seerah/topics`, `/api/ai/ask` … | 10 |
| Health | `/api/health` | 1 |

---

## 2) نتائج probes الإنتاج (2026-12-09)

| Endpoint | الحالة | الحجم/المحتوى | الحكم |
|---|---|---|---|
| `GET /api/health` | **503** | `RUNTIME_CONFIG_MISSING` | ⛔ بيئة ناقصة |
| `GET /api/content/surahs` | 200 | 114 سورة | ✅ |
| `GET /api/content/surahs/1/ayahs` | 200 | 1,540 بايت | ✅ |
| `GET /api/content/hadith/collections` | 200 | 6 مجموعات | ✅ |
| `GET /api/content/hadith/bukhari/records` | 200 | **سجلان فقط** | 🟠 DB ناقصة |
| `GET /api/content/hadith/search?q=صلاة` | 200 | **`[]`** | ⛔ |
| `GET /api/content/hadith/status` | 200 | `localSampleCount:4`, `fullCorpusAvailable:false` | ✅ صدق |
| `GET /api/content/knowledge` | 200 | ~12KB | ✅ |
| `GET /api/content/knowledge/1` | 200 | 1,275 بايت | ✅ |
| `GET /api/content/library/search` | 200 | metadata-only | ✅ |
| `GET /api/content/library/read/work-ibn-hisham-sira` | 200 | 8,987 بايت نص حقيقي | ✅ |
| `GET /api/content/quran/tafsir?surah=1&ayah=1` | 200 | 4,502 بايت | ✅ |
| `GET /api/content/quran/translations?surah=1&language=en` | 200 | 818 بايت | ✅ |
| `GET /api/content/quran/translation?sura=1&translation=english_rwwad` | **404** | `API_ROUTE_NOT_FOUND` | ⛔ **غير محمّل في الإنتاج** |
| `GET /api/content/audio/reciters?sura=1` | 200 | 9,271 بايت، 9 قرّاء | ✅ |
| `GET /api/content/iiif/manifest?url=…gallica…` | **502** | `provider_blocked` | ⛔ مزوّد |
| `GET /api/quran/surahs` (legacy) | **404** | ليس 410 | 🟠 تعارض عقد |
| `GET /data/hadith/index.json` | 200 | 47,131 بايت | ✅ |

---

## 3) فجوة تطابق المحلي/الإنتاج (Runtime Parity)

هذه أهم نتيجة في هذا الملف:

| المسار | محلي (Express) | إنتاج (Vercel) | التفسير |
|---|---|---|---|
| `/api/content/quran/translation` | ✅ يعمل | ❌ 404 | `registerQuranEncTranslationRoutes` غير مستدعى في `create-public-content-app.ts` |
| `/api/quran/surahs` (legacy) | 410 Gone | 404 Not Found | `registerRoutes` (legacy) غير محمّل في الإنتاج |
| `/api/auth/*` | يعمل | غير موجود | سطح الإنتاج عام فقط (بالتصميم) |
| `/api/progress`, `/bookmarks` | يعمل محليًا | غير موجود | بالتصميم مع env |

**الحكم:** ادّعاء «نفس الـURLs في الإنتاج والمحلي» في تعليق `create-public-content-app.ts` **غير دقيق**؛ هناك مسار محتوى واحد على الأقل غائب، وسلوك legacy مختلف. يجب إصلاح أحدهما: إضافة الراوتر أو تصحيح التعليق/العقد.

---

## 4) الحماية والسلوك

| البند | الحالة | الدليل |
|---|---|---|
| Security headers على API | ✅ `nosniff`, `SAMEORIGIN`, CSP `default-src 'none'` | `create-public-content-app.ts` |
| Cache-Control | `no-store` لكل API | نفس الملف |
| CORS للـ native shell | allowlist صريح، GET/OPTIONS، بلا credentials | `native-shell-cors.ts` + test |
| Rate limiting | **غير مؤكد** | لا middleware واضح في الملفات المقروءة |
| Body limit | 32KB | express.json |
| IIIF SSRF | ✅ allowlist مضيفين، HTTPS، منفذ 443، حد 8MB، 3 تحويلات | `server/iiif.ts` |
| Auth fail-closed | ✅ `assertRuntimeConfig()` يمنع الإقلاع بلا أسرار | `server/env.ts` |
| Assistant authority | ✅ اختبار حدود | `assistant-authority-boundary` |

**ملاحظة أمنية:** غياب rate limiting مؤكد على `/api/content/assistant` (POST) و`/api/auth/phone/send` يعني احتمال إساءة استخدام/تكلفة. لم أتحقق من وجود حماية على مستوى Vercel. يُصنَّف **UNKNOWN → يحتاج فحصًا**.

---

## 5) عقود API المختبرة آليًا

| الاختبار | ماذا يحمي |
|---|---|
| `server/auth.test.ts` | JWT/جلسات |
| `server/security-http.test.ts` | headers/CORS/طرق غير مسموحة |
| `server/vercel-main-api.test.ts` | سلوك Vercel الرئيسي |
| `vercel-content-api.test.ts` | rewrites و`__content_path` |
| `vercel-spa-fallback.test.ts` | عدم إرجاع HTML لمسارات API |
| `public-content-cors.test.ts` | allowlist |
| `iiif.test.ts`, `iiif-mount.test.ts` | SSRF/الحدود |
| `quran-tafsir-mount.test.ts`, `hadith-status-mount.test.ts` | mount |
| `mp3quran-stream.test.ts` | host allowlist للبث |
| `quran-translations.test.ts`, `quranenc-translations.test.ts` | المزوّدون |

**كلها ضمن `test:p0` الذي نجح في CI على HEAD.** لكن انتبه: اختبار `quranenc-translations` يختبر الراوتر نفسه، **ولا يختبر أنه محمّل في `create-public-content-app`** — ولهذا مرّ 404 الإنتاج من غير اكتشاف. **فجوة اختبار حقيقية.**

---

## 6) التوصيات

1. إضافة `registerQuranEncTranslationRoutes(app)` إلى `create-public-content-app.ts` أو حذف المسار من العقد رسميًا.
2. إضافة اختبار «mount parity» يقارن قائمة الراوترات في `create-app` و`create-public-content-app` ويفشل عند الفرق.
3. توحيد سلوك legacy: إما 410 في الإنتاج أو 404 في المحلي، وتحديث الاختبار.
4. إضافة rate limiting لمسارات `assistant` و`phone/send` (أو توثيق أن Vercel WAF يغطيها).
5. تحديث تعليق «same URLs in production» ليعكس الواقع.

---

## 7) ⚠️ تحديث متزامن: مصدر IIIF جديد (commit محلي `9826d46`)

| الفحص | النتيجة |
|---|---|
| `GET https://iiif.archive.org/iiif/3/MS.ARA.94/manifest.json` (مباشر) | **200** · 496,677 بايت · 11.6s |
| `GET http://127.0.0.1:3000/api/content/iiif/manifest?url=…iiif.archive.org…` | **200** · 188,190 بايت · `cached: true` · `provider: "Internet Archive"` · rights = Public Domain Mark 1.0 |
| الإنتاج | **لم يتغيّر** (الـcommit غير منشور): Gallica ما زال 502 |
| allowlist | أُضيف `iiif.archive.org` فقط |
| rights HTTP→HTTPS | الترقية محصورة في `rights=true` ثم فحص مضيف الحقوق المعروف — لا إضعاف SSRF |
| أبعاد الصور | صارت مقيّدة بالحجم الأصلي (منع طلبات >100% المرفوضة بـ400) |
| اختبار p0 | **1 فاشل**: `scripts/iiif-reader.test.ts:28` (G-28) |

**الدلالة:** مشكلة «لا مصدر مخطوطات يعمل» لها الآن حلّ تقني مُثبت محليًا؛ ما ينقصه النشر فقط.
1. إضافة `registerQuranEncTranslationRoutes(app)` إلى `create-public-content-app.ts` أو حذف المسار من العقد رسميًا.
2. إضافة اختبار «mount parity» يقارن قائمة الراوترات في `create-app` و`create-public-content-app` ويفشل عند الفرق.
3. توحيد سلوك legacy: إما 410 في الإنتاج أو 404 في المحلي، وتحديث الاختبار.
4. إضافة rate limiting لمسارات `assistant` و`phone/send` (أو توثيق أن Vercel WAF يغطيها).
5. تحديث تعليق «same URLs in production» ليعكس الواقع.
