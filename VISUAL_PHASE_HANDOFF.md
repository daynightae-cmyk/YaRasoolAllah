# VISUAL_PHASE_HANDOFF — تسليم المرحلة البصرية

- **التاريخ:** 2026-12-19
- **الحالة:** G1 معتمد من المالك برسالة «انطلق بالابداع البصري» بعد تقرير `G1 READY`.
- **القاعدة:** لا يبدأ أي تعديل بصري قبل فحص Preview الحقيقي والتقاط Before Evidence. كل وحدة تُسلَّم عبر دورة GitHub كاملة.

## 1. الـ SHA المعتمد و Git status

- **`origin/main` = `main` المحلي = `git ls-remote origin refs/heads/main` = `b1bd95b9302aa5bc0c9a212475c1b7637db4023f`.**
- `HEAD` على `main` بنفس الـ SHA.
- `git status --short`: `?? artifacts/preview/` فقط (محفوظ، غير مودع، انظر §10).
- لا عمل غير محفوظ في الشجرة، ولا تعارضات.

## 2. الفروع والـ PRs والـ Worktrees

- **PRs:** 181 إجمالًا — 174 MERGED، 7 CLOSED، **0 OPEN**.
  - #180 MERGED (`ba549e9e`): استعادة `e21f8105` + إصلاح الـ tour.
  - #181 MERGED (`b1bd95b9`): استعادة 3 PNG فريدة من فرع recovery.
  - #179 CLOSED كـ `SUPERSEDED_BY_MAIN` (`artifacts/prod-smoke.mjs` موجود في main بنفس الـ blob).
- **الفروع:** 59 محليًا + 61 على origin — كلها مصنّفة في `D:\YRA-Audit-20261219\yra-branch-classification-20261219.csv`؛ **لا عمل فريد غير مدمج**.
- **Worktrees:** اثنان — `Base` (main) و`_worktrees/main-verification-20261213` @ `642ea30f` (نظيف، محفوظ، لا عمل فريد).
- **Stashes:** لا يوجد.
- **مجلد التدقيق الخارجي:** `D:\YRA-Audit-20261219\` (ledger + blockers + GLB inventory + نسخة artifacts/preview).

## 3. Preview و GLB Viewer وطريقة التشغيل

| الخدمة | العنوان | العملية |
|--------|---------|---------|
| Preview (dev server) | `http://127.0.0.1:3205` | PID 9304 — `tsx server/index.ts` (لا يُوقَف) |
| GLB Viewer | `http://127.0.0.1:3198` | PID 9584 — `scripts/witness-eye/asset-viewer-server.mjs` (لا يُوقَف) |
| Production | `https://www.yarasoolallah.it.com/` | Vercel (200 على `/`, `/api/health`, `/api/content/status`) |

```bash
# تشغيل التطوير (نفس أسلوب Preview الحالي)
npm install
npm run dev          # NODE_ENV=development tsx server/index.ts — المنفذ من env PORT

# بناء الإنتاج (ينشئ dist/ — لا يُشغَّل أثناء استخدام Preview لـ dist الحالي)
npm run build        # vite build && esbuild server/index.ts ... --outdir=dist
npm start            # NODE_ENV=production node dist/index.js

# بناء معزول لا يلمس dist (الأسلوب المعتمد في المرحلة 0)
npx vite build --outDir '<abs>/dist-verify/public' --emptyOutDir false
npx esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir '<abs>/dist-verify'
```

## 4. Before Evidence (Screenshots مؤرخة)

- **الموقع:** `docs/evidence/site-visuals-20261219/before/` + `before-manifest.json` (24 لقطة: 14 صفحة Desktop + 5 صفحات Desktop/Tablet/Phone).
- **العالم الحي:** `docs/evidence/world-living-20261219/before/` (badr-valley وdesert-camp على Desktop مع telemetry).
- الالتقاط من Preview الحقيقي `http://127.0.0.1:3205` بـ Chrome/SwiftShader، `locale=ar`، `timezone=Asia/Riyadh`، `colorScheme=dark`.
- المرجع لكل لقطة: route + viewport + bytes + SHA-256 + console errors داخل الـ manifest.

