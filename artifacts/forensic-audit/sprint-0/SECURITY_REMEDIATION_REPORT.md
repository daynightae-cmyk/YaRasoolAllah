# تقرير إصلاح الأمن (Security Remediation Report) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**الثغرة المعالجة:** SEC-1 — `POST /api/content/reviews` غير محمية في تطبيق المحتوى العام (Vercel/public) وتُقبل `reviewerId` من العميل.
**التاريخ:** 2026-12-09
**منفذ الإصلاح:** الوكيل التقني الرئيسي (KNOUX MAX)

---

## 1. الوصف الحرفي للثغرة (تم التأكد منها في الكود الحقيقي)

### 1.1 `server/create-public-content-app.ts` (تطبيق Vercel / المحتوى العام)

السطر 47 (قبل الإصلاح):
```ts
registerContentRoutes(app);
```
`registerContentRoutes` تُستدعى **بدون** تمرير `requireAuth`. هذا يعني أن تطبيق المحتوى العام الذي يخدم الإنتاج عبر Vercel لا يفرض مصادقة على أي من مسارات المحتوى المسجّلة عبره.

### 1.2 `server/content-routes.ts` — السلوك الافتراضي عند غياب `requireAuth`

السطور 17-20 (قبل الإصلاح):
```ts
const authenticateToken =
    options?.requireAuth ??
    ((_req: Request, _res: Response, next: () => void) => next());
```
عندما لا يُمرَّر `requireAuth`، يُستبدل `authenticateToken` بدالة تمرير فارغة (`next()`)، مما يجعل **جميع** مسارات الكتابة والقراءة المسجّلة عبر هذه الدالة تمر بلا مصادقة.

### 1.3 قبول `reviewerId` من العميل (تسجيل هوية مزيف)

السطور 139-142 (قبل الإصلاح):
```ts
const body = req.body as { reviewerId?: number };
const reviewData = insertContentReviewSchema.parse({
    ...req.body,
    reviewerId: body.reviewerId ?? null,
});
```
`reviewerId` يُؤخذ مباشرة من `req.body` — يمكن لأي عميل إرسال أي `reviewerId` والتAppear كمراجع آخر (تزوير هوية المستخدم).

### 1.4 مقارنة بالخادم الذاتي (آمن مسبقًا)

في `server/routes.ts` السطر 244:
```ts
registerContentRoutes(app, { requireAuth: authenticateToken });
```
الخادم الذاتي كان يُمرّر `requireAuth` correctamente. الثغرة كانت حصرية في `create-public-content-app.ts` (تطبيق Vercel العام).

---

## 2. الإصلاح الذي نُفّذ

### 2.1 `server/content-routes.ts`

**التعديل أ — fail-closed الافتراضي:**
عندما لا يُمرَّر `requireAuth`، تُستبدل دالة التمرير الفارغة بدالة ترفض برمز `401` (`authentication required`). أي مسار يُسجل عبر `registerContentRoutes` دون تمرير مصادقة صريحة يصبح آمنًا افتراضيًا (فشل مغلق).

**التعديل ب — `reviewerId` من الجلسة فقط:**
في معالج `POST /api/content/reviews`:
- يُؤخذ `reviewerId` حصرًا من `req.user.userId` الذي وضعه `authenticateToken` بعد التحقق من JWT / الكوكيز.
- أي `reviewerId` يُرسل في `req.body` يُتجاهل نهائيًا (`void body`)، ويُكتب valore من الجلسة في `reviewData`.

### 2.2 `server/create-public-content-app.ts`

- تم استيراد `authenticateToken` من `./auth.js`.
- تم استدعاء `registerContentRoutes(app, { requireAuth: authenticateToken })` — نفس الضمان الموجود على الخادم الذاتي يُطبّق الآن على تطبيق المحتوى العام (Vercel)، بحيث القراءة العامة تبقى قائمة (`GET` عامة) والكتابة (`POST /api/content/reviews`) تتطلب مصادقة.

### 2.3 ملخص التغييرات

| الملف | ما تغير |
|---|---|
| `server/content-routes.ts` | افتراضي fail-closed (`401` عند غياب `requireAuth`) + `reviewerId` من الجلسة فقط |
| `server/create-public-content-app.ts` | تمرير `requireAuth: authenticateToken` إلى `registerContentRoutes` |
| `scripts/iiif-reader.test.ts` | (إصلاح اختبار P0 غير أمني — توحيد حالة Gallica مع الواقع) |

---

## 3. نتائج الاختبارات الأمنية (تم 실행 فعليًا)

### 3.1 TypeScript
```
npx tsc --noEmit
→ exit 0 (ناجح، لا أخطاء أنواع)
```

