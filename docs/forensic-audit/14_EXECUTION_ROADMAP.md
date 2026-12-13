# 14 — EXECUTION ROADMAP
## من الحالة الحالية إلى منتج مكتمل بأدلة

**التاريخ:** 2026-12-11
**القاعدة:** كل بند له معيار قبول قابل للقياس، ودليل مطلوب، ولا يُغلق بالكلام.
**الترتيب:** P0 يمنع الادعاء/الإطلاق، P1 يمنع الجودة، P2 تحسين، P3 صيانة.

---

## P0 — إغلاق الحقيقة والهوية

### P0-01 — `/kids` على مرجع YRA 08

**المطلوب:**

1. اعتماد `YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` كسطح القسم كاملًا.
2. إعادة بناء التكوين: البوابات/البطاقات/الميداليات داخل بلوكات المرجع.
3. منع scroll الصفحة؛ أي محتوى إضافي داخل panels/overlays.
4. الإبقاء على الألعاب الثلاث والوسائط الحقيقية؛ لا لوحات وصف فارغة.
5. لقطات 1672×941 + 1440×900 + 390×844، RTL، before/after/overlay.

**معيار القبول:** `scrollHeight - clientHeight <= 1` على المقاسات الثلاثة؛
وجود كل عناصر المرجع؛ لا أزرار بلا نتيجة؛ verdict مكتوب.
**الدليل:** `artifacts/visual-parity/…/kids/` + verdict.md.
**الاعتماد:** قرار المالك D-08 (محسوم).

### P0-02 — no-scroll شامل

**المطلوب:** إصلاح `/` (3080px)، `/seerah?chapter=ghazawat` (6047px)،
`/relationships` (1320px)، ثم فحص كل route.
**معيار القبول:** `scrollHeight <= clientHeight + 1` لكل route في 1440×900،
390×844، 360×800 (مع استثناءات موثقة للقراءة الطويلة مثل المصحف/الكتب).
**ملاحظة:** صفحات القراءة (Quran/Library reader) يجوز أن تسكرول داخليًا داخل
حاوية، لا الصفحة كلها.

### P0-03 — صدق الحديث

**المطلوب:** أحد مسارين:

- **A:** استيراد corpus كامل إلى DB مع حقوق ومراجعة، ثم search حقيقي.
- **B:** الإبقاء على local-only مع وسم صريح في كل شاشة: «بحث محلي في 4 عينات
  تطويرية» وإخفاء أي إيحاء ببحث كامل.

**معيار القبول:** لا استجابة `[]` تُفسَّر كخطأ؛ `fullCorpusAvailable` يطابق
الواقع؛ اختبار يمنع عرض عدد أكبر من المتاح.
**الدليل:** API probes + UI screenshots + test.

### P0-04 — توقيع السيرة

**المطلوب:** عملية مراجعة بشرية مؤهلة لـ206 سجلًا، أو خفض الادعاء إلى
«مسودة غير موقّعة» في كل سطح.
**معيار القبول:** عدّاد موقّع/غير موقّع يظهر؛ لا كلمة «موثق» بلا توقيع.
**الدليل:** `review:seerah` output + شاشة الإفصاح.

### P0-05 — حقوق الوسائط

**المطلوب:** 0 أصل معروض بلا سجل حقوق؛ إما clearance موثق أو إخفاء.
**معيار القبول:** `mediaAssetRegistry` يعكس الواقع؛ لا `0 cleared` مع عرض.
**الدليل:** `validate:sources` + screenshots.

### P0-06 — تدوير الأسرار

**المطلوب:** إبطال PAT التاريخي، تدوير أي توكن مشتبه، فحص تاريخ Git.
**معيار القبول:** `gh auth status` نظيف؛ تقرير فحص بلا قيم سرية؛ لا أسرار في
أي artifact.
**الدليل:** تقرير redacted + تاريخ التدوير.

