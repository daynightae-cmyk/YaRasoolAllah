# 04 — الأمان وبيانات الاعتماد (Security & Credentials)

**النطاق:** مراجعة كود وتهيئة وسلوك HTTP للمصادقة، الجلسات، الحدود، الأسرار،
الاعتماد الخارجي، وسلسلة التوريد. **ليست** اختبار اختراق (pentest) ولا إثباتًا
لكل مسار؛ ما لم يُختبر مكتوب صراحةً `UNVERIFIED`.
**القاعدة:** لا توجد قيمة سرية واحدة في هذا الملف. أسماء المتغيرات فقط.

---

## 1. نموذج المصادقة الفعلي

### 1.1 كلمة المرور

| العنصر | التنفيذ | التقييم |
|---|---|---|
| الخوارزمية | `scrypt` · salt 16B · keylen 32B | سليم |
| المقارنة | `timingSafeEqual` | سليم |
| تعداد المستخدمين | `DUMMY_PASSWORD_HASH` يُنفّذ حتى لو المستخدم غير موجود | سليم |
| التخزين | `users.password` hash فقط | سليم |
| السياسة | لا توجد سياسة طول/تعقيد صريحة في الخادم | **P2** — أضف حدًا أدنى 10–12 حرفًا وفحصًا ضد القوائم الشائعة |

**الدليل:** `server/auth.ts:1–55`.

### 1.2 الجلسة

- JWT HS256، توقيع HMAC-SHA256، `sub` + `username` + `iat` + `exp`.
- TTL = **12 ساعة** (`SESSION_TTL_SECONDS`).
- كوكي `yra_session`: `httpOnly`, `SameSite=Lax`, `Secure` في الإنتاج، `path=/`.
- يقبل الخادم أيضًا `Authorization: Bearer` للتوافق مع العملاء الأصليين.
- لا يوجد refresh token؛ انتهاء الجلسة يعني إعادة دخول.

**التقييم:** الأساس سليم. `SameSite=Lax` كافٍ لطلبات JSON عبر المواقع، لكنه
لا يغني عن CSRF token لو أضفت لاحقًا نماذج HTML أو `POST` من نطاق فرعي.
**الدليل:** `server/auth.ts:57–137`, `server/auth-session.ts:15–53`, `server/cookies.ts`.

### 1.3 Google OAuth

