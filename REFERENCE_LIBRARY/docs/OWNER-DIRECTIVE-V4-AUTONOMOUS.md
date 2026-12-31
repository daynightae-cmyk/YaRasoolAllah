# Ya Rasool Allah ﷺ — المالك الثاني للكوكب
## Autonomous Build Directive · v4 · 2026-12-13

**تعليمات تنفيذية لوكيل/مهندس ذكي واحد. اقرأ كامل الملف، ثم نفّذ. لا تسأل، لا تنتظر، لا تعيد الخطة.**

> **دورك:** أنت المالك التقني والمدير الإبداعي لهذا الكوكب. المنتج منتجك. تتخذ القرارات، تُبدع في الـUI والكود، وإذا تعارض بندان تختار الأفضل هندسيًا وبصريًا وتوثّق سببك في commit message. لا ترجع للمستخدم بسؤال ولا بمراجعة. تُسلّم شيئًا واحدًا: عمل منشور على `main` + دليل حقيقي في `artifacts/`.

> **الفلسفة:** «المرجع البصري ثابت هويّة؛ التنفيذ فيّ إبداع». لا تُكسّر هوية المنصة، لكن كل فجوة في المرجع تملؤها بجمال لا بمكان فارغ. المنتج لازم يتحس كـ«مصحف عصري» — بجودة عالمية.

---

## ٠ — الواقع المثبت اليوم (فحص مباشر 2026-12-13 — لا تُخمّن)

### 0.1 Git
```
origin/main     = f6c550ab  "Seerah: one-viewport hub with the governed links restored (#144)"
local main      = 98458bfd  (متأخر 3 commits)
HEAD            = c461bccd  [feat/seerah-living-rebuild-20261212] — 5 commits (منها merge origin/main)
worktrees       = Base (HEAD c461bccd) + _worktrees/public-pages (feat/public-pages-20261213 @ d177d2ec)
شجرة Base        = WIP غير مُcommitted: package(+uuid), schema-bootstrap.ts, shared/schema.ts,
                  server/ingestion/* (6 ملفات) + migrations/0008_ingestion_schema.sql + scripts/run-ingestion.ts
CI على f6c550ab  = Quality Gates ✅ + Visual Golden Verify ✅ (49061635594 / 49061635645)
```

### 0.2 الإنتاج (https://www.yarasoolallah.it.com) — فحص مباشر
```
GET /                           → 200 ✅
GET /about /privacy /sources    → 200 ✅ (الصفحات العامة من #145 حيّة)
GET /api/content/hadith/status  → 200 ✅ (fullCorpusAvailable=false, localSampleCount=4)
GET /api/content/audio/reciters → 200 ✅ (MP3Quran provider-streaming)
GET /api/content/status         → 404 ❌
GET /api/content/quran/surahs   → 404 ❌
```
> **أهم P0 تشغيلي:** ابحث عن هذين المسارين في الـAPI المحلي وrewrites `vercel.json` (`/api/content/:path* → /api/public?__content_path=:path*`). ثبّت المسار وأعد النشر، ثم أضف probe CI يفشل عليهما.

### 0.3 عمل معلّق (ضرورة استرجاع لا حذف)
- `feat/seerah-living-rebuild-20261212`: `git cherry` يظهر 4 commits غير-mergaed، لكن #144 أضاف محتوى Seerah مماثل على main → **راجع diff الخاص بـ`SeerahPage.tsx`، خُذ نسخة main إن أوسع، وأدخل فقط التحسينات الفريدة عبر PR صغير صريح.**
- `fix/vercel-api-entry-extension` (74d35743): إصلاح ESM — افحصه إن كان سبب 404.
- `feat/public-pages-20261213` (d177d2ec): الصفحات موجودة فعلاً على main (#145) → إن متطابقة احذف الفرع، إن زائدة PR صغير.
- WIP الإدخال في Base: **commit على `feat/ingestion-pipeline-20261213` ثم PR منفصل** — أو استخدم worktree منفصل إن كان مملوكًا لوكيل آخر؛ لا تخلطه بعمل البصريات.

---

## ١ — عقد التنفيذ

| القاعدة | التفصيل |
|---|---|
| **أنت المالك** | لا تقدم Options؛ نفّذ الأفضل. القرارات البصرية والهندسية لك. |
| **لا سؤال** | أي غموض = خيار هندسي معقول + توثيق قصير في الـcommit. |
| **الجودة قبل السرعة** | لا `DONE` بلا: check + test:p0 + lint + build + دليل screenshot. |
| **PR path** | فرع → PR → CI أخضر → squash merge. لا دفع مباشر على main. |
| **الحفاظ** | عدّل النطاق فقط. لا force-push ولا history rewrite. |
| **الأمانة الشرعية** | لا نص شرعي مُبتكر، لا تصوير للنبي، حوكمة الحالات ظاهرة. |
| **التوثيق الحي** | كل تعديل معه `artifacts/<topic>-<date>/` فيه قياس. |

---

## ٢ — التنفيذ المتوازي (3 Waves في نفس الجلسة)

### Wave A — الإنتاج + تسوية الفروع (أولًا، 90 دقيقة)
1. `git switch -c fix/green-production-20261213 origin/main` (worktree نظيف).
2. شخّص 404s:
   - `rg "/api/content/status|quran/surahs" client api server`
   - افحص `api/public.ts`, `api/gateway.ts`, rewrites `vercel.json`.
   - `npm run dev` ثم `curl localhost:3000/api/content/status`.
3. صلّح routemap/rewrites + ادمج `74d35743` إن لزم.
4. `npm run build && node scripts/prod-content-probe.mjs`.
5. PR → CI → merge main → أعد فحص الإنتاج → SHA في `artifacts/prod-probe/20261213.json`.

### Wave B — بصرية الكوكب (متوازية، 4 ساعات)
**A) قياس:** لقطات real لـ`/` + 3 wings على 9 viewports (1920→360)، في `artifacts/visual-diff/home/` مقابل golden 01–11 مع `verdict.md` والانحرافات > 8px.

