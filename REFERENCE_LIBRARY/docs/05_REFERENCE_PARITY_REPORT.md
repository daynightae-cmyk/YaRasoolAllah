# 05 — REFERENCE PARITY REPORT
## المراجع المعتمدة، البروفينانس، والمطابقة البصرية

**التاريخ:** 2026-12-11
**الحزمة:** `artifacts/visual-references/approved/` (11 ملفًا، 1672×941)
**الجرد الكامل:** `references/00_MASTER_INDEX/ASSET_INVENTORY.csv` (223 أصلًا،
129 SHA فريدًا، 71 مجموعة تكرار)
**ملف المطابقة:** `artifacts/visual-parity-main-20261211/report.json`

---

## 1. البروفينانس — من أين جاء كل golden؟

| Golden | SHA-256 (مختصر) | المصدر | الحكم |
|---|---|---|---|
| 01_home_living_seerah | `037F0094…F88949` | RAR + `K:\New Folder` + owner pack | **byte-identical** |
| 02_sources_archive | في `SHA256_MANIFEST.csv` | RAR + owner archive | **byte-identical** |
| 03_quran_chamber | في المانيفست | RAR + owner archive | **byte-identical** |
| 04_hadith_hall | في المانيفست | RAR + owner archive | **byte-identical** |
| 05_seerah_madinah | في المانيفست | RAR + owner archive | **byte-identical** |
| 06_seerah_hijrah | في المانيفست | RAR + owner archive | **byte-identical** |
| 07_seerah_ghazawat | في المانيفست | RAR + owner archive | **byte-identical** |
| 08_interactive_atlas | في المانيفست | RAR + owner archive | **byte-identical** |
| 09_seerah_timeline | في المانيفست | RAR + owner archive | **byte-identical** |
| 10_seerah_personalities | في المانيفست | RAR + owner archive | **byte-identical** |
| 11_children_interactive_portal | `C600E1F6…CB78D4` | OWNER_PACK `01_PRIMARY_UI/08_children.png` (`354FFDC2…195A2F`) | **مطابق بصريًا (downscaled MAD 0.0)، ليس byte-identical** |

**RAR:** 43 ملفًا مستخرجًا إلى `D:\Temp\opencode\yra\rar`، 30 SHA فريدًا.
**`K:\New Folder`:** 116 ملفًا / 67 فريدًا، مع
`00_REFERENCE_MANIFEST.csv` و`00_REFERENCE_CATALOG_AR.md`.

## 2. تعارض الأطفال — الحسم

| النسخة | SHA-256 | الحجم | الوصف | الحالة |
|---|---|---|---|---|
| `artifacts/visual-references/approved/11_…png` | `C600E1F6…` | 2,355,967B | بوابة عائلية هادئة | معتمد تاريخي |
| `docs/prompts/OWNER_REFERENCE_PACK_20261120/01_PRIMARY_UI/08_children.png` | `354FFDC2…` | 3,345,496B | نفس المشهد بصريًا (MAD 0.0) | مصدر REF-11 |
| `YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` | `D4A33543…` | 4,055,125B | عالم أطفال vivid/gamified | **مرجع المالك الأحدث** |
| `.qoder-input-images/d4a33543….png` | `D4A33543…` | 4,055,125B | نسخة مرفقة محفوظة | **byte-identical لـYRA 08** |

**قرار المالك (2026-12-11، حرفي):**
> «اريد هوه هي المرجع تماما وكل قسم ليس لها سكرول … المرجع يكون مثلا صوره القسم
> ابكلامل باقي محتوي القسم داخل البلوك»

**الأثر:**

- `/kids` يستهدف **YRA 08** وليس REF-11.
- REF-11 يبقى في المكتبة كسجل معتمد تاريخي، ولا يُحذف.
- الفرق البصري كبير: downscaled MAD = **76.03** بين REF-11 وYRA 08.
- أي تنفيذ لا يستخدم YRA 08 حرفيًا هو انحراف عن توجيه المالك.

## 3. منهج قياس المطابقة (واعٍ بحدوده)

```
source: artifacts/preview/before-* (main 6654aa3b, 2026-12-11 05:54–05:58)
viewport: 1672×941
method: 160×90 downscale → mean absolute diff → similarity = 100 - MAD%
        + histogram intersection (16 bins)
```

هذا **ليس** pixel diff، ولا SSIM، ولا match للعناصر. هو مقياس «كثافة/لون/
تكوين عام». لذلك:

- لا يُستخدم لإعلان PASS.
- لا يُستخدم لنفي تطابق حقيقي.
- يجب استبداله بـ: matched crops + overlay + structural checks + verdict 0–100
  لكل قسم، مع حالات تفاعل حقيقية.

## 4. نتائج main الحالية

| # | القسم | Route | Similarity | Hist | ملاحظة الصدق |
|---|---|---|---|---|---|
| 01 | Home | `/` | 81.1 | 0.861 | bodyH 3080 → scroll |
| 02 | Sources | `/sources` | 76.2 | 0.424 | bodyH 941؛ WIP بلا سكرول |
| 03 | Quran | `/quran` | 74.1 | — | 114/6236 |
| 04 | Hadith | `/hadith` | 75.7 | — | **اللقطة حالة خطأ** → غير صالحة |
| 05 | Madinah | `/seerah?chapter=madinah` | 75.0 | — | لا verdict |
| 06 | Hijrah | `/seerah/world?…hijrah` | **68.4** | — | الأدنى؛ فرق تكوين |
| 07 | Ghazawat | `/seerah?chapter=ghazawat` | 78.5 | — | bodyH 6047 → scroll |
| 08 | Atlas | `/atlas` | 72.3 | — | لا verdict |
| 09 | Timeline | `/seerah` (state) | 73.2 | — | route/state غير مميز |
| 10 | Personalities | `/relationships` | 69.7 | — | bodyH 1320 → scroll |
| 11 | Kids | `/kids` | 86.9 | — | **لقطة تحميل/خطأ** → غير صالحة |

**Verdicts موثقة:** 5 فقط تاريخيًا (hadith/kids/library/quran/sources)،
وليست 90/100. لا يوجد أي قسم حالته `PASS` بمطابقة pixel.

## 5. WIP البصري المحفوظ

| اللقطة | الحالة |
|---|---|
| `after-11-kids.png` | قريب من REF-11 (البوابة العائلية) — **لم يعد الهدف** بعد D-08 |
| `home-final-01-home.png` | knowledge gateway مستقل — **ليس** golden 01 |
| sources/library no-scroll | ينفّذ التوجيه، لكن يحتاج مراجعة بصرية واعتمادًا |
| shell nav | تعديلات محفوظة على الفرع |

## 6. الفجوة المطلوبة

لكل قسم:

1. اختيار المرجع الصحيح (YRA 08 للأطفال، golden المعتمد للبقية).
2. لقطة runtime حقيقية بحالة نهائية (لا skeleton/error).
3. side-by-side + overlay + diff + crops للمناطق الحساسة (هيرو/شريط/بطاقات).
4. verdict مكتوب: ما طابق، ما اختلف، الدرجة، والحالة.
5. إعادة القياس على 9 viewports × RTL/LTR × dark/light × reduced-motion.

## 7. الخلاصة

- **المراجع موجودة ومحفوظة ومثبتة.** لا «فقدان هوية».
- **المطابقة الحالية أولية**، وليست دليل اكتمال.
- **مرجع الأطفال تغيّر رسميًا**؛ التنفيذ القديم يجب أن يُستبدل، لا أن يُدافع عنه.
