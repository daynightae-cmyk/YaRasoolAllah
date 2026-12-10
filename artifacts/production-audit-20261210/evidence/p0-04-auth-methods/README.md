# P0-04 — صدق طرق الدخول

**التاريخ:** 2026-12-11 · **الأساس:** `bd8a7b7`

## العيب المقيس

`/api/auth/methods` كان يعلن `phone: { enabled: true, smsProvider: "none" }` في
الإنتاج بلا Twilio، بينما `/api/auth/phone/send` يرد **503
`sms_provider_not_configured`**. النتيجة: تبويب هاتف ظاهر في `/access` لا يمكن أن
يعمل — وهو وعد لا يستطيع الخادم الوفاء به.

## الإصلاح

`server/auth-routes.ts` — `phone.enabled` صار مشتقًا من المزوّد نفسه:

```ts
const smsProvider = smsProviderName();
...
phone: { enabled: smsProvider !== "none", smsProvider },
```

- اختبار (`NODE_ENV=test`): `smsProvider === "dev"` ⇒ `enabled: true` (كما كان).
- إنتاج بلا Twilio: `smsProvider === "none"` ⇒ `enabled: false` ⇒ التبويب يختفي
  من `AccessPage` (التي تبني التبويب من `methods[item]?.enabled`).

Google كان صادقًا أصلًا (`enabled = isGoogleConfigured(...)`، و`/start` يرد 501 بلا
اعتماديات) — لم يُغيَّر.

## إثبات

`server/auth-access.test.ts` (اختبار «production refuses to issue OTPs without a
real SMS provider») صار يؤكد أيضًا:

```
/api/auth/methods  →  phone.smsProvider === "none"  &&  phone.enabled === false
```

`npm run test:p0` = **1128/1128**.

## ما لم يُنفَّذ

- **Google OAuth لم يُفعَّل** — `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` غير
  موجودين، وتفعيله مشروط بـP0-03 (نقل الهويات إلى Postgres) أصلًا.
- **P0-03 لم يُنفَّذ في هذه الجلسة**: `IdentityStore` ما زال يكتب
  `data/auth-identities.json`. نقله إلى Postgres يحتاج migration + bootstrap +
  تحديث `server/auth-access.test.ts` (الذي يستخدم `add()` بشكل متزامن) +
  تحقق على قاعدة بيانات حقيقية — ولا يوجد `SUPABASE_DATABASE_URL` في هذه البيئة.