## 5. جميع الـ Routes المكتشفة (63 من `client/src/App.tsx`)

```
/access /login / /home
/who-is-muhammad /who-is-muhammad/:chapter /character
/sunnah /hadith /sources
/prophetic-day /24-hours /daily-verse /daily /daily-reminders
/library /library/work/:workId /digital-library /books
/quran /tafsir /quran-audio /audio
/bab-alsamaa-settings /basirah /islamic-ai-management /al-mufti-al-mubeen
/seerah /seerah/database /seerah/terrain /seerah/universe /seerah/world /seerah/aws
/relationships /atlas /prayer-guide
/islamic-knowledge /five-pillars /women-in-islam
/kids /kids/library /quran-kids /prophets-kids /seerah-kids /games-kids
/creative-kids /values-kids /sounds-kids /rewards-kids /children-tv
/noor /media-theater /media-review /ai-assistant
/calendar /digital-tasbih /qibla-compass
/about /privacy /terms /contact /dashboard /content-management
```

## 6. مشاهد Seerah الخمسة عشر

`makkah-dwellings` · `makkah-lanes` · `makkah-fath` · `hira-cave` · `hijrah-road` · `madinah-walk` · `madinah-closing` · `desert-camp` · `badr-valley` · `uhud-mountain` · `khandaq-trench` · `khaybar-oasis` · `hunayn-valley` · `tabuk-plain` · `arafat-plain`

- السجل: `client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts`.
- المراسي الجغرافية (WGS84 تقريبية): `client/src/visual-golden/universe/scene-geo.ts` — `desert-camp`/`hijrah-road`/`hunayn-valley` بلا مرساة (لا ادعاء إحداثيات).
- الـ universe shell: `/seerah/universe?universe=1&scene=<id>&view=entry&diag=1`.

## 7. جرد GLB