---

## P1 — إغلاق الجودة

### P1-01 — إثبات النشر

الحصول على Vercel token/project.json، ثم:
`vercel inspect <deployment>` + source SHA + aliases + READY.
**معيار القبول:** deployment SHA = HEAD المطلوب، alias الإنتاج يشير إليه.
**حتى ذلك:** كل ادعاء نشر = `BLOCKED_VERIFICATION`.

### P1-02 — Parity pipeline حقيقي

سكربت واحد ينتج لكل route: reference/before/after/side-by-side/overlay/diff/
crops + verdict 0–100. لا يعتمد على اللقطات القديمة.
**معيار القبول:** 11 قسمًا（+ Library/Daily/Audio عند اعتماد مراجعها）لها
verdict، وحالات الخطأ مستبعدة.

### P1-03 — Responsive matrix

9 مقاسات × ar/en × dark/light × reduced-motion + axe.
**معيار القبول:** تقرير overflow/scroll/axe لكل route؛ لا FAIL غير مفسر.

### P1-04 — استقرار المكتبة/DB

تحقيق 503 المتقطع: pool، timeout، upstream، cold start.
**معيار القبول:** 20 استدعاء متتاليًا بلا 5xx، أو root cause موثق مع mitigation.

### P1-05 — الأداء

Lighthouse mobile+desktop لـ`/`, `/kids`, `/quran`, `/library`؛ قياس transfer
فعلي لـ`review-gates`.
**معيار القبول:** baseline محفوظ + ميزانية واضحة + خطة split.

### P1-06 — أمان الرؤوس والحدود

CSP مُختبر، frame-ancestors، Permissions-Policy، Referrer-Policy، وrate limit
موزع أو توثيق حد Vercel.
**معيار القبول:** رؤوس تظهر في الإنتاج ولا تكسر YouTube/WebGL/IIIF.

### P1-07 — دورة الهوية

register → login → passkey → restart → persistence → logout مع DB معزولة.
**معيار القبول:** تقرير خطوة/خطوة بلا أسرار.

---

## P2 — تعميق المنتج

| البند | المطلوب | القبول |
|---|---|---|
| P2-01 Library | حالة توفر صادقة لكل عمل + قارئ للنصوص المسموحة | لا كتاب فارغ |
| P2-02 IIIF | مزود بديل/كاش manifests + حدود واضحة | manifest 200 أو رسالة صادقة |
| P2-03 Audio | streaming MP3Quran + إفصاح الحقوق | لا rehost |
| P2-04 Noor | اعتماد مرجع أو رفض موثق | قرار مالك |
| P2-05 Daily/Audio refs | مراجع معتمدة + parity | verdict |
| P2-06 Desktop/Android | build + smoke | artifacts |
| P2-07 Branch protection | strict + enforce_admins | قرار مالك |

## P3 — صيانة

- إزالة worktree المؤقت `D:\Temp\opencode\yra\wt-recovery`.
- أرشفة untracked evidence وفق سياسة المالك.
- تنظيف warnings (MANIFEST).
- توحيد أسماء ملفات التدقيق القديمة/الجديدة دون حذف.

---

## ترتيب التنفيذ المقترح

1. P0-06 (أمان) — لا ينتظر تصميمًا.
2. P0-01 (kids) — القرار محسوم.
3. P0-02 (no-scroll) — يمتد على نفس العمل.
4. P0-03 + P0-04 + P0-05 (صدق المحتوى).
5. P1-01/P1-02/P1-03 (إثبات ونشر وقياس).
6. P1-04…P1-07.
7. P2 ثم P3.

## قاعدة الإغلاق

لا يُوسم أي بند DONE إلا بـ:

- commit SHA,
- أمر الاختبار ونتيجته,
- مسار الدليل (لقطة/تقرير/JSON),
- حالة CI/deployment إن انطبق,
- وما تبقى غير مثبت.
