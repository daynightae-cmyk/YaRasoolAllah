# 10 — SECURITY AUDIT
## الأسرار، الهوية، الرؤوس، والحدود

**التاريخ:** 2026-12-11
**النطاق:** المستودع، الإنتاج، إعدادات Vercel/GitHub، وكود المصادقة.
**ملاحظة:** لم تُجرَ اختبارات اختراق أو كتابة إنتاجية. هذا تدقيق إعدادات
وأسرار وحدود، وليس ضمانًا أمنيًا.

---

## 1. الأسرار

| الفحص | النتيجة |
|---|---|
| `.env` متعقب في Git | **لا** |
| `.env.example` | موجود، **بلا قيم** |
| `.gitignore` | يحجب `.env`, `.env.*`, ويستثني `.env.example` |
| أنماط `ghp_`, `sk-`, `AKIA`, private keys في الملفات المتعقبة | **لا نتائج** (`git grep`) |
| فحص تاريخ Git كامل (gitleaks/trufflehog) | **لم يُشغّل** — UNVERIFIED |
| أسرار في لقطات/تقارير | يجب الاستمرار في الفحص اليدوي؛ لا أسرار ظهرت في هذه الجلسة |

### حادث PAT تاريخي

في تصدير المحادثة (Export A، الدور 4) ظهر GitHub PAT نصي. **القيمة لا تُطبع
ولا تُخزن في هذه الحزمة.** الإجراء المطلوب:

1. تدوير/إبطال التوكن فورًا من GitHub settings.
2. مراجعة `gh auth status` وkeyring والأجهزة.
3. مراجعة audit log للوصول غير المتوقع.
4. عدم لصق أي توكن في محادثة أو ملف أو commit مرة أخرى.

**الخطورة:** P0 حتى يتم التدوير. وجود التوكن في تصدير محلي لا يعني أنه لم
يُستخدم؛ لا يمكن إثبات عدم الاستخدام من هذه الجلسة.

## 2. الهوية والمصادقة

| البند | الحالة | ملاحظة |
|---|---|---|
| JWT | HS256 | `getJwtSecret` يفشل مغلقًا عند غياب السر |
| Cookies | `httpOnly=true`, `sameSite=lax`, `secure` في الإنتاج | جيد |
| Passkey | مفعّل (`rpID=yarasoolallah.it.com`) | لم تُختبر دورة كاملة |
| Biometric | مُعلن مفعّلًا | يعتمد على platform authenticator |
| Google | معطّل (`/start=501`) | لا ادعاء تكامل |
| Phone | معطّل (`smsProvider=none`) | لا ادعاء OTP |
| Rate limit | Map في الذاكرة | **ليس موزعًا**؛ per-instance فقط |
| Demo endpoints | 410 | معزولة |
| CORS native | allowlist باختبارات | جيد |
| Identity store | PostgreSQL في الإنتاج | لم تُختبر دورة كتابة/قراءة معزولة |

## 3. رؤوس HTTP

| الرأس | الحالة | الدليل |
|---|---|---|
| `Strict-Transport-Security` | **موجود** `max-age=63072000` | HEAD على `/` |
| `Content-Security-Policy` | **غائب** | لا في `vercel.json` ولا في الاستجابة |
| `X-Frame-Options` / `frame-ancestors` | **غير موجود** | لا حماية clickjacking صريحة |
| `Permissions-Policy` | **غير موجود** | لا تقييد features |
| `Referrer-Policy` | **غير موجود** | لا سياسة referrer |
| `X-Content-Type-Options` | غير مؤكد | يحتاج فحصًا |
| `Cache-Control` | `public, must-revalidate, max-age=0` للـHTML | سليم |
| Vercel | `Server: Vercel`, `X-Vercel-Id` | بنية Vercel مؤكدة |

**التوصية:** إضافة رؤوس مُختبرة في `vercel.json` مع استثناءات YouTube/WebGL/
IIIF، واختبار عدم كسر embeds.

## 4. حدود الخلفية

- لا WAF مخصص، لا APM، لا structured alerting.
- `/api/health` ضحل: لا يفحص DB/الـupstreams.
- IIIF proxy يقيّد المضيفين (gallica/qdl/archive) لكنه يعتمد مزودين خارجيين.
- لا حد لحجم الطلبات في الطبقة العامة (يعتمد على Vercel).
- لا CSRF token ظاهر؛ الاعتماد على sameSite=lax + JWT header؛ يحتاج مراجعة
  للمسارات التي تقبل cookies.
- لا shared session store؛ إبطال التوكن يعتمد على السر/الانتهاء.

## 5. البيانات والحقوق (أمن المعلومات)

| البند | الحالة |
|---|---|
| PII في الإنتاج | users/identities/progress — لا تُسحب في اللقطات |
| أسرار DB | env فقط؛ لا تظهر في health |
| نسخ احتياطي | غير مُثبت من هذه الجلسة |
| RLS | اختبارات `db:verify-rls` موجودة؛ لم تُشغّل |
| حقوق المحتوى | 0 وسائط rights-cleared؛ OpenITI NC-SA محجوب؛ Internet Archive RIGHTS_UNCLEAR |

## 6. نتائج مصنفة

| # | النتيجة | الخطورة |
|---|---|---|
| S-01 | PAT ظهر في تصدير محادثة | **P0** |
| S-02 | لا CSP/frame-ancestors/Permissions-Policy | P2 |
| S-03 | Rate limit في الذاكرة فقط | P2 |
| S-04 | لا فحص أسرار لتاريخ Git | P1 |
| S-05 | `/api/health` لا يفحص DB | P1 |
| S-06 | لا APM/تنبيهات | P2 |
| S-07 | دورة الهوية الكاملة غير مثبتة | P1 |
| S-08 | 503 متقطع قد يكون DB pool | P1 |
| S-09 | لا نسخ احتياطي مُثبت | P1 |
| S-10 | 0 مراجعة rights للوسائط | P0 |

## 7. الحكم

الأساس نظيف نسبيًا: لا أسرار متعقبة، كوكيز سليمة، endpoints تجريبية معزولة،
CORS محكم. لكن **الحادث التاريخي للـPAT** و**غياب الرؤوس الدفاعية** و**الحد
الموزع** و**عدم فحص التاريخ** تمنع وسم الأمان `PASS`. المطلوب إجراءات، لا
تطمينات.
