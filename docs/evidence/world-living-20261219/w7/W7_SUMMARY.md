# W7 — درب الهجرة (`hijrah-road`): لا إضافات — `horse-trot` معزول

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 0 جديد** (مواضع W1 القائمة كما هي).
- **QUARANTINED:** `horse-trot` يبقى بلا أي placement (الأزواج الثلاثة `hijrah-road` / `hunayn-valley` / `tabuk-plain` تظهر quarantined في الجرد). العطل: ترويسة GLB تعلن 299,744 بايت مقابل 299,580 فعلية → `GLTFLoader` يرمي RangeError؛ لم يُرقَّع الملف ولم يُستبدل ولم يُخفَّف الفحص. قرار المالك (إعادة تصدير من المصدر / ترقيع 4 بايت + إعادة تثبيت SHA / عزل دائم) ما زال مفتوحًا.
- **إصلاح بيانات (ليس أصلًا):** اسم المعلم `lm-hijrah-quba` كان «م躲避 القبة» → صار **«مشارف قباء»** في `WorldSceneRegistry.ts` + `scripts/witness-eye/add-landmark-names.mjs` + `landmarkBible.generated.ts` (حقول النص فقط، الإحداثيات كما هي -10,2,-78).
- **RUNTIME:** لا بروب جديد لـ`hijrah-road` في W4–W11 (المشهد غير معدَّل في المواضع)؛ مرجع W1: `w1/shots/hijrah-road-*.png` + `w1/horse-trot-runtime-defect.json`. الجرد: 0 awaiting لهذا المشهد.
