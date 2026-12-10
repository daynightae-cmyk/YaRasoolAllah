# P0-01b — ميزانية حزمة الدخول (`entry` chunk) على `/kids`

**التاريخ:** 2026-12-11 · **الفرع:** `main` · **الأساس قبل التغيير:** `bd8a7b713cce03e3d3da6e2f4c410aeb9386fed5`

## المشكلة المقيسة

`entry` chunk كان **380,187B gzip** (1,380,949B decoded) — فوق معيار **350KB gzip**،
وحده، قبل أي chunk آخر. السبب المقيس من sourcemap الحزمة: `three` يشغل
**748,290B** من أصل 1,323,377B من الحزمة (56%)، لأنه كان يُستورد statically عبر
`InstitutionShell → PlatformAssistant → AneesCompanion → Anees3D → three-runtime`.

## الإصلاح

1. `AneesCompanion.tsx` و`PlatformAssistant.tsx`: `Anees3D` صار `lazy()` مع
   `Suspense` fallback = `AneesMascot` (نفس الشخصية، والـfallback نفسه الذي
   يستخدمه `Anees3D` أصلًا عند غياب WebGL أو ضعف الجهاز).
2. `KidsWorldScene.tsx`: رفيق عالم الأطفال صار ترقية تدريجية — mascots ثنائي
   الأبعاد فورًا، و`Anees3D` يُحمَّل عند أول استخدام فعلي (click/focus) فقط.
   **لا** يُطلق الترقية من `pointerdown` لأن استبدال العنصر أثناء الضغط يلغي
   حدث `click` (تم قياسه: صفر click، صفر `yra:assistant-open`).

## القياس

الأمر (build حقيقي + Chromium headless + `performance.getEntriesByType('resource')`):

```powershell
npm run build
$env:CI="true"; $env:ALLOW_EPHEMERAL_PERSISTENCE="1"; $env:JWT_SECRET="<ephemeral>"; $env:NODE_ENV="production"
node dist/index.js
node scripts/measure-route-resources.mjs /kids http://127.0.0.1:3000 artifacts/production-audit-20261210/evidence/p0-01b-entry-chunk/kids-after.json
```

`gzip` لكل chunk يُحسب من الملف على القرص (`zlib` level 9) لأن Vercel يضغط
الأصول الثابتة؛ `decoded` هو ما يحلّله المتصفح.

| القياس | قبل | بعد | الحكم |
|---|---:|---:|---|
| `entry` chunk (gzip) | **380,187B** | **181,775B** | ✅ تحت 350KB |
| إجمالي JS على `/kids` (gzip) | **533,424B** | **335,200B** | ✅ تحت 350KB |
| إجمالي JS على `/kids` (decoded) | 1,890,740B | 1,120,682B | −40.7% |
| `three-runtime` chunk على `/kids` | داخل الـentry | **غير محمّل** | ✅ |
| `review-gates` على `/kids` | غير محمّل | غير محمّل | ✅ P0-01 ثابت |
| موارد الصفحة | 65 | 65 | — |
| زمن التحميل المحلي | 4,254ms | 3,467ms | محلي، غير حاسم |

الملفات: `kids-before.json` · `kids-after.json`.

## بوابات الجودة بعد التغيير

| البوابة | النتيجة |
|---|---|
| `npm run check` | exit 0 |
| `npm run lint` | exit 0 · 0 أخطاء · 1 تحذير سابق (`capture-library-parity.mjs:20`) |
| `npm run test:p0` | **1120 tests · 1120 pass · 0 fail** |
| `npm run build` | exit 0 |
| `npm run validate:sources` | PASS (21 sources · 13 rights · 0 cleared media) |

## سلوك أُعيد التحقق منه في المتصفح

- `/kids`: `[data-kids-anees]` ظاهر، يرسم mascot ثنائي الأبعاد، بلا canvas قبل التفاعل.
- نقرة على `[data-kids-anees]` ⇒ حدث `yra:assistant-open` + `#platform-assistant-panel`
  ظاهر (`role="dialog"` = 1) + الترقية إلى canvas بعد النقرة.
- `/`: رفيق الـshell موجود ويرسم canvas (الترقية تُحمَّل عند التركيب).
- صفر `pageerror` و`console.error` في المسارين.

## ما لم يتغير (حدود صادقة)

- `three-runtime` (195.86KB gzip) ما زال يُحمَّل على المسارات التي تعرض رفيق
  الـshell، لكنه صار chunk مستقلًا لا يحجب الدخول.
- القياس على build محلي مُقدَّم من `express.static` (بلا ضغط للـassets)؛ أرقام
  `gzip` محسوبة من ملفات `dist`، وهي ما يخدمه Vercel مضغوطًا.
- لم يُقَس LCP/FPS على جهاز متوسط في هذه الجلسة.
