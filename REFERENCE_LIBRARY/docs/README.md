# حزمة محراب النور — نقطة البداية

هذه الحزمة منظمة داخل مستودع Ya Rasool Allah ﷺ، وكل مواد المصدر نُسخت من Downloads دون حذف أو نقل أي ملف أصلي.

## ابدأ من هنا
**افتح واقرأ بالكامل:** [START_HERE_AGENT_PROMPT.md](./START_HERE_AGENT_PROMPT.md)

ثم ارجع إلى:
- `source-documents/QURAN_HIFZ_AND_SERVICE_SECTION_MASTER_DOC.md` — الوثيقة الأم الكاملة.
- `source-documents/MIHRAB_EXECUTION_ADDENDUM.md` — ملحق التنفيذ.
- `02_UI_REFERENCE_B01_B19.md` — ملخص خريطة الواجهات والتفاعلات.
- `03_AUDIO_SOURCES_FARES_ABBAD.md` — روابط فارس عباد والتضمين والصوت.
- `source-package/extracted/sql/` و`tests/` و`design-refs/` — الحزمة التنفيذية الأصلية كما هي.
- `references/originals/` — صور المستخدم الأصلية، مع `asset-manifest.json`.
- `reports/PREPARATION_REPORT.md` و`source-manifest.json` — سجل التحضير والبصمات.

## الهيكل
```
docs/mihrab-delivery/
├── README.md
├── START_HERE_AGENT_PROMPT.md
├── 02_UI_REFERENCE_B01_B19.md
├── 03_AUDIO_SOURCES_FARES_ABBAD.md
├── source-documents/
│   ├── QURAN_HIFZ_AND_SERVICE_SECTION_MASTER_DOC.md
│   └── MIHRAB_EXECUTION_ADDENDUM.md
├── source-package/
│   ├── mihrab-addendum.zip
│   └── extracted/
│       ├── sql/        # 000..004
│       ├── tests/      # PostgreSQL/RLS tests
│       └── design-refs/# SVG/PNG + build.py + contact sheet
├── references/originals/
│   ├── صور المستخدم الأصلية (19 مرجعًا)
│   ├── صور إضافية محفوظة (2)
│   └── asset-manifest.json
└── reports/
    ├── source-manifest.json
    └── PREPARATION_REPORT.md
```

**مهم:** صور المرجع لا تمثل واجهة نهائية جاهزة؛ هي مرجع تصميم يُعاد بناؤه بمكونات حقيقية. ملفات Downloads الأصلية ما زالت محفوظة في مكانها.
