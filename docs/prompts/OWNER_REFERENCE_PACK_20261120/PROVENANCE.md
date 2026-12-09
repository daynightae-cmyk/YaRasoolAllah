# حزمة المراجع المعتمدة — النسخة الكانونية داخل الريبو
# Owner reference pack — canonical in-repository copy

**الحالة: نسخة حرفية (byte-for-byte) من الحزمة المعتمدة، متحققة 50/50 ضد `manifest.json`.**
**Status: verbatim import of the approved pack, 50/50 entries verified against `manifest.json`.**

## 1. لماذا هذه النسخة موجودة
## Why this copy exists

بأمر المالك الصريح (2026-12-09): لا يُترك أي أصل فريد ذي قيمة خارج `main`. قبل هذا الاستيراد كانت الحزمة موجودة فقط على جهاز المالك:

```
K:\Knoux Projects\YaRasoolAllah\YRA_ULTIMATE_MULTIPLATFORM_PACK\YRA_REFERENCE_PACK
```

وكانت عواقب ذلك:

- أي clone جديد للريبو العام لا يملك سلطة بصرية ولا يستطيع التحقق من الـhashes.
- `npm run verify:reference-pack` و`npm run build:worlds` لا يعملان إلا على جهاز فيه المجلد الخارجي.
- لوحات `client/public/visual-golden/art/worlds/*.webp` تشير إلى مصادر لا وجود لها في الريبو.

لذلك تم استيراد الحزمة كاملة كما هي (بما فيها `manifest.json` و`START_HERE.md`) داخل `docs/prompts/OWNER_REFERENCE_PACK_20261120/`. النسخة الخارجية على القرص أصبحت **زائدة** وليست مصدرًا.

## 2. المحتوى
## Contents

| المجلد | ملفات | ملاحظة |
|---|---|---|
| `01_PRIMARY_UI` | 10 | سلطة التركيب: التخطيط، الهرمية، التيبوغرافيا، موضع الفن، التنقل |
| `02_ENVIRONMENT_ART` | 10 | أعمال بيئية معمارية نظيفة — مصدر لوحات `*.webp` |
| `03_IMMERSIVE_SEERAH` | 10 | مراجع مشاهد السيرة — مصدر لوحات `seerah/*.webp` |
| `04_ALTERNATIVE_REFERENCES` | 20 | نسخ سابقة أقل دقة للمقارنة والتوسع الإبداعي |
| `manifest.json` | 1 | سلطة الأصالة: 50 مدخلًا مع SHA-256 لكل ملف |
| `START_HERE.md` | 1 | توجيه المالك الأصلي (2026-11-20) |

الإجمالي: **52 ملفًا · 71.59 MB**.

## 3. التحقق
## Verification

```bash
npm run verify:reference-pack
```

النتيجة المسجلة عند الاستيراد (2026-12-09):

```
verify-reference-pack: pack sources 50/50 verified (0 missing, 0 mismatched)
verify-reference-pack: production plates 20/20 verified (0 missing, 0 mismatched)
```

- `scripts/verify-reference-pack.mjs` يفضّل هذه النسخة تلقائيًا، ويسقط إلى المجلد الخارجي فقط لو غابت.
- `scripts/build-world-plates.mjs` يستخدم نفس القاعدة، فإعادة توليد اللوحات تعمل من clone نظيف (مع `ffmpeg` + libwebp).
- `manifest.json` بلا تعديل: أي تغيير في أي صورة يُفشل البوابة.

## 4. ما هذه الصور وما ليست
## What these images are and are not

- **ليست** أصول تشغيل (runtime assets): لا تُضمَّن لقطة واجهة كاملة كواجهة، ولا تُستخدم كخلفية بديلة عن مكوّنات React/CSS/3D حقيقية.
- **ليست** توثيقًا أثريًا أو تاريخيًا: النِسب والاقتباسات والصور والمباني والمسارات توضيحية.
- **لا تجسيد** للنبي ﷺ ولا لأصحابه، ولا رموز طائفية — وهذا قيد منتج قائم، والحزمة لا تخرقه.
- `Base/attached_assets` (يونيو 2025) يبقى مرجعًا تاريخيًا متجاوَزًا وممنوعًا كسلطة بصرية.

## 5. ملاحظة التكرار المقصود
## Deliberate duplication note

ملفات `03_IMMERSIVE_SEERAH` العشرة موجودة أصلًا — بتطابق بايتي — داخل
`docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/seerah/world-scenes/`
بأسماء تحمل لاحقة hash. أُبقيت هنا أيضًا (3.24 MB) لأن استبعادها يجعل الحزمة غير متسقة مع
`manifest.json`، ويكسر `verify` و`build:worlds` من أي clone نظيف. التكرار هنا شرط سلامة،
وليس أصلًا جديدًا.

## 6. الحد
## Evidence boundary

التحقق يثبت تطابق البايتات، لا الملاءمة البصرية. لم تُجرَ مقارنة بصرية جديدة في هذه الجلسة،
ولا يُدَّعى أي «تطابق بالبكسل».