| العنصر | التنفيذ | التقييم |
|---|---|---|
| النوع | Authorization Code (confidential client) | سليم |
| `state` | HMAC-SHA256 على payload يحوي nonce + redirect + exp | سليم |
| TTL state | 10 دقائق | سليم |
| ربط state | مقارنة `stateParam === stateCookie` + توقيع | سليم |
| `redirect` بعد الدخول | `safeRedirectPath` يمنع `//` و`\` والنطاقات الخارجية | سليم |
| بيانات المستخدم | `userinfo` + `email_verified === true` + `sub` | سليم |
| سر العميل | خادمي فقط، لا يصل للمتصفح | سليم |
| PKCE | **غير مستخدم** | مقبول لعميل سري، لكن يُفضّل إضافته لاحقًا |
| التحقق من `id_token` | لا يوجد تحقق مستقل؛ يعتمد على `userinfo` | مقبول عمليًا، وثّق القرار |

**الدليل:** `server/auth-google.ts:137–242`, `server/auth-routes.ts:226–295`.
**الحالة في الإنتاج:** `google.enabled=false` · `/api/auth/google/start` = **501** ·
`/api/auth/google/callback` = **302** إلى خطأ تهيئة.

### 1.4 Phone OTP

| العنصر | التنفيذ | التقييم |
|---|---|---|
| الكود | 6 أرقام عشوائية (`randomInt`) | سليم |
| التخزين | HMAC-SHA256 بـ`JWT_SECRET`، لا plaintext | سليم |
| TTL | 5 دقائق | سليم |
| المحاولات | 5 كحد أقصى ثم إبطال | سليم |
| إعادة الإرسال | 60 ثانية | سليم |
| الحد | 3 أكواد/10 دقائق لكل رقم | سليم |
| التسليم | Twilio عند وجود `TWILIO_*`، وإلا `dev-console` في التطوير | سليم |
| الإنتاج بلا Twilio | **fail-closed 503** | سليم |
| `dev-code` | معطّل في الإنتاج | سليم |
| التخزين | `Map` في الذاكرة لكل instance | **P1** — لا يصلح لتوزيع instances |

**الدليل:** `server/auth-phone.ts:1–159`, `server/auth-routes.ts:514–530`.
**المشكلة:** `/api/auth/methods` يعلن `phone.enabled=true` دائمًا حتى عندما
`smsProvider=none`. هذا وعد واجهة لا يطابق القدرة. الحالة في الإنتاج:
`phone: { enabled: true, smsProvider: "none" }`.

### 1.5 Passkeys / WebAuthn

| العنصر | التنفيذ | التقييم |
|---|---|---|
| RP ID | `WEBAUTHN_RP_ID` أو `APP_DOMAIN` أو host | سليم |
| Origins | `WEBAUTHN_ORIGINS` أو host + protocol | سليم |
| Challenge | 32B عشوائي، TTL 5 دقائق، single-use، في الذاكرة | سليم |
| User verification | `required` للـbiometric، `preferred` للـpasskey | سليم |
| Attestation | `none` | سليم |
| Discoverable credentials | `residentKey: required` | سليم |
| التخزين | `auth-identities.json` | **P0** — غير دائم على serverless |

**الدليل:** `server/auth-passkey.ts:1–175`, `server/auth-routes.ts:296+`.

### 1.6 ربط الهويات (Identity Store) — أخطر ثغرة معمارية

```ts
// server/auth-identities.ts:123–128
const file = process.env.AUTH_IDENTITY_FILE?.trim()
  || path.resolve(process.cwd(), "data", "auth-identities.json");
singleton = new IdentityStore(file);
```

- يخزّن روابط Google `sub` / phone / passkey credential → `userId` في **ملف JSON**.
- الكتابة `best-effort` مع `catch` صامت (يجب التحقق من السطور 60–100).
- على Vercel: `process.cwd()` داخل الحزمة للقراءة فقط عادةً، والذاكرة محلية لكل
  instance. النتيجة: **فقدان ربط الحساب** عند cold start أو توزيع الطلب على instance آخر.
- لا يظهر اليوم لأن Google معطّل وSMS none، لكنه سيظهر فور التفعيل.

**الحكم:** **P0-03**. نقل إلى Postgres قبل أي تفعيل حقيقي.

---

## 2. حدود المعدل (Rate Limiting)

```ts
// server/rate-limit.ts
const buckets = new Map<string, Bucket>();
const key = `${req.ip ?? "unknown"}:${req.path}`;
```

- في الذاكرة لكل instance؛ تُصفَّر عند cold start.
- لا يوجد `app.set("trust proxy", ...)` في `create-app.ts` أو `create-public-content-app.ts`.
  خلف Vercel، `req.ip` قد يكون عنوان الـproxy لا عنوان العميل؛ النتيجة إما
  تجميع كل المستخدمين في bucket واحد (حجب جماعي) أو تجاوز الحد بتوزيع instances.
- الحدود المطبقة: auth 10/دقيقة، phone 6/دقيقة، verify 10/دقيقة، passkey 12/دقيقة.

**الحكم:** **P1**. استخدم مخزنًا مشتركًا (Upstash/Redis/Vercel KV) أو
`express-rate-limit` مع `trust proxy` مضبوط + مفتاح `x-forwarded-for` موثوق.
لا تعتمد على الذاكرة لحماية الإنتاج.

---

## 3. رؤوس الأمان وCORS وCSP

### 3.1 الحالي

| الرأس | القيمة | النطاق |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | API |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | API |
| `X-Frame-Options` | `SAMEORIGIN` | API |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(self)` | API فقط (في `create-app`) |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | API فقط |
| `Cache-Control` | `no-store` | API |
| HSTS | موجود من Vercel (`max-age=63072000`) | HTML/الأصول |
| CSP على HTML | **غير موجود** | — |
| `x-powered-by` | معطّل | API |

