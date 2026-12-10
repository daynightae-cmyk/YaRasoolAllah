# تقرير إعادة تقييم جاهزية الإنتاج (Production Readiness Reassessment) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**الإنتاج:** `https://www.yarasoolallah.it.com` (Vercel)
**التاريخ:** 2026-12-09 (توقيت الخليج +0400)
**منفذ التقرير:** الوكيل التقني الرئيسي (KNOUX MAX)

---

## 1. الحالة الحالية — ملخص تنفيذي

| المجال | الحالة | الدليل |
|---|---|---|
| واجهة عامة (SPA shell) | 🟢 يعمل في الإنتاج | `GET /` → 200، shell 2,526 بايت (إثبات تدقيق سابق، EVIDENCE_MANIFEST.md §2) |
| `/api/health` على الإنتاج | 🔴 **503 RUNTIME_CONFIG_MISSING** | probe مباشر على الإنتاج (EVIDENCE_MANIFEST.md §2) |
| `/api/health` على التطوير المحلي | 🟢 200 | بيئة التطوير تحتوي الإعدادات، الخادم يعمل (`03_LAST_STATE.md` §4) |
| OAuth / JWT / 개인進度 | 🔴 معطّل في الإنتاج ويفشل مغلقًا | غياب `JWT_SECRET` و `DATABASE_URL` على Vercel |
| قاعدة البيانات | 🔴 In-memory فقط (لا DATABASE_URL) | `server/env.ts`: `getPersistenceMode()` يرجع `"memory"` عند غياب `DATABASE_URL`؛ الإنتاج يرفض العمل بدونها |
| النشر على Vercel | deployment `8414777447` على SHA `321ff6f0fa59` (2026-12-09T15:53:20Z) | `04_GIT_AUDIT.md` §6، EVIDENCE_MANIFEST.md §3 |
| المحتوى العام للقرآن | 🟢 200، 114 سورة | `GET /api/content/surahs` → 200 |
| التلاوات | 🟢 200، 9 قراء | `GET /api/content/audio/reciters?sura=1` → 200 |
| الحديث على الخادم | 🔴 يُعيد `[]` | `GET /api/content/hadith/search?q=صلاة` → `[]` (4 سجلات عينة فقط) |
| IIIF Gallica على الإنتاج | 🔴 502 provider_blocked | upstream 403 |
| GitHub push | 🔴 403 (بريد غير مؤكد) | `git push origin main` مرفوض |

---

## 2. Vercel — ما يمكن استنتاجه من الأدلة المتاحة

| البند | القيمة / الحالة | المصدر |
|---|---|---|
| مشروع Vercel | مرتبط بمستودع `daynightae-cmyk/YaRasoolAllah` | `04_GIT_AUDIT.md` |
| نطاق الإنتاج | `https://www.yarasoolallah.it.com` | `README.md` للتدقيق |
| أحدث Deployment | `8414777447` — Production — SHA `321ff6f0fa59` — 2026-12-09T15:53:20Z | `04_GIT_AUDIT.md` §6 |
| Serverless function | `api/public.ts` (maxDuration 60s) | `vercel.json`، `REALITY_AUDIT.md` §9 |
| Rewrites | `/api/content/:path*` → `/api/public?__content_path=:path*` | `vercel.json`، EVIDENCE_MANIFEST.md §1 #37 |
| متغيرات البيئة على Vercel | `DATABASE_URL` — **غير مضبوط** (يؤدي إلى 503) | `03_LAST_STATE.md` §4، production probe |
| متغيرات البيئة على Vercel | `JWT_SECRET` — **غير مضبوط** (يؤدي إلى فشل المصادقة) | `server/env.ts` §15-28، production probe |
| متغيرات البيئة على Vercel | `JINA_API_KEY` — غير مضبوط على الإنتاج (موجود محليًا فقط) | `PRODUCTION_READINESS.md` §5.2 |
| GitHub Secrets لـ Vercel Actions | لا شيء | `04_GIT_AUDIT.md` §5 |
| GitHub Variables لـ Vercel Actions | لا شيء | `04_GIT_AUDIT.md` §5 |
| إمكانية الوصول إلى لوحة Vercيل من هذا الوكيل | **غير متاح** — لا صلاحية، لا توكن | مسجل كإجراء للمالك |