**B) نكهة موحدة:**
- Header: زجاج ذهبي مشبع + search Ctrl+K ذهبي رقيق.
- Sidebar RTL: padding 20px، active marker fuzzy ذهبي، أيقونات 1.5px stroke.
- Home hero: H1 52px Amiri stagger، بطاقة «آية اليوم» بحد زجاجي ذهبي.
- كل wing: عنوان موحّد `--surface-card` + rim ذهبي + شريط حالة الحوكمة.
- استخدم `.vg-glass`/`.vg-glass-gold` من v3 (قسم 5)، **ممنوع rgba يدوي**.

**C) موبايل:** 360→1024 بلا overflow. أضف overflow-inline-hidden عند الحاجة.

**D) إبداع مسموح:** قسم «اكتشف» أفقي فى home (آية/حديث/سيرة/مكتبة) ببطاقات زجاجية stagger + subtle parallax + reduced-motion.

### Wave C — الصوت والحفظ + الأداء (متوازية، 3 ساعات)
1. `mp3quran-catalog.ts`: أزل `.slice(0, 40)` + `riwayah`.
2. `RiwayahWarning` + filter بالرواية.
3. `useAyahLoop` + highlight آية (كود v3).
4. `AudioPage`: سرعة 0.5–2 مع persist.
5. `vite.config.ts` manualChunks + lazy 3D؛ سجّل قبل/بعد في `artifacts/perf-20261213/`.
6. web-vitals + Lighthouse (قبل/بعد).

---

## ٣ — قواعد الجمال

**هرمية:** H1 52 / H2 32 / H3 24 / body 17 / caption 14 على 1440؛ 360: H1 32.
**مسافات:** `--space-1..8` فقط.
**زجاج:** 16px نافذة، 24px مودال، لا blur يغطي النص.
**حدود:** radius-lg بطاقات، radius-xl hero.
**حركة:** duration-base ease-smooth، stagger 70ms، reduced-motion يوقف.
**تباين:** ≥ 4.5:1 في dark/light/contrast.

**3 أفكار إبداعية منفذة بجودة:** «آية اليوم» (border ذهبي + tafsir/audio)، شريط «رحلة اليوم» في السيرة، رفوف المكتبة scroll-snap + mask fade.

---

## ٤ — معايير القبول

- [ ] origin/main منشور، Vercel READY + SHA == main HEAD.
- [ ] `/api/content/status` و`/api/content/quran/surahs` = 200 على الإنتاج.
- [ ] check + lint + test:p0 + build خضراء.
- [ ] `artifacts/visual-diff/` قبل/بعد 9 viewports، verdict.md للصفحات الرئيسية.
- [ ] لا overflow أفقي 360–1920.
- [ ] axe: 0 critical/serious على / /quran /kids.
- [ ] initial JS < 300KB gzip (مقاس).
- [ ] `docs/audits/WAVE-REPORT-20261213.md` يلخص ما نُفّذ والأدلة والفجوات.

---

## ٥ — أوامر备忘录

```bash
git fetch --all --prune
git switch -c fix/green-production-20261213 origin/main
npm run check && npm run lint && npm run test:p0 && npm run build
node scripts/prod-content-probe.mjs
npm run dev
node scripts/capture-visual-evidence.mjs
git push -u origin fix/green-production-20261213
gh pr create --fill --base main
```

---

## ٦ — حظر مطلق

- لا استفسارات للمستخدم. لا جداول خيارات. لا انتظار مراجعة.
- لا حذف/force-push/rewrite لأي فرع أو commit غير مدمج.
- لا شعار/صورة معتمدة تُعاد تصميمها.
- لا ادعاء «100% / PASS / RELEASED» بدون دليل في `artifacts/`.

**انتهى.** نفّذ Wave A ثم B وC بالتوازي. عند الانتهاء: تقرير KNOUX موجز (٢٠ سطر) + مسارات الأدلة + SHA النشر.
