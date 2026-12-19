# W10 — درب الصحراء ومعسكر القوافل (`desert-camp`): جمل الرحلة

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 1** (`camel-single`) + 18 أصلًا قائمًا في المشهد.
- **IMPLEMENTED:** `lp-camp-camel-single` @ (36, 2, 32) yaw 2.2 في `SCENE_DESERT_CAMP` (`WorldSceneRegistry.ts`).
- **QA:** 1 مرشح W10 ضمن 24 → 0 مخالفات.
- **RUNTIME VERIFIED** (`w4-w11/scenes-probe.json`، `desert-camp`):
  - Desktop: living 19/19، failed 0، GLB فريد 17/17 HTTP 200، النصب inFrame (NDC [0,-0.036,0.988])، بشر 38، حيوانات 35 (12 جمل + 23 أخرى)، draws 228، tris 477,448، fps 28.7، errors 0.
  - Tablet: living 19/19، 17/17، draws 191، tris 464,805، fps 28.6، errors 0.
  - Phone: living 19/19، 17/17، draws 186، tris 403,003، fps 29.5، errors 0.
  - ANIMATIONS: 0 في GLB (static).
- **لقطات:** `shots/desert-camp-desktop-lp-camp-camel-single.png` + 3 overview.