---

## 3. قاعدة البيانات — ما يمكن استنتاجه

| البند | القيمة / الحالة | المصدر |
|---|---|---|
| `DATABASE_URL` متاح؟ | ❌ غير مضبوط على Vercel → 503 | production probe `GET /api/health` |
| نمط الاتصال | `getPersistenceMode()`: postgres إذا وُجد `DATABASE_URL`، memory否则 | `server/env.ts` §42-57 |
| وسيط قاعدة البيانات | Neon PostgreSQL (serverless) عبر Drizzle ORM | `REALITY_AUDIT.md` §2 |
| تخزين التصفية | `MemStorage` (في الذاكرة) — يُفقد عند إعادة التشغيل | `server/storage.ts` 클래스 `MemStorage` |
| تخزين دائم | `PgSQL` (Neon) — غير مفعل في الإنتاج | `server/storage.ts`класс `PgStorage` |
| Scema bootstrap | 5igrations idempotent في `schema-bootstrap.ts` | `REALITY_AUDIT.md` §8 |
| Seed | idempotent upserts في `seed.ts` — يعمل على كل إقلاع | `server/seed.ts` |
| جداول المحتوى | `users`, `progress`, `bookmarks`, `prayer_times`, `quran_surahs`, `quran_ayahs`, `hadith_collections`, `hadith_records`, `knowledge_entries`, `content_reviews`, `source_registry`, `rights_ledger`, `provider_resource_registry` | `shared/schema.ts` |
|igrations على إنتاج في Sprint 0 | **ممنوع** — عدم تشغيل أي migration على الإنتاج | عقد Sprint 0 §19 |
| قاعدة بيانات اختبار منفصلة | غير منشأَة | غير ممكنة ضمن هذه الدورة (لا Zugang) |

---

## 4. `/api/health` — سلوك فعلي

### 4.1 على التطوير المحلي (يتوفر DATABASE_URL/JWT_SECRET في `.env` غير المتعقب)

```json
GET http://127.0.0.1:3000/api/health → 200
{
  "ok": true,
  "service": "ya-rasool-allah",
  "persistence": "postgres"  // أو "memory" حسب الإعداد المحلي
}
```

### 4.2 على الإنتاج (لا ENV)

```json
GET https://www.yarasoolallah.it.com/api/health → 503
{
  "ok": false,
  "error": "RUNTIME_CONFIG_MISSING"
}
```

**السبب:** `server/env.ts` `assertRuntimeConfig()` يُجري `getJwtSecret()` و `getPersistenceMode()`. في الإنتاج، غياب `JWT_SECRET` (≥32 حرف) و `DATABASE_URL` يرفع خطأً يُترجم إلى 503 من قبل معالج Vercel/serverless.

---

## 5. ما يعمل وما لا يعمل (في الإنتاج)

### ما يعمل (عام، لا يحتاج سرًا)
- واجهة SPA (shell) على جميع المسارات العامة
- `GET /api/content/surahs` — 114 سورة
- `GET /api/content/surahs/:n/ayahs` — آيات سورة
- `GET /api/content/hadith/collections` — 6 مجموعات (بيانات تعريفية فقط)
- `GET /api/content/hadith/:id/records` — 4 عينات تطويرية فقط
- `GET /api/content/hadith/status` — `fullCorpusAvailable: false` (صريح)
- `GET /api/content/knowledge` — ~30 إدخال
- `GET /api/content/library/search` — metadata فقط
- `GET /api/content/quran/tafsir` — Al-Muyassar عبر QuranEnc live
- `GET /api/content/quran/translations` — 3 طبعات عبر AlQuran Cloud live
- `GET /api/content/audio/reciters?sura=1` — 9 قارئ عبر MP3Quran
- `GET /api/content/iiif/manifest?url=…iiif.archive.org…` — 200 على التطوير المحلي (المصدر الجديد)
- `GET /api/content/iiif/manifest?url=…gallica…` — 502 provider_blocked

