# P0-05 / P0-06 — عقد المسارات العامة + `/api/content/quran/translation`

**التاريخ:** 2026-12-11 · **الأساس:** `bd8a7b7`

## المشكلة المقيسة

`server/create-app.ts` و`server/create-public-content-app.ts` كانا يحملان قائمتين
يدويتين من الـregistrars. الفرق المقيس: `registerQuranEncTranslationRoutes` مسجَّل
في الأول فقط، فالمسار `/api/content/quran/translation` كان يرد **404
`API_ROUTE_NOT_FOUND`** على دالة Vercel العامة (`/api/content/*` → `api/public.ts`).

## الإصلاح

ملف جديد `server/public-route-contract.ts` يصدّر `registerPublicContentRoutes(app, { requireAuth, contentRoutes? })`
ويستدعيه المصنعان:

- `create-app.ts` يمرّر `contentRoutes: false` لأن `registerRoutes` يركّب مسارات
  المحتوى أصلًا — منعًا لتسجيل نفس المعالجات مرتين.
- `create-public-content-app.ts` يمرّر `requireAuth: authenticateToken` كما كان.

لم يُغيَّر ترتيب `registerApiNotFound` قبل `errorHandler`، ولا `app.use(nativeShellCors)`،
ولا ترويسات CSP — وهي مثبّتة باختبارات قائمة.

## الاختبار الجديد

`server/public-route-contract.test.ts` (مضاف إلى `npm run test:p0`):

1. ثمانية مسارات عامة تُجيب على المصنعين بلا `API_ROUTE_NOT_FOUND`
   (كلها validation-first أو تخزين محلي — لا اعتماد على شبكة).
2. `/api/content/quran/translation` يرد **400** برسالة التحقق العربية على الاثنين
   (إثبات التركيب، لا 404).
3. **تطابق**: حالة كل مسبار متطابقة بين المصنعين (`assert.deepEqual`).

## إثبات 200 على المسار العام (probe محلي على المصنع العام)

```
npx tsx probe-public-app.mts   # createPublicContentApp() + fetch
```

| الطلب | النتيجة |
|---|---|
| `/api/content/quran/translation` (بلا query) | **400** · `حدد سورة من 1 إلى 114 وترجمة معتمدة داخل المنصة.` |
| `/api/content/quran/translation?sura=1&translation=english_rwwad` | **200** · `provider: QuranEnc.com` · `translation.version: 1.0.19` |

> ملاحظة صدق: الـprobe شُغّل في بيئة مضيفة فيها
> `NODE_TLS_REJECT_UNAUTHORIZED=0` (خارج الريبو)، فطلب quranenc.com الخارجي جرى
> بلا تحقق TLS في هذه الجلسة. المسار نفسه يبقى كما هو في الكود.

## البوابات

`npm run check` exit 0 · `lint` 0 أخطاء · `test:p0` **1128/1128** · `build` exit 0 ·
`validate:sources` PASS.
