# W8 — بدر (`badr-valley`) + أحد (`uhud-mountain`): ثروة حيوانية ومزرعة طينية

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 7** (5 في بدر عبر `scene.manifest.json`: `camel-single`، `horse-brown-standing`، `horse-chestnut`، `horse-piebald`، `horse-rearing`؛ 2 في أحد: `mud-house-arab`، `mud-house-square`) + توسيع `livingPropSchema` بخمسة أنواع.

## بدر — `badr-valley` (manifest-authored)
- المواضع النهائية بعد إعادة الاختيار على **قاع الوادي المستوي** (من مسح heightData الفعلي؛ slope 0.024–0.095):
  - `lp-badr-camel-single` (13, 6) · `lp-badr-horse-brown` (9, 14) · `lp-badr-horse-chestnut` (8, 38) · `lp-badr-horse-piebald` (-9, 38) · `lp-badr-horse-rearing` (-9, 47).
- **`badr-valley` × `mountain-terrain` → SKIPPED (مُوثق):** الأصل شبكة تضاريس 175م × 173م بارتفاع 26م (367,902 مثلثًا) على مشهد 180م؛ المحاولة الأولى (65,14) غطّت الوادي كله وصنعت سقفًا صخريًا يحجب السماء والمعالم (`w4-w11/rejected/badr-valley-occluded-by-mountain-terrain.png`). أُزيل من المانيفست/المخطط وأُضيف سبب مفصل في `pairStatus()`؛ تضاريس بدر الإجرائية (`authoredMountains`) تبقى المرجع. **`subjects.json` أُعيد توليده: 34 subject (0 حذف).**
- **RUNTIME VERIFIED:** Desktop living 10/10، GLB 10/10 HTTP 200، **5/5 أنصاب inFrame** (NDC y: 0.097 / 0.02 / -0.058 / -0.216 / -0.05)، بشر 22، حيوانات 36، draws 407، tris 666,795، fps 24.6، errors 0. Tablet: living 10/10، 10/10، draws 424، tris 546,973، fps 26.7، errors 0. Phone: living 10/10، 10/10، draws 313، tris 475,288، fps 30.0، errors 0.
- **لقطات:** `shots/badr-valley-desktop-lp-badr-{camel-single,horse-brown,horse-chestnut,horse-piebald,horse-rearing}.png` + 3 overview. (لا توجد لقطة `mountain-terrain` في اللقطات المقبولة — الأصل في `rejected/`.)

## أحد — `uhud-mountain`
- `lp-uhud-house-arab` (-52, 2, 50) yaw 0.6، `lp-uhud-house-square` (-42, 2, 52) yaw 0.9 — مزرعة طينية هادئة قرب نخيل السفح الغربي.
- **SKIPPED:** `uhud-mountain` × (`mountain-terrain`، `rugged-mountain`) — كتلة أُحد الإجرائية (78م) هي هوية المشهد.
- **RUNTIME VERIFIED:** Desktop living 6/6، GLB 6/6، 2/2 inFrame (NDC [0,-0.234]، [0,-0.405])، بشر 17، حيوانات 34، draws 149، tris 236,141، fps 29.6، errors 0. Tablet: 6/6، 6/6، draws 180، tris 193,729، fps 26.2، errors 0. Phone: 6/6، 6/6، draws 180، tris 193,729، fps 28.6، errors 0.
- **لقطات:** `shots/uhud-mountain-desktop-lp-uhud-house-{arab,square}.png` + 3 overview.

- **QA:** 7 مرشحات W8 ضمن 24 → 0 مخالفات. **ANIMATIONS:** 0 في GLB (static). **ملاحظة:** في خلفية أحد يظهر ظلّ كتلة أُحد الإجرائية البعيدة (من W1، ليست من W8).
