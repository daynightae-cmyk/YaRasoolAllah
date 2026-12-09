# استيعاب أصول المالك الخارجية في `main` — 2026-12-09
# Owner asset absorption into `main` — 2026-12-09

**القاعدة: أمر المالك — لا يُترك أصل فريد ذو قيمة خارج `main`، ولا يُرفع ما لا يفيد.**
**Rule: owner's directive — no unique asset of value stays outside `main`; nothing useless is uploaded.**

## 1. نقطة البداية (تم التحقق منها)
## Starting state (verified)

```
HEAD = main = origin/main = 0913b91b3e14d5d021ad99bd3de48f2efc190fb2
divergence = 0 / 0   ·   working tree clean   ·   branches: main only
```

قبل هذا السجل كانت كل الفروع والـworktrees والـstashes قد دُمجت/أُزيلت، ولم يتبقَّ خارج Git
إلا أربعة عناصر على قرص المالك. هذا السجل يوثّق مصير كل واحد منها.

## 2. الجرد والقرار
## Inventory and disposition

| # | العنصر | الحجم | القرار | السبب |
|---|---|---|---|---|
| 1 | `YRA_ULTIMATE_MULTIPLATFORM_PACK\YRA_REFERENCE_PACK` | 52 ملفًا · 71.59 MB | **مُستوعب بالكامل** | الحزمة المعتمدة (50 مرجعًا + manifest + توجيه المالك). كانت سلطة بصرية بلا وجود في الريبو |
| 2 | `YRA_INTERNAL_NVIDIA_EVAL` | 128 ملفًا · 2.57 MB | **مُستوعب نصيًا** (121 ملفًا) | سجل تقييم بصري حقيقي لكل جناح، صغير الحجم وموثّق بالـhashes |
| 3 | `KNOUX_MAX_YRA_IMMERSIVE_EXECUTION_20261122.md` | ~10 KB | **مستبعد** | بريف تنفيذي متجاوَز: يذكر `HEAD 7240346` و`origin/main 167e95b` كحالة راهنة، وكلاهما تاريخ قديم. محتواه التشغيلي استُبدل بتوجيه `START_HERE.md` وبسجلّات ما بعد 2026-11-22 |
| 4 | `reference_check (1).jpg` | 294 KB | **مستبعد** | ورقة تجميع (contact sheet) مصغّرة لنفس الـ50 مرجعًا؛ لا معلومة إضافية فوق الحزمة الأصلية |

## 3. ما تم استيعابه
## What was absorbed

### 3.1 حزمة المراجع المعتمدة (كاملة، حرفيًا)
### The approved reference pack (complete, verbatim)

الوجهة: `docs/prompts/OWNER_REFERENCE_PACK_20261120/`

- `01_PRIMARY_UI` (10) · `02_ENVIRONMENT_ART` (10) · `03_IMMERSIVE_SEERAH` (10) ·
  `04_ALTERNATIVE_REFERENCES` (20) · `manifest.json` · `START_HERE.md` · `PROVENANCE.md`
- 52 ملفًا · 71.59 MB · **0 تعديل** على أي صورة أو على `manifest.json`.

**لماذا كاملة رغم وجود 10 نسخ مكررة؟** ملفات `03_IMMERSIVE_SEERAH` موجودة فعلًا داخل
`docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/seerah/world-scenes/` بتطابق
بايتي. لكن استبعادها كان سيجعل الحزمة غير متسقة مع `manifest.json` ويكسر
`npm run verify:reference-pack` و`npm run build:worlds` على أي clone نظيف. التكرار (3.24 MB)
هو ثمن سلامة الحزمة، لا محتوى جديد.

### 3.2 سجلات التقييم البصري
### Visual evaluation records

الوجهة: `docs/evidence/NVIDIA_VISUAL_EVAL_20261124/`

- 121 ملفًا نصيًا (`.json` 61 · `.md` 30 · `.txt` 18 · `.svg` 12) · 0.57 MB.
- استُبعدت 7 صور `reference.jpg` لأن سجلاتها نفسها تقول
  `"rights": "INTERNAL_EVALUATION_ONLY"` و"not for publication" — والريبو عام.
  الـSHA-256 لكل صورة مولَّدة محفوظ داخل `metadata.json`/`status.json`، فالتحقق ممكن دون نشر.

## 4. تغييرات الكود المطلوبة للاستيعاب
## Code changes required by the absorption

| الملف | التغيير |
|---|---|
| `scripts/verify-reference-pack.mjs` | يفضّل الحزمة داخل الريبو (`docs/prompts/OWNER_REFERENCE_PACK_20261120`) ويسقط للمجلد الخارجي فقط لو غابت؛ رسالة الخطأ تحدّثت |
| `scripts/build-world-plates.mjs` | نفس قاعدة الأولوية، فإعادة توليد اللوحات تعمل من clone نظيف |

لم يُغيَّر أي مسار إنتاجي، ولا أي عقد بيانات، ولا أي سلوك runtime.

## 5. التحقق المنفَّذ
## Verification performed

```bash
node scripts/verify-reference-pack.mjs
# verify-reference-pack: pack sources 50/50 verified (0 missing, 0 mismatched)
# verify-reference-pack: production plates 20/20 verified (0 missing, 0 mismatched)
```

- فحص `manifest.json` عند النسخ: 50/50 مدخلًا يطابق SHA-256 المسجّل، 0 فشل.
- الملفات النصية للـeval نُسخت حرفيًا (121 من 128؛ الفرق هو الصور السبع المستبعدة).

## 6. الحد
## Evidence boundary

هذا السجل يثبت **أصالة البايتات ونقلها**، لا الملاءمة البصرية. لم تُجرَ مقارنة بصرية جديدة
على الحزمة في هذه الجلسة، ولا يُدَّعى تطابق بالبكسل. الصور المولَّدة في سجلات الـeval لم تُفحص
بصريًا هنا؛ عيوبها الموثقة مأخوذة من ملفات المراجعة نفسها.
