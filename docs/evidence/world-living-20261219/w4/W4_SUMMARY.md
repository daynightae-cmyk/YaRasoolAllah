# W4 — سوق/معسكر مكة: حصان السوق `lp-fath-horse-brown`

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 1** (`horse-brown-standing`) + أصول W1/W2/W3 القائمة.
- **IMPLEMENTED:** `lp-fath-horse-brown` @ (12, 2, 21) yaw 0.7 في `WorldSceneRegistry.ts` (SCENE_MAKKAH_FATH) + إدراجه في `W4_PLACEMENT_IDS` (`scripts/world-assets.test.ts`).
- **QA:** `w4-w11/placement-qa.json` — 1 مرشح W4 ضمن 24، 0 مخالفات.
- **RUNTIME VERIFIED** (`w4-w11/scenes-probe.json`، مشهد `makkah-fath`):
  - Desktop 1440×900: living 19/19، failed 0، GLB فريد 13/13 HTTP 200، النصب `living-prop-lp-fath-horse-brown` موجود + داخل frustum (NDC [0,-0.185,0.989])، draws 291، tris 465,036، fps 29.6، errors 0.
  - Tablet 834×1112: living 19/19، 13/13، draws 297، tris 436,474، fps 27.8، errors 0.
  - Phone 390×844: living 19/19، 13/13، draws 266، tris 412,975، fps 28.6، errors 0.
  - حشد `GRAND_FATH` (W2): 900 على tier=balanced + 10 رايات سادة، و1640 في جلسة desktop-class المحاكاة (دليل W2 منفصل)؛ ambient بشر 47–48، حيوانات 36.
  - ANIMATIONS: 0 في GLB (static)؛ حركة الحشد ambient إجرائية من W2.
- **لقطات:** `w4-w11/shots/makkah-fath-desktop-lp-fath-horse-brown.png` + `makkah-fath-{desktop,tablet,phone}-overview.png`.
- **ملاحظة بصرية:** الحصان يقف على الأرض بجوار أكشاك السوق في الكادر؛ لا أسوار/أعلام جديدة أُضيفت في غير `makkah-fath`.
