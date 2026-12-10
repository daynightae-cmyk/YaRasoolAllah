# التدقيق الأمني (Security Audit)

**النطاق:** الكود، الإعدادات، التبعيات، سطح الإنتاج. **لم يُنفَّذ أي اختبار اختراق أو كتابة على الإنتاج.**

---

## 1) نموذج التهديد المختصر

| السطح | ما يحميه | المخاطر |
|---|---|---|
| الموقع العام (SPA) | محتوى عام | XSS، clickjacking، إمداد طرف ثالث |
| الحساب (JWT/Passkey/OTP/Google) | هوية المستخدم | سرقة جلسة، CSRF، تعداد مستخدمين |
| API المحتوى | قراءة عامة + كتابة مراجعات | كتابة غير مصرّحة، إساءة موارد |
| وكلاء المزوّدين (IIIF/OpenITI/MP3Quran/QuranEnc) | SSRF/حقوق | SSRF، تجاوز allowlist، استنزاف |
| تطبيقات native | CORS خاص | أصول غير مصرّحة |
| سلسلة التوريد | التبعيات والنشر | ثغرات، push غير مراجع، أسرار |

---

## 2) الأسرار والتهيئة

| الفحص | النتيجة | الحكم |
|---|---|---|
| `.env` متعقَّب | لا — فقط `.env.example` | ✅ |
| مفاتيح `sk-`/`oc_sk_`/`AKIA`/private keys في الملفات المتعقَّبة | لا نتائج (فحص نصي) | ✅ ضمن النطاق |
| فحص تاريخ Git الكامل | **لم يُنفَّذ** | ⚠️ غير معروف |
| GitHub Actions Secrets/Variables | لا شيء | ⚠️ لا ضبط آلي |
| الإنتاج: `JWT_SECRET` | غائب (فشل `getJwtSecret` في الإنتاج) | ⛔ |
| الإنتاج: `DATABASE_URL` | غير مؤكد؛ واجهة المحتوى تعمل بغض النظر | ❓ |
| تسريب اسم المتغير في رسالة الخطأ | لا — الرسالة عامة `RUNTIME_CONFIG_MISSING` | ✅ |
| اختبار عدم تسريب القيم | `vercel-main-api.test.ts` يتحقق | ✅ |

**ملاحظة مهمة:** الجلسات القديمة تتضمن عناوين مثل «Exposed sk- API key» و«oc_sk API key». لم يظهر أي مفتاح في الشجرة الحالية، لكن **غياب الفحص التاريخي يترك احتمالًا قائمًا**. قبل الإطلاق: `gitleaks detect --log-opts="--all"` وإبطال أي مفتاح ظهر.

---

## 3) المصادقة والجلسات

| البند | التقييم | الدليل |
|---|---|---|
| تخزين كلمات المرور | ✅ scrypt + salt عشوائي 16B | `server/auth.ts` |
| مقارنة كلمات المرور | ✅ `timingSafeEqual` | نفس الملف |
| منع تعداد المستخدمين | ✅ hash وهمي عند غياب المستخدم | `DUMMY_PASSWORD_HASH` |
| JWT | HS256، TTL 12 ساعة | `auth.ts` |
| سر JWT | ✅ يرفض <32 حرفًا ويرفض القيم التاريخية | `server/env.ts` |
| Cookie | ✅ `httpOnly`, `SameSite=Lax`, `secure` في الإنتاج | `auth-session.ts` |
| Passkey | ✅ endpoints options/verify + rate limit 12/دقيقة | `auth-routes.ts` |
| OTP هاتف | ✅ rate limit 6/دقيقة + cooldown إعادة إرسال | `auth-routes.ts` |
| Google OAuth | ✅ start/callback | `auth-routes.ts` |
| CSRF tokens | ❌ لا يوجد | `SameSite=Lax` يخفف جزئيًا |
| Rate limiting | ⚠️ in-memory (Map) | على Vercel يعمل per-instance ويُصفَّر مع cold start |
| إعادة تعيين كلمة المرور | غير موجودة | ليست ثغرة، لكنها فجوة منتج |

---

## 4) 🔴 الثغرة الأهم: كتابة مراجعات بلا مصادقة في الإنتاج

**الدليل من الكود:**

```ts
// create-public-content-app.ts
registerContentRoutes(app);            // ← بلا requireAuth

// content-routes.ts
export function registerContentRoutes(app, options?) {
  const authenticateToken =
    options?.requireAuth ??
    ((_req, _res, next) => next());    // ← pass-through افتراضي
  ...
  app.post("/api/content/reviews", authenticateToken, async (req, res) => {
    const body = req.body as { reviewerId?: number };
    const reviewData = insertContentReviewSchema.parse({
      ...req.body,
      reviewerId: body.reviewerId ?? null,   // ← يُقبل من العميل
```

**الأثر:** أي زائر يستطيع `POST /api/content/reviews` في الإنتاج ويُدخل سجلًا في قاعدة البيانات، مع تزوير `reviewerId`، بلا هوية ولا حد معدّل. هذا:
- تلوّث بيانات،
- إساءة موارد،
- ادّعاء مراجعة منسوب لشخص آخر.

**ملاحظة:** لم أرسل POST فعليًا احترامًا لقاعدة «لا كتابة». الثغرة مثبتة بمسار الكود لا باستغلال.

**الإصلاح:** تمرير `{ requireAuth: authenticateToken }` في سطح الإنتاج، أو تغيير الافتراضي إلى رفض (fail-closed) بدل pass-through. وإضافة اختبار يثبت 401 على POST بلا جلسة.

---

## 5) التبعيات

`npm audit --omit=dev`:

