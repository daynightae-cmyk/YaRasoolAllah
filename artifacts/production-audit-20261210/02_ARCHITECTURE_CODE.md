# 02 — العمارة والكود (Architecture & Code)

**النطاق:** كيف تُبنى المنصة، أين تلتقي الأجزاء، ولماذا حدثت الأعطال المقيسة.
**القاعدة:** لا إعادة تصميم كاملة؛ إصلاحات جراحية تحافظ على السلوك الحالي.

---

## 1. الخريطة الفعلية

```text
العميل (Vite + React 18 + TS + Wouter + TanStack Query + Three.js)
  client/src/App.tsx                 50 route
  client/src/visual-golden/pages     29 صفحة نشطة
  client/src/pages                   17 صفحة legacy
  client/src/visual-golden/components/seerah/world
                                      15 مشهدًا + FirstPersonController + WorldTravel + HUD
  client/public                      208.82MB أصول ثابتة

الخادم (Express 4)
  server/index.ts                    self-hosted / dev
  server/create-app.ts               التطبيق الكامل: auth + admin + كل العقود
  server/create-public-content-app.ts تطبيق المحتوى العام (Vercel function)
  server/content-routes.ts           58 route registration في 15 ملفًا
  server/storage.ts                  Drizzle + MemStorage
  server/schema-bootstrap.ts         19 جدولًا + bootstrap
  shared/schema.ts                   مصدر الحقيقة للجداول

الإنتاج (Vercel)
  vercel.json
    /api/content/:path*  → /api/public?__content_path=:path*
    /api/:path*          → /api/gateway?__api_path=:path*
    SPA fallbacks        → /index.html
  api/public.ts          → createPublicContentApp + schema/seed عند cold start
  api/gateway.ts         → vercel-main-api-entry → createApiApp (كامل)
  api/[...path].ts       → re-export للتوافق أحادي المقطع
```

---

## 2. الانحراف المعماري الحاسم: مصنعان، عقدان

هذه ليست تفصيلة؛ هي **سبب مباشر لعطل إنتاجي**:

| الملف | يسجّل quranenc؟ | يسجّل auth؟ | يُستخدم في |
|---|---|---|---|
| `server/create-app.ts` | **نعم** (`registerQuranEncTranslationRoutes`) | **نعم** (`registerAuthRoutes`) | `/api/*` عبر gateway |
| `server/create-public-content-app.ts` | **لا** | **لا** (فقط `authenticateToken` للمراجعات) | `/api/content/*` عبر public |

**النتيجة المقيسة:** `/api/content/quran/translation` = **404** في الإنتاج بينما
`/api/content/quran/translations` = 200 و`/api/content/quran/tafsir` = 200.
المسار موجود في الكود والاختبار `quranenc-translations.test.ts`، لكنه غير مسجّل في
المصنع الذي يخدم `/api/content/*`.

### الإصلاح الصحيح (وليس patch سطحي)

استخراج عقد واحد:

```ts
// server/public-route-contract.ts
export function registerPublicContentRoutes(app: Express, deps: PublicDeps) {
  registerOpenLibraryRoutes(app);
  registerIiifRoutes(app);
  registerMp3QuranCatalogRoutes(app);
  registerQuranTranslationRoutes(app);
  registerQuranEncTranslationRoutes(app); // أضف هنا
  registerQuranTafsirRoutes(app);
  registerHadithStatusRoutes(app);
  registerOpenItiReaderRoutes(app);
  registerAssistantRoutes(app);
  registerContentRoutes(app, { requireAuth: deps.requireAuth });
}
```

ويستدعيها **المصنعان**، مع اختبار契约 يقارن قائمة المسارات في الاثنين عدديًا
(مثلًا `assert.deepEqual(paths(createApiApp()), paths(createPublicContentApp()))`
مع استثناءات auth المعلنة صراحة). لا مزيد من «أضفت route في ملف واحد».

---

## 3. سبب F-01: 12MB على `/kids`

### السلسلة

```text
KidsPage.tsx
  └─ import { MediaLibrarySection } from ".../components/media/MediaLibrarySection"
       └─ import { DISCOVERED_MEDIA_CATALOG } from ".../data/media-discovery.generated"
            └─ 13,143,281 bytes من TypeScript literal
                 └─ Vite يحزمها في chunk اسمه review-gates
                      └─ يُحمَّل eagerly مع /kids (10,540KB minified / 805KB gzip)
```

`MediaLibrarySection` مكوّن عرض وسائط كبير، لكنه يُستورد أعلى `KidsPage` بلا lazy.
الـchunk يظهر في موارد `/kids` فعليًا (12,033KB decoded)، وليس فقط في `/media-review`.

### الإصلاح

1. **افصل البيانات عن منطق البوابات**: `review-gates.ts` لا يحتاج الكتالوج؛ هو فقط
   يقارن حالات. أبقِه صغيرًا.