- **على القرص:** 155 ملف GLB، **101 SHA-256 فريد**.
- **مسجل في `manifest.json`/`ledger.json`:** 98 ملفًا (70 SHA فريد) يمثل **35 أصلًا مسجلًا**.
- **غير مسجل:** 57 ملفًا (31 SHA فريد) — التفصيل في `D:\YRA-Audit-20261219\yra-glb-inventory-20261219.csv`.
- **GLB-048** = `tripo_pbr_model_3865b36c-a233-4ba1-90a9-87e3bde6db2f.glb` — **مقطوع/تالف** (المعلن 85,662,272 بايت مقابل 1,940,936 فعلية؛ BIN chunk ناقص)؛ `visualFailed`؛ محجور في `24_TECHNICAL_QUARANTINE` ولا يُشحن؛ يحتاج إعادة تصدير.
- المصادر: `K:\New folder (5)` (54 ملفًا)، `_world-experience-staging\` (04/05/06/11/16/18/24/25)، `_data-staging\11_3D_WORLD_ASSETS\HISTORICAL_PROPS\khronos-lantern-ccby4`، `client\public\assets\3d\living-world\` (37)، `client\public\assets\3d\seerah\` (2)، `living-world\incoming` (27).

## 8. ملكية الملفات

### Agent A — LIVING SEERAH / 3D WORLD

```
client/src/visual-golden/components/seerah/world/**
client/src/visual-golden/components/seerah/TerrainTheatre3D.tsx
client/src/visual-golden/components/seerah/GhazawatEnvironment.tsx
client/src/visual-golden/data/living-atlas.ts
client/src/visual-golden/services/seerah-terrain.ts
client/public/assets/3d/living-world/**
client/public/assets/3d/living-world/manifest.json
assets/ledger.json
scripts/witness-eye/**
scripts/world-assets.test.ts
scripts/world-asset-ledger.test.ts
scripts/seerah-ambient-governance.test.ts
scripts/witness-eye-world.test.ts
```

### Agent B — FULL WEBSITE / VISUAL EXPERIENCE

بقية `client/src/**` خارج مسارات Agent A (Home، Shell، Header/Footer، الصفحات والأجنحة، المكتبة، القرآن/الحديث واجهةً فقط، الأطفال، CSS/Design System، Responsive، Loader/Transitions/Icons، الأطلس/المصادر/البحث، Micro-interactions، UI Tests).
**ممنوع إعادة هيكلة الموقع أو تبديل معماريته.**

### Commander / Integration Lead (هذه الجلسة)

`package.json`، `package-lock.json`، الـ Router المركزي (`client/src/App.tsx`)، `vite.config.ts`، `tsconfig.json`، إعدادات الاختبارات المشتركة، ملفات Build، إعدادات CI، وأي ملف يتداخل بين الوكيلين. القائد وحده ينفّذ Git/PR/CI/Merge والتحقق من Remote SHA.

## 9. الاختبارات المتاحة

| الأمر | الغرض |
|-------|-------|
| `npm run check` (`tsc`) | typecheck |
| `npm run lint` | eslint |
| `npm run test:witness-eye` | عالم السيرة + ambient governance |
| `npm run test:seerah:manifest` | scene manifest |
| `npm run test:seerah:universe` | universe shell + P02 |
| `npm run test:seerah:render-quality` | render quality |
| `npm run test:seerah:crowd` | crowd bench harness |
| `npm run validate:assets` | asset ledger (35 سجلًا) |
| `npx tsx --test scripts/world-assets.test.ts scripts/world-asset-ledger.test.ts` | أصول العالم |
| `npx tsx --test scripts/seerah-universe-tour.test.mjs scripts/seerah-universe-p02.test.ts` | tour/P02 (36 اختبارًا) |
| `npm run verify:seerah:tour` | tour حتمي مرتين + مقارنة |
| `npm run bench:seerah` | benchmark (قياس فقط) |
| `npm run test:p0` | حزمة P0 الشاملة للموقع |
| `npm run capture:visual` / `smoke:*` | أدلة بصرية ودخان |

## 10. العيوب المعروفة

1. **GLB-048 تالف** — محجور؛ يحتاج إعادة تصدير (B-07).
2. **57 ملف GLB (31 SHA) غير مسجلة** — جردها جاهز؛ دمجها في W1 (B-08).
3. **`artifacts/preview/` (105.96 MB، 101 ملف) untracked** — محفوظ خارجيًا في `D:\YRA-Audit-20261219\artifacts-preview-backup\`؛ قرار الإيداع/التجاهل للمالك (B-09).
4. **تحذير حجم chunk** في build: `review-gates-*.js` ≈ 10.5 MB — يُعالج ضمن الأداء (W11) دون كسر الوظائف.
5. **خطأ AudioContext عابر محليًا** في headless Chrome على هذا الجهاز (B-06) — لا يظهر في CI.
6. **`npm run build` على Windows** قد يتعثر في `emptyOutDir` أثناء استخدام Preview لـ `dist` — استخدم البناء المعزول (§3) (B-05).
7. **قيود قديمة في قرارات الأصول** (`REJECTED_HUMAN_*`، `HOLD_TECH_*`) في `docs/evidence/witness-eye-20261216/asset-audit/decision-summary.json` — إزالتها/استبدالها ضمن W2 مع حارس «لا تصوير للنبي ﷺ».

## 11. ترتيب الوحدات ومعايير القبول

| # | الوحدة | المالك | معيار القبول |
|---|--------|--------|--------------|
| V0 | هذا التسليم + Before Evidence | القائد | هذا الملف + evidence manifests مدمجة في `origin/main` |
| U0 | Design Tokens + Motion System + Loading + Transitions + Icons | B (+Router للقائد) | tokens/motion موحدة، loading «طريق الهجرة»، انتقالات وأيقونات متسقة، لا regression في test:p0/a11y |
| W1 | GLB Inventory Integration + Manifest/Ledger + LOD + ظهور الأصول | A | أصول صالحة مسجلة بـ SHA-256، LOD، ظهور مُثبت بلقطات لكل مشهد مُدمج |
| W2 | إزالة القيود القديمة + استبدال الاختبارات + حارس النبي ﷺ | A | لا `REJECTED_*` قديمة تعيق الأصول المصرح بها؛ حارس يمنع أي تصوير/رمزية للنبي ﷺ |
| W3–W10 | مشاهد العالم (مكة، المدينة، الغزوات…) | A | كل مشهد عالم مكتمل (بيئة + population + معالم + صوت) مع أدلة |
| U1–U7 | الصفحات والأجنحة (الرئيسية، المكتبة، الأرشيف، القرآن، الحديث، الأطفال، الأطلس…) | B | إبداع بصري داخل البنية الحالية + responsive + أدلة before/after |
| W11 | الصوت والأداء و WebGL hardening | A | 3 طبقات صوت لكل مشهد، أداء مقبول على SwiftShader/hardware |
| F | التحقق الشامل والتقرير النهائي | القائد | كل الأدلة والاختبارات والتقرير النهائي |

**القواعد الحاكمة لكل وحدة:**
- لا تصوير أو تمثيل أو رمزية للنبي محمد ﷺ بأي شكل (الحارس الوحيد المطلق).
- سلامة المحتوى: لا تعديل نصوص قرآن/حديث/مصادر؛ الواجهة فقط.
- لا إعادة تنفيذ شيء يعمل؛ البناء على الموجود.
- Responsive (Desktop/Tablet/Phone) + لا console errors + لا failed requests في الأدلة.

## 12. طريقة التسليم المتتابع إلى GitHub

لكل وحدة، وبترتيب إلزامي:

```
IMPLEMENT → TEST → COMMIT → PUSH → PR → CI (quality + verify [+ tour عند لمس مساراته])
→ MERGE → git fetch origin → مقارنة local main / origin/main / ls-remote
→ التحقق من المحتوى داخل origin/main → تسجيل الأدلة والـ SHA → NEXT UNIT
```

- فرع تسليم مؤقت لكل وحدة (`visual/<unit>-20261219`) — الفروع أدوات نقل، والوجهة النهائية `origin/main`.
- لا تبدأ وحدة جديدة مع CI فاشل أو دمج غير مكتمل أو SHA غير مُثبت أو شجرة غير نظيفة.
- تُسجَّل الأدلة في `docs/evidence/site-visuals-20261219/` (الموقع) و`docs/evidence/world-living-20261219/` (العالم).
- لا تُوقَف العمليتان PID 9304 (Preview) وPID 9584 (GLB Viewer).

## 13. المراجع الإلزامية للقراءة قبل التنفيذ

```
docs/architecture/seerah-living-engineering.md
docs/production-readiness/3D_ASSET_INTEGRATION_CONTRACT.md
docs/production-readiness/3D_WORLDS_AND_ART_FEASIBILITY.md
docs/production-readiness/FULL_PLATFORM_VISUAL_AUDIT.md
docs/production-readiness/MASTER_EXECUTION_LEDGER.md
docs/production-readiness/VISUAL_REFERENCE_PARITY_AUDIT.md
docs/prompts/WITNESS_EYE_FINAL_AGENT_PROMPT_20261216.md
docs/prompts/WITNESS_EYE_LIVING_SEERAH_WORLD_20261216.md
docs/prompts/WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC_20261216.md
docs/prompts/WITNESS_EYE_SCENE_PRODUCTION_BIBLE_20261216.md
docs/prompts/WITNESS_EYE_AUDIO_ANIMATION_BIBLE_20261216.md
docs/prompts/WITNESS_EYE_ASSET_POPULATION_MATRIX_20261216.csv
docs/evidence/witness-eye-20261216/ · docs/evidence/witness-eye-20261218/ · docs/seerah-universe/evidence/
docs/prompts/OWNER_REFERENCE_PACK_20261120/ · docs/prompts/NVIDIA_VISUAL_FACTORY_20261124/
artifacts/preview/ · artifacts/visual-evidence/ · artifacts/visual-parity/
```
