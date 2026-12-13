# 11 — PRODUCTION READINESS
## بوابات الإطلاق وقرار الجاهزية

**التاريخ:** 2026-12-11
**القاعدة:** READY لا تعني مكتمل. نجاح build لا يعني نجاح منتج. وسم
`production deployed` يتطلب إثبات SHA + alias + سلوك.

---

## 1. ما هو جاهز فعلًا

| البند | الحالة | الدليل |
|---|---|---|
| الموقع يخدم | **GO** | `/` HEAD 200 · Vercel · HSTS |
| API صحة أساسي | **GO** | `/api/health` 200 · postgres |
| القرآن | **GO** | 114/6,236 · نص عربي |
| الهوية (password/passkey/biometric) | **GO مشروط** | مُعلن ومهيأ؛ دورة كاملة غير مثبتة |
| الإفصاح عن الحدود | **GO** | hadith status · auth methods · 410 |
| SEO أساسي | **GO** | sitemap + robots |
| CI | **GO** | quality + verify على HEAD |
| حماية main | **GO جزئي** | contexts موجودة؛ strict/enforce_admins غير مفعّلين |
| الاستقرار | **مشروط** | 503 متقطع في المكتبة |

## 2. ما هو غير جاهز (بوابات)

| Gate | الشرط | الحالة |
|---|---|---|
| G-01 نشر مُثبت | Vercel project/team + deployment SHA = المراد نشره | **BLOCKED** — لا token/project.json |
| G-02 مرجع kids | تنفيذ YRA 08 بتكوين no-scroll + لقطات | **NOT DONE** |
| G-03 no-scroll شامل | scrollHeight ≤ clientHeight في كل route | **FAIL** (home 3080، ghazawat 6047، relationships 1320) |
| G-04 حديث كامل أو وسم صريح | DB corpus أو UI local-only | **PARTIAL** (API honest، UI يحتاج تدقيقًا) |
| G-05 توقيع السيرة | مراجعة بشرية مؤهلة | **0/206** |
| G-06 حقوق الوسائط | ≥1 أصل rights-cleared أو إخفاء كامل | **0** |
| G-07 parity | verdict 0–100 لكل قسم مع crops/overlay | **5 verdicts فقط، coarse** |
| G-08 responsive | 9 مقاسات × RTL/LTR | **UNVERIFIED** |
| G-09 أمان | PAT مُدوّر + رؤوس + rate limit | **PARTIAL** |
| G-10 أداء | Lighthouse/Web Vitals baseline + budget | **UNVERIFIED** |
| G-11 هوية كاملة | register/login/passkey/restart persistence معزول | **PARTIAL** |
| G-12 نسخ احتياطي/ترحيل | DB backup + migration ledger متطابق | **UNVERIFIED** |

## 3. قرار الإطلاق

| السيناريو | القرار |
|---|---|
| «المنصة مكتملة وموثقة» | **NO-GO** |
| «منصة حيّة بمرحلة beta مع إفصاحات» | **GO** — وهذا واقعها الحالي |
| «نشر تغيير runtime جديد» | **HOLD** حتى: CI أخضر + G-01 + تصريح المالك |
| «إعلان اكتمال الحديث/السيرة/الوسائط» | **NO-GO** نهائيًا حتى الإغلاق |

## 4. شروط النشر القادم (Definition of Deploy)

1. `HEAD == origin/main` بعد fetch/reconcile.
2. `check`, `test:p0`, `build`, `lint` خضراء على نفس SHA.
3. CI `quality` + `verify` = success على نفس SHA.
4. Vercel deployment: target=production، state=READY، source SHA = نفس SHA،
   alias الإنتاج يشير إليه.
5. Smoke بعد النشر: health، auth methods، surahs، hadith status، sitemap،
   والمسار المتغير تحديدًا.
6. لقطات before/after للمسار المتغير.
7. تحديث evidence ledger بالـdeployment ID وSHA والوقت.
8. لا أسرار في أي artifact.

## 5. ماذا يجب أن يبقى مفتوحًا بصدق

- `fullCorpusAvailable=false` حتى يتغير الواقع.
- `0/206` توقيع حتى يحدث توقيع فعلي.
- `Google/phone disabled` حتى تُهيأ credentials.
- `metadata-only` للمكتبة حتى تُضاف نصوص/قراءة.
- `0 rights-cleared media` حتى تُحسم الحقوق.
- `coarse parity` حتى تُنتج verdicts حقيقية.

## 6. الحكم في سطرين

المنصة **صحية بما يكفي للاستمرار والاستخدام مع إفصاح**، وغير **جاهزة
لإعلان الاكتمال أو الإصدار الرسمي**. الفارق بين الحالتين هو الأدلة، لا الكلام.