**الدليل:** `server/create-app.ts:18–28`, `server/create-public-content-app.ts:16–27`,
`vercel.json` (لا توجد `headers`)، وفحص الإنتاج.

### 3.2 الحكم

- API محمي جيدًا، لكن **HTML بلا CSP** يعني أن أي XSS في الواجهة يعمل بلا قيود.
- لا يوجد `Strict-Transport-Security` على مستوى التطبيق، لكن Vercel يضيفه؛
  وثّق ذلك ولا تعتمد على بيئة أخرى.
- أضف CSP للـHTML في `vercel.json` أو `index.html` مع nonce/hash للـscripts،
  وسماح محدود لـ`fonts.googleapis.com`/`fonts.gstatic.com` إن بقيت الخطوط الخارجية.
  الأفضل: استضافة الخطوط محليًا وإزالة الاعتماد الخارجي.

### 3.3 CORS

- `nativeShellCors`: قائمة أصول محددة للـCapacitor/desktop، GET/OPTIONS فقط،
  بلا credentials، بلا wildcard.
- هذا سليم، لكنه يعني أن متصفح الويب العادي لا يحتاج CORS للـsame-origin.
- لا تفتح `*` أبدًا لمسارات المحتوى العامة.

**الدليل:** `server/native-shell-cors.ts`, `server/public-content-cors.test.ts`.

---

## 4. SSRF والموارد الخارجية

| المورد | الحماية | التقييم |
|---|---|---|
| IIIF | allowlist لـ`gallica.bnf.fr` · `www.qdl.qa` · `iiif.archive.org`؛ HTTPS فقط؛ 3 redirects كحد أقصى؛ 8MB كحد أقصى | سليم |
| Open Library | مضيف ثابت `openlibrary.org`؛ استعلام zod؛ مهلة 7s؛ rate 1.1s | سليم |
| OpenITI | `getPinnedOpenItiArtifactUrl` من سجل محكوم، لا URL من المستخدم | سليم |
| Assistant | يحتاج مراجعة مزوّد/مفتاح؛ لا يرسل أسرارًا للعميل | `UNVERIFIED` حيًا |

**ملاحظة:** لا تسمح أبدًا بتمرير `url` خام إلى `fetch` من طلب مستخدم. أي إضافة
جديدة (غلاف كتاب، IIIF، صوت) يجب أن تمر عبر allowlist + تحقق + حد حجم + مهلة.

---

## 5. SQL/Input/Output

- الاستعلامات تمر عبر Drizzle/parameterized queries في المسارات المراجعة.
- `body` محدود بـ**32KB** في المصنعين.
- `errorHandler` لا يعيد SQL خامًا في الإنتاج (`Internal Server Error` + requestId).
- `structuredLog` يحجب المفاتيح الحساسة (`password|token|secret|authorization|cookie|note|prompt|email`).
- `requestId` موجود في كل استجابة API.

**ما لم يُثبت:** لا يوجد فحص آلي شامل لكل `sql.raw` أو استعلام ديناميكي. أضف
`scripts/sql-statements.test.ts` (موجود) وتوسيعه ليمنع أي interpolate من مدخل مستخدم.

---

## 6. الأسرار وسلسلة التوريد