### ما لا يعمل (يحتاج DATABASE_URL / JWT_SECRET على Vercel)
- `/api/health` → 503
- `/api/register` — يفشل مغلقًا بدون JWT_SECRET صالح
- `/api/login` — يفشل مغلقًا بدون JWT_SECRET صالح
- `/api/user/profile` — 403 بدون جلسة
- `/api/progress` — قراءة/كتابة تقدّم المستخدم
- `/api/bookmarks` — الإشارات المرجعية
- `/api/prayer-settings` — إعدادات الصلاة
- `POST /api/content/reviews` — الآن محمي (بعد إصلاح Sprint 0)، لكن يحتاج جلسة صالحة

---

## 6. ما يحتاج إعدادًا من المالك (Owner Actions)

| الإجراء | التفاصيل | أولوية |
|---|---|---|
| تأكيد بريد حساب GitHub (`daynightae-cmyk) | لفك حظر `git push origin main` (403) | حاسمة |
| منح صلاحية Vercel لهذا الوكيل (أو تنفيذ الضبط من المالك) | لضبط متغيرات البيئة | حاسمة |
| ضبط `DATABASE_URL` على Vercel (Neon production branch) | لفعل `persistence: "postgres"` | حاسمة |
| ضبط `JWT_SECRET` على Vercel (≥32 حرف، غير محظور) | لتفعيل المصادقة | حاسمة |
| ضبط `JINA_API_KEY` على Vercel إنتاجًا | لتكامل Jina (إذا دعت الحاجة) | متوسطة |
| تشغيل `schema-bootstrap` migrations مرة واحدة على production DB | بعد ضبط DATABASE_URL | حاسمة (لا يُنفذ في Sprint 0) |
| التحقق من `seed.ts` idempotent على producción | بعد النشر | متوسطة |
| إعادة probe `/api/health` → توقع 200 `persistence: "postgres"` | بعد كل ما سبق | حاسمة |

---

## 7. ما يمكن التحقق منه محليًا (تم التحقق في Sprint 0)

| الفحص | النتيجة |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | 성공 |
| `npm run test:p0` | 1098/1098 ناجح |
| `npx tsx --test scripts/iiif-reader.test.ts` | 8/8 ناجح |
| `npm audit --omit=dev` | فقط 2 High مرتبطة بـ zod Major (استثناء موثق) |
| `GET http://127.0.0.1:3000/api/health` (التطوير) | 200 (بيئة محلية بها إعدادات) |

---

## 8. خلاصة إعادة التقييم

الإنتاج **ليس جاهزًا للإطلاق الكامل** بسبب غياب أسرار التشغيل على Vercel (`DATABASE_URL`، `JWT_SECRET`، وربما `JINA_API_KEY`). كل طبقة شخصية (حساب، تقدّم، إشارات، إعدادات صلاة، كتابة مراجعات) تفشل مغلقًا في الإنتاج، وهذا سلوك مقصود (fail-closed) وليس كسرًا في الكود. الواجهة العامة والمحتوى العام يقضمان العمل بشكل طبيعي.

لا يمكن لهذا المایل إكمال Phase 6 (ضبط Vercel/DB) لأن لا وصول له إلى لوحة Vercel ولا إلى أسرار الإنتاج. جميع الأعمال التي يمكن إنجازها محليًا (إصلاح الكود، الاختبارات، البناء، الاعتمادات، فحص الأسرار اليدوي) قد أنجزت.

**الإجراء المطلوب من المالك:** ضبط متغيرات البيئة على Vercel وتمكين النشر بعد تأكيد بريد GitHub — مفصل في `SPRINT_0_REPORT.md` sección Owner Actions.

---