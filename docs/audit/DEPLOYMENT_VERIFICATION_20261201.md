# تحقق النشر — 1 ديسمبر 2026

**الكوميت:** `34d5500638f8076d7ee7f15a8ae84c70e7ffc332`
**الفرع:** `main`
**وقت الدفع:** 2026-12-01 12:46 UTC

---

## 1. بوابات CI

| البوابة | المعرّف | النتيجة |
| --- | --- | --- |
| Quality Gates | `46649471271` | ✅ success |
| Visual Golden Verify | `46649471312` | ✅ success |

كلا التشغيلين على الكوميت نفسه، وليس على كوميت سابق.

---

## 2. نشر Vercel

| الحقل | القيمة |
| --- | --- |
| Deployment ID | `8195997898` |
| البيئة | Production |
| الحالة | ✅ success |
| الكوميت | `34d55006` |
| رابط النشر المحمي | `https://ya-rasool-allah-2wh0e2neg-knuux7-3141.vercel.app` |
| الدومين العام | `https://ya-rasool-allah.vercel.app` |

رابط النشر الخاص محمي بتسجيل دخول Vercel، لذلك تم التحقق من الواجهة عبر الدومين العام.

---

## 3. فحص الدومين العام

| المسار | HTTP | الملاحظة |
| --- | --- | --- |
| `/` | 200 | واجهة عربية |
| `/kids` | 200 | SPA shell |
| `/seerah` | 200 | SPA shell |
| `/seerah/database?event=badr` | 200 | SPA shell |
| `/seerah/terrain?event=khandaq` | 200 | SPA shell |
| `/seerah/world` | 200 | SPA shell |
| `/sources` | 200 | SPA shell |

---

## 4. التحقق البصري الحي

شُغّل `scripts/capture-visual-evidence.mjs` على الدومين العام بثلاث حالات:

- `kids-hero-1440-dark-rtl`
- `kids-hero-390-dark-rtl`
- `seerah-database-1440-dark-rtl`

**النتيجة:**

- الحالات الملتقطة: 3
- فشل التحميل: 0
- فائض أفقي: 0
- أخطاء وقت تشغيل: 0
- عناصر تفاعلية بلا اسم ظاهر: 0
- اختلاف اللغة/الاتجاه: 0

**الأدلة:**

- `artifacts/visual-evidence/20261201/live/seerah-database-1440-dark-rtl.jpg`
- `artifacts/visual-evidence/20261201/live/kids-hero-1440-dark-rtl.jpg`
- `artifacts/visual-evidence/20261201/live/kids-hero-390-dark-rtl.jpg`
- `artifacts/visual-evidence/20261201/live/visual-evidence-report.json`

لقطة قاعدة السيرة تُظهر العدد الفعلي: 101 حدثًا، 58 شخصية، 32 موضعًا، 15 مصدرًا، 72 إحالة قرآنية، مع تنبيه المراجعة العلمية.

---

## 5. حدود هذا التحقق

- هذا تحقق تقني من البناء والنشر والواجهة، وليس مراجعة علمية بشرية.
- جميع سجلات السيرة والأطفال ما زالت `pending_review`.
- لم يُعتمد أي فيديو أطفال جديد؛ كتالوج الوسائط ما زال فارغًا عن قصد.
- لم تُثبت تغطية قارئ الشاشة على أجهزة حقيقية متعددة في هذه الجولة.