2. انقل `DISCOVERED_MEDIA_CATALOG` إلى **JSON مقسّم** (`/data/media/index.json` +
   shards حسب provider/سنة) أو إلى API `/api/content/media/...` مع pagination.
3. اجعل `MediaLibrarySection` و`KidsReviewQueue` و`NoorMediaTheatre` **lazy**:
   `const MediaLibrarySection = lazy(() => import(...))` مع `Suspense` وskeleton.
4. أضف قاعدة ESLint/CI: ممنوع static import لأي ملف `*.generated.ts` حجمه > 200KB
   من مكوّن route. أو استخدم `rollup-plugin-visualizer` + فحص حجم chunk.
5. أضف اختبار `scripts/bundle-budget.test.ts` يفشل إذا تجاوز أي chunk 2MB (أو
   gzip > 500KB) أو إذا ظهر اسم `media-discovery` في graph الخاص بـ`/kids`.

**معيار القبول:** `/kids` لا يُحمّل أكثر من 350KB gzip JS للـroute، ولا يظهر
`review-gates` في `performance.getEntriesByType('resource')`، ويبقى `/media-review`
يعمل مع بياناته الكاملة (lazy).

---

## 4. سبب F-02: كتالوج 10.7MB بلا ضغط ولا كاش

- الملف `client/public/data/library-catalog.v1.json` = **10,775,801B**.
- الإنتاج يخدمه `application/json` بلا `Content-Encoding`، و`Cache-Control: max-age=0`.
- الاستجابة 2.0–2.5s، وتُعاد كل زيارة (must-revalidate).
- نفس المشكلة للحزم المهشّرة: `max-age=0` بدل `immutable`.

### الإصلاح

1. **تقسيم الكتالوج**:
   - `index.json` ≤ 300KB: id/title/author/category + رقم shard.
   - `shards/{a..z|category}.json` ≤ 500KB لكل shard.
   - تفاصيل العمل عند الطلب (`/data/works/{id}.json`) أو من API.
2. **ضغط مسبق**: `.br`/`.gz` مع `Content-Encoding`، أو خدمة عبر دالة/Edge تضغط.
3. **كاش**: `vercel.json` headers:
   ```json
   { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
   { "source": "/data/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=3600, stale-while-revalidate=86400" }] }
   ```
   مع أسماء ملفات فيها hash أو version.
4. **ميزانية**: ألا يتجاوز أي JSON أولي 500KB مضغوط.

**معيار القبول:** زيارة `/library` لا تنزّل أكثر من 1MB إجماليًا (بعد الضغط)،
و`Content-Encoding` موجود، و`Cache-Control` ليس `max-age=0` للأصول المهشّرة.

---

## 5. سبب F-03: هويات الدخول على filesystem

`server/auth-identities.ts`:

```ts
const file = process.env.AUTH_IDENTITY_FILE?.trim()
  || path.resolve(process.cwd(), "data", "auth-identities.json");
```

- على Vercel، `process.cwd()` داخل الحزمة عادةً للقراءة فقط، والكتابة تفشل بصمت
  (`catch {}`)، والذاكرة محلية لكل instance.
- النتيجة: روابط Google/phone/passkey قد تُفقد عند cold start أو توزيع الطلبات.
- هذا **لا يظهر اليوم** لأن Google معطّل وSMS none، لكنه سيظهر فور التفعيل.

### الإصلاح

1. جدول `auth_identities` في Postgres:
   ```sql
   create table auth_identities (
     id uuid primary key default gen_random_uuid(),
     provider text not null check (provider in ('google','phone','passkey')),
     provider_account_id text not null,
     user_id integer not null references users(id) on delete cascade,
     email text,
     phone text,
     display_name text,
     credential jsonb,
     created_at timestamptz not null default now(),
     last_used_at timestamptz,
     unique (provider, provider_account_id)
   );
   ```
2. `IdentityStore` يصبح interface مع تنفيذ `PgIdentityStore` (إنتاج) و`FileIdentityStore`
   (اختبارات/تطوير فقط).
3. migration غير مدمرة + backfill من الملف إن وُجد (مرة واحدة، مع تقرير).
4. اختبار: إنشاء هوية → إعادة تشغيل العملية/instance → القراءة ناجحة.
5. لا تفعيل Google قبل نجاح هذا الاختبار على preview/production.

---

## 6. سبب F-07: غياب quranenc من المصنع العام

مذكور في §2. أضف أيضًا:

- اختبار `server/public-content-parity.test.ts` يطلب كل مسار موثق في `content-routes`
  من `createPublicContentApp` عبر `supertest`/fetch داخلي ويتحقق ألا يكون 404.
- قائمة المسارات المتوقعة تُشتق من ثابت واحد، لا من نسخ يدوية.

---

## 7. البيانات: Drizzle + bootstrap عند cold start

`api/public.ts` ينفّذ عند أول طلب لكل cold start:

```ts
ensureDatabaseSchema().then(() => seedDatabase(storage))
```

### المخاطر

| الخطر | الأثر |
|---|---|
| تكرار seed مع كل instance | كتابة/سباق/بطء أول طلب (سورة: 5.1s في أول مسبار) |
| فشل seed يُرجع 500 لكل `/api/content/*` | تعطّل المحتوى العام كله |
| `ensureDatabaseSchema` قد ينفّذ DDL في الإنتاج | يحتاج صلاحيات أعلى، وسطح هجوم أوسع |
| `storage` singleton لكل instance | لا يضمن اتساقًا عبر الطلبات المتوازية |

### الإصلاح

1. **فصل الهجرة عن التشغيل**: `npm run db:migrate` في pipeline/يدويًا، لا DDL عند الطلب.
2. Seed idempotent مرة واحدة عبر `content_migrations`/advisory lock.
3. `/api/health?deep=1` يفحص `select 1` + وجود الجداول + عدد السجلات، ولا يعيد أسرارًا.
4. Cache للقراءات الثقيلة (سور/كتالوج/مجموعات) في Edge/KV أو `Cache-Control` مناسب.

---

## 8. جودة الكود: ما هو جيد وما هو دين

### جيد (مُثبت)

- TypeScript strict + `tsc` نظيف.
- 1117 اختبار P0، تشمل auth، IIIF، seerah world، kids policy، atlas contract،
  public shell، source governance، SQL safety.
- فصل واضح بين `shared/schema.ts` و`server/storage.ts` و`content-routes.ts`.
- أخطاء API لا تسرّب SQL خامًا (`api/public.ts` يفلتر `Failed query`).
- `create-app.ts` يضبط body limit 32KB، ويُلغي `x-powered-by`، ويضع CSP للـAPI.

### دين تقني

| الدين | الدليل | الأولوية |
|---|---|---|
| مصنعان للتطبيق | `create-app` vs `create-public-content-app` | P0 |
| static import لبيانات 13MB | `KidsPage` → `MediaLibrarySection` | P0 |
| `quranCorpus` 1.2MB يجره الأطلس/السيرة | `seerah-database.ts` | P1 |
| 17 صفحة legacy + صفحتان باسم `WhoIsMuhammadPage` | `client/src/pages` vs `visual-golden/pages` | P2 |
| `artifacts/visual-parity/report.json` entries=0 | بنية تقرير لا تطابق التوقع | P2 |
| 410 legacy endpoints في 10 مسارات | `server/legacy-endpoints.ts` | مقصود — لا تلمسه بلا توثيق |
| `review-gates` اسم chunk مضلّل | يحتوي كتالوج وسائط لا بوابات فقط | P2 (تسمية/تقسيم) |
| لا structured logging/metrics | `requestLogging` فقط | P1 |

---

## 9. توصيات معمارية ملزمة

1. **عقد واحد للمسارات العامة** يستخدمه المصنعان (§2).
2. **حدود أداء في CI**: حجم chunk، عدد الموارد، زمن build، لا static import لبيانات ضخمة.
3. **طبقة قراءة محتوى موحّدة**: `ContentRepository` يعيد `{items,total,source,indexed}`،
   سواء من DB أو من فهرس ثابت، حتى لا يختلف سلوك البحث بين البيئات.
4. **فصل DDL/seed عن request path**.
5. **IdentityStore وراء interface** مع Postgres في الإنتاج.
6. **قاعدة «لا مكوّن route يستورد كتالوجًا كاملًا»** — استخدم lazy + pagination.
7. **لا صفحات مكررة**: أي legacy page غير موصولة تُوسم `@deprecated` أو تُنقل إلى
   `legacy/` مع اختبار يمنع استيرادها من `App.tsx`.

---

## 10. خريطة إصلاحات مقترحة (ملفات)

| الإصلاح | ملفات |
|---|---|
| عقد المسارات | `server/create-public-content-app.ts`, `server/create-app.ts`, جديد `server/public-route-contract.ts` |
| chunk Kids | `client/src/visual-golden/pages/KidsPage.tsx`, `components/media/MediaLibrarySection.tsx`, `components/media/NoorMediaTheatre.tsx`, `services/media/*` |
| كتالوج المكتبة | `client/src/visual-golden/pages/LibraryPage.tsx`, `services/library*`, `client/public/data/*`, `vercel.json` |
| هويات الدخول | `server/auth-identities.ts`, جديد `server/auth-identities-pg.ts`, `shared/schema.ts`, migration |
| bootstrap | `api/public.ts`, `server/schema-bootstrap.ts`, `server/seed.ts` |
| quran corpus | `client/src/visual-golden/services/seerah-database.ts`, `services/atlas-seerah.ts`, `data/quranCorpus.ts` |
| مراقبة | `server/logging.ts`, `server/routes.ts`, جديد `server/health.ts` |