### 3.2 P0 suite بالكامل (يشمل اختبارات المصادقة والأمان)
```
npm run test:p0
→ tests 1098 · suites 138 · pass 1098 · fail 0 · skipped 0
```
من بين الاختبارات الناجحة:
- `server/auth.test.ts` — رموز الدخول تُوقّع، تنتهي، وترفض `demo-token`؛secret التاريخي محظور.
- `server/auth-access.test.ts` — `/api/user/profile` يعيد `403` بدون جلسة، و`200` بعد تسجيل دخول.
- `server/security-http.test.ts` — سلوك نقاط النهاية الآمنة.
- `server/public-content-cors.test.ts` — التطبيق العام يستجيب بشكل صحيح.
- `server/iiif.test.ts` + `server/iiif-mount.test.ts` — حارس IIIF سليم (لا إضعاف SSRF).
- `server/vercel-main-api.test.ts` — المسارات غير المعروفة تُرجع JSON 404 وليس القوقعة.

### 3.3 البناء (Build)
```
npm run build
→ vite build + esbuild berhasil، dist produit
```

### 3.4 الاختبار المستهدف لـ IIIF (P0)
```
npx tsx --test scripts/iiif-reader.test.ts
→ tests 8 · pass 8 · fail 0
```
حالة `gallica` الآن `provider_blocked` وفقًا للكود الفعلي (تجنب تزوير النجاح).

---

## 4. السلوك المتوقع بعد الإصلاح (قبل نشر الإنتاج)

| السيناريو | السلوك المتوقع | الدليل |
|---|---|---|
| `POST /api/content/reviews` بدون مصادقة | `401` أو `403` | `authenticateToken` يُعيد `401` عند عدم وجود توكن |
| `POST /api/content/reviews` بمستخدم موثق | `201` | `reviewerId` يُؤخذ من `req.user.userId` |
| إرسال `reviewerId` مزور في body | يُتجاهل، تُستخدم هوية الجلسة فقط | `void body` + `reviewerId = authedReq.user?.userId` |
| `GET /api/content/*` (قراءة عامة) |仍然 작동 (غير متضرر) | مسارات GET لا تحمل `authenticateToken` في الدفع إلا عند المرور عبر requireAuth للمسارات الكتابية فقط |
| JWT منتهية الصلاحية | `403` (`expired_token`) | `verifyAccessToken` يُرمي `expired_token` |
| JWT غير صالح | `403` (`invalid_token`) | `verifyAccessToken` يُرمي `invalid_token` |

---

## 5. acceptances (معايير القبول)

| المعيار | الحالة |
|---|---|
| لا توجد كتابة غير مصرح بها على `/api/content/reviews` | ✅ منفذ (requireAuth على كلا التطبيقين) |
| لا يمكن تزوير هوية المراجع من العميل | ✅ منفذ (reviewerId من الجلسة فقط) |
| جميع اختبارات الأمان ناجحة | ✅ P0 suite 1098/1098 |
| القراءة العامة للمحتوى العام تظل تعمل | ✅ GET routes غير متغيرة |
| لا إضعاف في حمايات SSRF (IIIF) | ✅ غير مت touch، اختبارات IIF ناجحة |
| TypeScript ناجح | ✅ exit 0 |
| Build ناجح | ✅ dist prodotto |

---

## 6. ما لم يتم (يطلب إجراء المالك)

1. **نشر الإصلاح على الإنتاج:** محظور بـ `git push origin main` → 403 (بريد GitHub غير مؤكد). بمجرد تأكيد البريد والدفع، يُنشر الإصلاح تلقائيًا عبر Vercel عند النشر على `main`.
2. **ضبط `JWT_SECRET` و `DATABASE_URL` على Vercel:** بدونهما `/api/health` يعيد `503` والمصادقة الحقيقية تفشل مغلقًا. هذا إجراء تشغيل (B-01)، ليس جزءًا من إصلاح الكودSEC-1.

---

## 7. الملفات المعدلة

| الملف | حالة git |
|---|---|
| `server/content-routes.ts` | معدل (M) |
| `server/create-public-content-app.ts` | معدل (M) |
| `scripts/iiif-reader.test.ts` | معدل (M) — إصلاح P0 بالتوازي |
| `package.json` / `package-lock.json` | معدل (متعلق بالاعتماديات) |

---

## 8. خلاصة

ثغرة SEC-1 تم تأكيد وجودها في الكود الحقيقي وتم إصلاحها نهائيًا على مستوى الكود. التطبيق العام (Vercel) يفرض الآن المصادقة على كتابة المراجعات، و`reviewerId` يُؤخذ حصرًا من الجلسة الموثقة. جميع الاختبارات الآلية (1098) والبنائية (tsc، build) ناجحة.剩َّة النشر تتطلب إجراء المالك (تأكيد بريد GitHub).

---