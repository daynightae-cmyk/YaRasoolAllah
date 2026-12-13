# REFERENCE PROVENANCE — السجل الكامل للمراجع

**آخر تحديث:** 2026-12-11
**النطاق:** كل أصل بصري عُدّ في هذه الجلسة، مع أصله وحالته.

---

## 1. الجذور المفحوصة

| الجذر | الملفات | الدور |
|---|---|---|
| `artifacts/visual-references/approved/` | 11 | **golden المعتمد** |
| `artifacts/visual-references/candidates/` | 1 | مرشح Noor (غير معتمد) |
| `docs/prompts/OWNER_REFERENCE_PACK_20261120/` | 50 | حزمة المالك (مصدر REF-11) |
| `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/` | 91 إدخالًا / 30 صورة أرشيف | مراجع قديمة/تعليمات |
| `K:\New Folder\` | 116 (67 فريدًا) | أرشيف المالك الإضافي |
| `K:\Knoux Projects\YaRasoolAllah\YRA_REFERENCE_PACK\` | 52 | حزمة المراجع الأحدث |
| `D:\Temp\opencode\yra\rar\` | 43 (30 SHA فريدًا) | أصل RAR |
| `.qoder-input-images/` | 1 | مرفق المالك الأخير |
| `artifacts/reference-registry.json` | 30 | 20 golden + 10 reference-only |
| `references/00_MASTER_INDEX/` | 223 صفًا | الجرد الموحّد |

## 2. الجرد الموحّد

- **223 أصلًا** إجمالًا.
- **129 SHA-256 فريدًا**.
- **71 مجموعة تكرار**.
- الملفات:
  - `ASSET_INVENTORY.csv` — كل أصل بمصدره ودوره.
  - `SHA256_MANIFEST.csv` — hash/bytes/dims.
  - `EXACT_DUPLICATES.csv` — مجموعات التطابق.
  - `REFERENCE_MANIFEST.csv` — 129 سجلًا قانونيًا (canonical + aliases).
  - `SECTION_REFERENCE_MAPPING.csv` — 13 صفًا يربط القسم بالمرجع والحالة.

## 3. approved 01–10

- مطابقة **بايت-ببايت** لنسخ RAR و`K:\New Folder`.
- SHA-256 الكامل في `references/00_MASTER_INDEX/SHA256_MANIFEST.csv`.
- لا يوجد أي أصل مولّد يحلّ محلها.

## 4. approved 11 — قصة كاملة

| البند | القيمة |
|---|---|
| SHA | `C600E1F6D92D889EBDE91FC4DCE4A3CE0FD61F496B437DF879443B7C82CB78D4` |
| Bytes | 2,355,967 |
| Dims | 1672×941 |
| المصدر البصري | `OWNER_REFERENCE_PACK_20261120/01_PRIMARY_UI/08_children.png` |
| SHA المصدر | `354FFDC291F61F389D2CB7473F101EB570C225F4EF5C868624E54D5A7E195A2F` |
| الفرق | إعادة ترميز/ضغط؛ downscaled MAD = 0.0 |
| RAR | لا يوجد تطابق |
| الحالة | معتمد تاريخي؛ **ليس هدف `/kids` الحالي** |

## 5. YRA 08 — المرجع الحاكم الجديد

| البند | القيمة |
|---|---|
| المسار | `YRA_ULTIMATE_MULTIPLATFORM_PACK/YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` |
| SHA | `D4A335439E23B26F24B83219D67EA4FEED7EE6E289A732260C459AD4DCE259DF` |
| Bytes | 4,055,125 |
| Dims | 1672×941 |
| النسخة المرفقة | `.qoder-input-images/d4a33543….png` — byte-identical |
| دليل الاختيار | تصدير B، الدور 3: «اريد هوه هي المرجع تماما» |
| الفرق عن REF-11 | downscaled MAD = 76.03 |
| الحالة | **P0 target** لـ`/kids` |

## 6. قواعد الاستخدام

1. لا يُستبدل golden معتمد بصورة مولّدة.
2. لا يُحذف مرجع قديم عند تغيّر التوجيه؛ يُوسم `historical`.
3. كل نسخة جديدة يجب أن تحمل SHA وتاريخ مصدر ودليل قرار.
4. الصور المرفقة في المحادثات تُحفظ في المستودع أو في أرشيف موثق قبل الاعتماد.
5. المرشح `04_noor_media_theatre.png` يبقى `candidate`، لا `approved`.
6. أي تعارض بين مرجعين يُحال إلى المالك؛ لا يُحسم بالذوق.

## 7. ملفات مساندة

- `docs/prompts/OWNER_REFERENCE_PACK_20261120/manifest.json`
- `docs/prompts/OWNER_REFERENCE_PACK_20261120/PROVENANCE.md`
- `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/REFERENCE_MANIFEST.json`
- `artifacts/reference-registry.json`
- `K:\New Folder\00_REFERENCE_MANIFEST.csv`
- `K:\New Folder\00_REFERENCE_CATALOG_AR.md`