| البند | الحالة | الدليل |
|---|---|---|
| `.env` في Git | **غير متعقّب** | `.gitignore` + `git ls-files` |
| أسرار في العميل | لا توجد؛ فقط `VITE_API_ORIGIN` | `client/src/lib/api-origin.ts` |
| `K:\all keys.txt` | خارج الريبو، لا يُنسخ ولا يُطبع | تعليمات المالك |
| Gitleaks تاريخي | **202 finding** في التاريخ + **12** في الشجرة | `D:\Temp\opencode\gitleaks\` |
| تبعيات prod | **0 vulnerabilities** | `npm audit --omit=dev` |
| Lockfile | موجود | `package-lock.json` |
| Branch protection | **غير مفعّلة** | GitHub API 404 |
| توقيع commits | غير مفعّل | `git log --show-signature` |
| SBOM | غير موجود | — |

**Gitleaks:** لا تطبع القيم. المطلوب triage: هل كل finding تاريخي/زائف؟ هل يوجد
سر حقيقي في التاريخ؟ إن وُجد، التدوير يحتاج قرار المالك وتنسيقًا مع المزود
(Supabase/Google/Twilio). لا تدوّر تلقائيًا.

---

## 7. مصفوفة الاعتماد (بلا قيم)

الرموز: `PRESENT` · `MISSING` · `MISMATCH` · `NOT_REQUIRED` · `BLOCKED_VERIFICATION`.

| المتغير | الحالة | أساس الحكم | ما يلزم |
|---|---|---|---|
| `JWT_SECRET` | **PRESENT** | التطبيق يبدأ في الإنتاج و`getJwtSecret()` يمر (≥32) | لا تغيير |
| `SUPABASE_DATABASE_URL` | **PRESENT** | `/api/health` = `postgres` | مراقبة الاتصال |
| `SUPABASE_CA_CERT` | **BLOCKED_VERIFICATION** | TLS يعمل، لكن المتغير نفسه لم يُقرأ من Vercel | تحقق من لوحة Vercel |
| `DATABASE_URL` | **NOT_REQUIRED** | Supabase هو المصدر الرسمي؛ القديم fallback فقط | لا تستخدمه في الإنتاج |
| `GOOGLE_CLIENT_ID` | **MISSING** | `google.enabled=false` · `/start` 501 | إضافة في Vercel + Google Console |
| `GOOGLE_CLIENT_SECRET` | **MISSING** | نفس الدليل | نفس الخطوة |
| `GOOGLE_REDIRECT_URI` | **NOT_REQUIRED** | يُشتق من الطلب؛ لكن يجب تسجيله في Google Console | `https://www.yarasoolallah.it.com/api/auth/google/callback` |
| `KNOUX_GOOGLE_OAUTH_CLIENT_PATH` | **MISSING** | مسار محلي غير قابل للنقل إلى Vercel | لا تستخدمه في الإنتاج |
| `GOOGLE_OAUTH_CLIENT_PATH` | **MISSING** | نفس السبب | لا تستخدمه في الإنتاج |
| `TWILIO_ACCOUNT_SID` | **MISSING** | `smsProvider=none` | إضافة أو تعطيل phone |
| `TWILIO_AUTH_TOKEN` | **MISSING** | نفس الدليل | نفس الخطوة |
| `TWILIO_FROM` | **MISSING** | نفس الدليل | نفس الخطوة |
| `AUTH_IDENTITY_FILE` | **MISSING / غير صالح** | لا يوجد تخزين دائم على Vercel | P0-03: Postgres |
| `WEBAUTHN_RP_ID` | **NOT_REQUIRED** | يُشتق من `APP_DOMAIN`/host | ثبّته صراحةً في الإنتاج |
| `WEBAUTHN_ORIGINS` | **NOT_REQUIRED** | يُشتق من الطلب | ثبّته صراحةً في الإنتاج |
| `VERCEL_TOKEN` | **MISSING** | لا ذكر في مصدر المفاتيح المحلي | يلزم فقط للتحقق الآلي من النشر |
| `YOUTUBE_DATA_API_KEY` | **BLOCKED_VERIFICATION** | CI يتحقق من registry، لا مزامنة حية | تحقق حي عند الحاجة |
| `NVIDIA_API_KEY` | **BLOCKED_VERIFICATION** | المساعد لم يُختبر حيًا | اختبار رحلة مساعد |
| `SENTRY_DSN`/APM | **MISSING** | لا مراقبة أخطاء إنتاج | P1 |

> **قاعدة:** `PRESENT` لا تعني «سليم»؛ تعني أن التطبيق يعمل بالاعتماد عليه.
> `MISSING` لا تعني «عطل» إن كانت الميزة معطلة عمدًا؛ تعني أن الادّعاء بها غير ممكن.

---

## 8. Findings مرتبة