| الحزمة | الشدة | مباشرة؟ | المشكلة | الإصلاح |
|---|---|---|---|---|
| `cross-spawn` 7.0.0–7.1.0 | **critical** | لا | حقن أوامر على Windows | متاح |
| `ws` 8.0.0–8.22.2 | high | نعم | استنزاف ذاكرة عبر pong غير محدود | متاح |
| `zod` <4.6.6 | high | نعم | استنزاف ذاكرة في تحقق مجموعات كبيرة | 4.6.7 (major) |
| `zod-validation-error` ≤4.0.0-beta.2 | high | نعم | متسلسل من zod | 5.0.0 (major) |

**الإجمالي:** 1 critical · 3 high · 0 moderate/low.

**تقييم واقعي:** `cross-spawn` يُستخدم في سكربتات البناء/التشغيل لا في مسار الطلب عمومًا، لذا احتمال الاستغلال في الإنتاج منخفض؛ لكنه يظل فشلًا في بوابة الأمن ويجب إغلاقه. `ws` و`zod` أعلى عملية لأن الخادم يستقبل JSON من الجمهور.

---

## 6) وكلاء المزوّدين وSSRF

| البند | التقييم |
|---|---|
| IIIF allowlist | ✅ مضيفان فقط (`gallica.bnf.fr`, `www.qdl.qa`) |
| البروتوكول/المنفذ | ✅ HTTPS فقط، 443 فقط |
| بيانات الاعتماد في URL | ✅ مرفوضة |
| حجم المانيفست | ✅ 8MB |
| التحويلات | ✅ 3 كحد أقصى مع إعادة فحص المضيف |
| أخطاء المزوّد | ✅ 502 `provider_blocked` بلا كشف تفاصيل |
| MP3Quran | ✅ نطاقات `mp3quran.net` فقط + HTTPS |
| Open Library / OpenITI | حدود استخدام وحقوق (`evaluateResourceUsage`) |
| Assistant | ⚠️ لا rate limit ظاهر |

**الحكم:** طبقة الوكلاء مكتوبة بحذر جيد، وأهم ثغرة SSRF المعتادة مغلقة.

### 7.1 مراجعة تحديث `9826d46` (توسّع allowlist لـ Internet Archive)

| التغيير | التقييم |
|---|---|
| إضافة `iiif.archive.org` إلى `PROVIDERS` | ✅ مضيف واحد محدد، HTTPS فقط، بلا wildcard |
| ترقية `http:` → `https:` لروابط الحقوق | ✅ محصورة في `rights=true` ثم فحص `RIGHTS_HOSTS` المعروفة؛ لا تفتح عنوانًا عشوائيًا |
| `resourceUrl` يبقى مقيّدًا بمضيف المزوّد أو مضيف الحقوق | ✅ لم يتغيّر |
| حد الحجم 8MB والتحويلات 3 | ✅ لم يتغيّر |
| `buildIiifImageUrl` صار يحدّ العرض بالحجم الأصلي | ✅ يمنع طلبات >100% المرفوضة (سلوك صحيح لا ثغرة) |
| `server/iiif.test.ts` محدَّث | ✅ أضيف Internet Archive ورفض حقوق HTTP |

**الحكم الأمني:** التوسعة آمنة ومقيّدة؛ لم يُضعَّف حارس SSRF.

---

## 7) رؤوس HTTP وسطح المتصفح

| الرأس | API | SPA |
|---|---|---|
| `X-Content-Type-Options: nosniff` | ✅ | ❓ غير مضبوط صراحةً |
| `X-Frame-Options: SAMEORIGIN` | ✅ | ❌ غير مضبوط |
| `Referrer-Policy` | ✅ | ✅ `<meta>` |
| CSP | `default-src 'none'` (API) | ❌ لا CSP للتطبيق |
| HSTS | ❌ غير مرئي | ❌ |
| `Permissions-Policy` | ✅ في Express المحلي فقط | ❌ في Vercel |

**الأثر:** SPA بلا CSP يعني أن أي XSS مستقبلي يعمل بلا قيود؛ وبلا `frame-ancestors` يمكن تأطير الموقع (clickjacking). Vercel قد يضيف HSTS تلقائيًا للنطاقات المخصصة، لكن ذلك غير موثّق هنا.

---

## 8) الإتاحة كسطح أمني

- الإنتاج **يفشل مغلقًا** عند غياب السر: لا يعمل الحساب بدل أن يعمل بسر افتراضي. ✅
- السجلات لا تُظهر القيم الحساسة (اختبار). ✅
- لكن **لا monitor/alert** على 503؛ الموقع «يعمل» ظاهريًا للزائر بينما الطبقة الشخصية ميتة. ⚠️

---

## 9) قائمة المعالجة الأمنية

| # | الإجراء | الأولوية |
|---|---|---|
| SEC-1 | إغلاق POST reviews: requireAuth أو رفض افتراضي | **P0** |
| SEC-2 | ترقية `zod`/`ws`/`cross-spawn` وإعادة الاختبارات | P0 |
| SEC-3 | فحص تاريخ Git بـgitleaks وإبطال أي مفتاح | P0 |
| SEC-4 | تفعيل branch protection + required checks | P1 |
| SEC-5 | CSP للتطبيق + `frame-ancestors` + HSTS | P1 |
| SEC-6 | rate limiting موزّع (Upstash/Vercel WAF) للمصادقة والمساعد | P1 |
| SEC-7 | CSRF token للمسارات التي تغيّر حالة بحساب | P2 |
| SEC-8 | مراقبة 503/5xx + تنبيه | P2 |
| SEC-9 | مراجعة `reviewerId` من الخادم فقط | P2 |
