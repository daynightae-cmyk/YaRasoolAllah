# W9 — الخندق (`khandaq-trench`): حي المدينة خلف الخندق

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 2** (`mud-house-arab`، `mud-house-square`) + **5 هياكل `structures`**.
- **IMPLEMENTED:**
  - هياكل (جهة المدينة/الضفة الغربية، خارج مجرى الخندق وحائطه): (-31,-18,yaw -0.25,6×3.1×7.5)، (-40,-13,-0.4,5.5×3.0×6.5)، (-40,-23,-0.3,7×3.3×8,courtyard)، (-48,-30,-0.2,6×3.0×7.5)، (-51,-20,-0.5,6×3.2×7).
  - GLB: `lp-khandaq-house-arab` (-31,2,-5) yaw 0.5، `lp-khandaq-house-square` (-20,2,-15) yaw 0.8 — على الضفة الغربية حيث التضاريس مستوية بعيدًا عن مجرى الخندق (كان المرشح الأول داخل حائط المجرى فأُعيد اختياره).
- **QA:** 7 مرشحات W9 ضمن 24 → 0 مخالفات (`w4-w11/placement-qa.json`).
- **RUNTIME VERIFIED** (`w4-w11/scenes-probe.json`، `khandaq-trench`):
  - Desktop: living 5/5، GLB 5/5 HTTP 200، 2/2 inFrame (NDC [0,-0.192]، [0,-0.114])، بشر 48، حيوانات 22، draws 108، tris 109,561، fps 29.7، errors 0.
  - Tablet: living 5/5، 5/5، draws 152، tris 107,929، fps 23.5، errors 0.
  - Phone: living 5/5، 5/5، draws 142، tris 106,353، fps 29.8، errors 0.
  - ANIMATIONS: 0 في GLB (static).
- **لقطات:** `shots/khandaq-trench-desktop-lp-khandaq-house-{arab,square}.png` + 3 overview (المشهد ليلي).