| # | Finding | الشدة | الدليل | الإصلاح |
|---|---|---|---|---|
| S-01 | هويات الدخول في ملف JSON على serverless | **P0** | `server/auth-identities.ts:123` | جدول `auth_identities` + `PgIdentityStore` |
| S-02 | `phone.enabled=true` مع `smsProvider=none` | **P0** | `/api/auth/methods` | اربط `enabled` بـ`smsProvider !== "none"` أو أضف Twilio |
| S-03 | Google معطّل (501) والواجهة قد تعرضه | **P0** | `/api/auth/methods` + `/start` | إضافة الاعتماد + P0-03 + اختبار رحلة |
| S-04 | لا branch protection على `main` | **P0** | GitHub API 404 | تفعيل required checks + PR + منع force-push |
| S-05 | Rate limit في الذاكرة/بلا trust proxy | **P1** | `server/rate-limit.ts` | مخزن مشترك + proxy صحيح |
| S-06 | HTML بلا CSP | **P1** | `vercel.json`/`index.html` | CSP + nonce/hash + خطوط محلية |
| S-07 | Gitleaks تاريخي غير مُفرز | **P1** | 202 finding | triage بلا كشف قيم + تدوير عند اللزوم |
| S-08 | `/api/health` لا يفحص DB | **P1** | `server/routes.ts:49` | `?deep=1` + `select 1` + counts |
| S-09 | `AUTH_IDENTITY_FILE` غير قابل للاستخدام على Vercel | **P0** | لا يوجد مسار دائم | ضمن S-01 |
| S-10 | لا توقيع commits/SBOM | **P2** | — | اختياري حسب حوكمة المالك |

---

## 9. خطوات تفعيل Google (بعد P0-03 فقط)

1. أنشئ OAuth Client نوع **Web application** في مشروع Google `yarasoolallah`
   (number `841864652674`).
2. Authorized JavaScript origins:
   `https://www.yarasoolallah.it.com`.
3. Authorized redirect URIs (مطابقة حرفيًا):
   `https://www.yarasoolallah.it.com/api/auth/google/callback`.
4. أضف في Vercel (Production + Preview إن لزم):
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
5. أعد نشر الإنتاج (Redeploy) من نفس SHA.
6. تحقق:
   - `/api/auth/methods` → `google.enabled=true`.
   - `/api/auth/google/start` → 302 إلى `accounts.google.com` مع `state`.
   - أكمل الدخول → `/api/auth/me` يعيد المستخدم.
   - بعد cold start/إعادة نشر → الهوية ما زالت موجودة (يثبت P0-03).
7. لا تضع `GOOGLE_CLIENT_SECRET` في أي ملف أو log أو artifact.

## 10. خطوات تفعيل SMS (اختياري)

1. أضف `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` في Vercel.
2. أعد النشر.
3. تحقق أن `/api/auth/methods` → `smsProvider: "twilio"`.
4. اختبر رقمًا حقيقيًا (بإذن المالك) وتأكد من عدم وجود الكود في logs.
5. إن لم يكن مطلوبًا: اجعل `phone.enabled=false` في `methods` وأخفِ الخيار في
   الواجهة. لا تترك وعدًا بلا تسليم.

---

## 11. أدلة إعادة التشغيل

```powershell
# لا يطبع أي سر
npm audit --omit=dev --json
git ls-files | Select-String -Pattern '^\.env$|auth-identities\.json'
curl -sS https://www.yarasoolallah.it.com/api/auth/methods
curl -sS -o NUL -w "%{http_code}" https://www.yarasoolallah.it.com/api/auth/google/start
curl -sS -o NUL -w "%{http_code}" https://www.yarasoolallah.it.com/api/auth/google/callback
gh api repos/daynightae-cmyk/YaRasoolAllah/branches/main/protection
```

---

## 12. الخلاصة

الأساس الأمني للمصادقة **جيد**: scrypt، JWT موقّع، كوكي httpOnly، OTP مُهشّر،
passkeys بتحقق صحيح، SSRF محدود، و0 ثغرات prod. لكن **حوكمة الاعتماد** هي
الفجوة: هويات في ملف، Google/SMS غير مهيأين، branch protection غائب، وrate limit
غير موزّع. لا تفعّل ميزة دخول جديدة قبل إغلاق S-01/S-02/S-03.
