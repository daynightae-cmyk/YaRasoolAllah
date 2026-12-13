# البرومبت الهندسي التوجيهي الشامل للمطور
## Ya Rasool Allah ﷺ — Visual Craft, Fidelity & Production Playbook

**الإصدار:** v3 · **التاريخ:** 2026-12-13 · **الفرع الأساسي:** `main` = `71dbc69c`

> اقرأ الملف كاملًا مرة، ثم اتبع المراحل بترتيبها. كل بند فيه:
> **(أ)** الهدف بدقة، **(ب)** النهج البصري/الهندسي، **(ج)** كود مرجعي قابل للنسخ، **(د)** معيار قبول (DoD) قابل للقياس.
> ممنوع أي `PASS`/`DONE` بدون دليل في `artifacts/`.

---

## 🜂 القسم الأول — عقد العمل والمبادئ الحاكمة

### 1.1 المبادئ العشرة غير القابلة للتفاوض

| # | المبدأ | التطبيق العملي |
|---|---|---|
| 1 | **الحالة الفعلية تعلو على التقارير** | كل ادعاء تاريخي غير قابل لإعادة الإثبات اليوم يُوسم `UNVERIFIED` — لا `PASS`. |
| 2 | **المرجع البصري ثابت، الإبداع داخله مفتوح** | المراجع المعتمدة 01–11 في `artifacts/visual-references/approved/` هي البصمة. داخل البصمة: إبداع كامل. |
| 3 | **لا ادعاء بصري بدون قياس** | كل لقطة قبل/بعد + overlay + قياس في `artifacts/`. |
| 4 | **الحوكمة الصادقة للحالات** | `available` / `review` / `blocked` / `unverified` تظهر في UI، لا تُخفى. |
| 5 | **القرآن والسيرة والحديث أمانة فقهية** | لا توليد/تخمين نص شرعي. المصدر يُسجَّل، والفراغ يُعلن. |
| 6 | **الأداء جزء من الجمال** | initial JS < 300KB gzip، لا إطار < 45fps على 768px. |
| 7 | **RTL أولًا** | كل مكوّن يُصمّم RTL أولًا ثم LTR، بلا استثناء. |
| 8 | **PR فقط، لا force-push** | دمج عبر PR مع CI أخضر (check + test:p0 + lint + validate:sources). |
| 9 | **إنقاذ العمل قبل الجديد** | الـWIP غير المدمج يُحفظ على فرع مسمّى قبل أي ميزة جديدة. |
| 10 | **التكوين قبل التزيين** | لا تُزيّن قسمًا قبل أن يكون هيكله ومحتواه صادقًا ومكتملًا. |

### 1.2 خريطة أدواتك الحقيقية (لا تخترع أدوات)

```
Design system   : client/src/visual-golden/visual-base.css   (tokens: obsidian/gold/parchment/contrast)
Shell           : client/src/visual-golden/components/shell/InstitutionShell.tsx
Routes          : client/src/App.tsx  (wouter, lazy)
القرآن          : client/src/visual-golden/pages/QuranPage.tsx  (~86KB)
الصوت            : server/mp3quran-catalog.ts  +  services/quran-recitation.ts
الحديث          : visual-golden/pages/HadithPage.tsx + server content routes
السيرة          : SeerahPage.tsx + SeerahWorldPage + SeerahTerrainStudio
المكتبة         : LibraryPage.tsx
الأطفال         : KidsPage.tsx (60KB) + KidsStoryGardenPage.tsx (3D)
مشكاة/نور       : NoorPage.tsx + NoorMediaTheatre (7 gates)
المراجع          : artifacts/visual-references/approved/01..11 *.png  (golden، لا تُعدّل)
الاختبارات        : scripts/*.test.ts  (test:p0) | visual: @axe-core/playwright + scripts/capture-visual-evidence.mjs
```

### 1.3 الـDesign tokens الرسمية (استهلكها، لا تُكرّرها)

```css
--surface-page:#020617;  --surface-raised:#0f1f33;  --surface-card:rgba(4,47,46,.62);
--surface-glass:rgba(255,255,255,.04);  --surface-modal:rgba(2,10,12,.97);
--text-primary:#fefdf8;  --text-secondary:#f5edd8;  --text-muted:#a8a29e;
--text-gold:#e8c547;  --text-emerald:#6ee7b7;
--accent-gold:#d4a017;  --accent-gold-soft:#f0d78c;  --accent-emerald:#10b981;  --accent-lapis:#3b82f6;
--shadow-panel:0 20px 60px -20px rgba(0,0,0,.55);  --shadow-gold:0 0 30px rgba(212,160,23,.14);
--state-available:#34d399;  --state-review:#fbbf24;  --state-blocked:#fb7185;
--ease-smooth:cubic-bezier(.23,1,.32,1);  --ease-deep:cubic-bezier(.16,1,.3,1);
--duration-fast:200ms;  --duration-base:450ms;  --duration-slow:700ms;
--font-display:"Amiri",serif;  --font-ui:"Cairo",sans-serif;  --font-reading:"Noto Naskh Arabic",serif;
--line-height-reading:2.15;
```

> ⚠️ **قاعدة الألوان:** الخريطة ثابتة (obsidian + gold + emerald + lapis). **لا تُضِف بنفسجيًا** — هذه هوية المنصة.

---

## 🜁 القسم الثاني — علم مطابقة المرجع البصري (Visual Fidelity Science)

قلب الوثيقة. اقرأه قبل لمس أي pixel.

### 2.1 كيف تقرأ المرجع قبل أن تكتب سطرًا

```
1. افتح الصورة بدقتها الأصلية (لا thumbnail) وقس الأبعاد w×h.
2. ارسم 12 عمودًا ذهنيًا (col-gap ≈ w × 0.0116) — أغلب تصميمات المنصة 12-col grid.
3. حدّد landmarks أفقية (y%): header / hero / body / footer.
4. حدّد landmarks رأسية (x%): sidebar / content / rail.
5. قِس 5 نقاط حرجة فقط: logo-size، title-font-size، card-radius، primary-card-x، CTA-y.
6. اكتبها في بطاقة قياس (2.2) — هذا عقدك مع المرجع.
```

### 2.2 بطاقة قياس المرجع (انسخها في تعليق أعلى المكوّن)

```tsx
/**
 * REF: 01_home_living_seerah.png  (golden, approved 2026-12-11)
 * Viewport measured: 1440 x 900
 * Landmarks:
 *   header height y = 0..68px  (--header-height)
 *   sidebar  width  = 280px     (--sidebar-width, RTL → right)
 *   hero starts    y = 92px, ends y ~ 470px
 *   primary grid   12-col, gap 16px, content max-w 1180px
 * Critical measures:
 *   logo block    ~ 56x56, at x(rtl)= right:24, y=6
 *   H1            Amiri, weight 700, font-size 52px, line-height 1.35
 *   primary card  radius 24px (--radius-xl), w ~ 380px
 *   CTA button    h 48px, radius 9999, gold gradient
 *   section gap   64px (--section-gap = 4rem)
 */
```

### 2.3 خمس تقنيات مطابقة ذهبية (مع كود)

#### أ) Overlay diff — تقيس الانحراف رقميًا

```ts
// scripts/visual-diff.mjs — قبل أي دمج، دقّق الانحراف بالبكسل
import { chromium } from 'playwright';
import sharp from 'sharp';

const REF = 'artifacts/visual-references/approved/01_home_living_seerah.png';
const OUT = 'artifacts/visual-diff/01';

export async function captureAndDiff(url, viewport) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const shot = await page.screenshot({ fullPage: false });
  const ref = await sharp(REF).resize(viewport.width, viewport.height).toBuffer();
  // difference blend
  await sharp(shot).composite([{ input: ref, blend: 'difference' }]).png().toFile(`${OUT}-diff.png`);
  // 50% alpha overlay للمراجعة البشرية
  await sharp(shot).composite([{ input: await sharp(ref).ensureAlpha(0.5).toBuffer(), blend: 'over' }])
    .png().toFile(`${OUT}-overlay.png`);
  await browser.close();
}
```

**معيار القبول:** `structural-diff` ≤ 3% pixels مختلفًا في المناطق غير النصية، وكل انحراف > 8px يُشرح في `verdict.md`.

#### ب) Grid overlay للفحص الحيوي

```tsx
// visual-golden/components/dev/GridOverlay.tsx — dev فقط
export function GridOverlay({ columns = 12 }: { columns?: number }) {
  if (!import.meta.env.DEV) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[9999] opacity-30"
      style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))`, gap: '16px', padding: '0 24px' }}>
      {Array.from({ length: columns }, (_, i) => (
        <div key={i} style={{ background: 'var(--accent-lapis-soft)' }} />
      ))}
    </div>
  );
}
```

#### ج) قياس typography من الصورة

```ts
// font-size ≈ (ارتفاع سطر المشط المرئي) / (line-height المتوقع من الـtokens)
// مثال: H1 مربّع مرئي ≈ 70px → font-size ≈ 52px عند line-height 1.35
```

#### د) قفل الهيكل (visual regression guard)

```ts
// scripts/visual-regression.test.ts — يعمل في CI بعد build
// قارن 11 صورة golden مقابل 11 route بلقطات حقيقية
// الاختلاف المسموح: 3% pixels → وإلّا fail باسم المرجع
```

#### هـ) قائمة viewport الإلزامية

```
1920 · 1440 · 1366 · 1024 · 768 · 430 · 390 · 375 · 360
```

لكل viewport: لقطة كاملة + لقطة أول شاشة + ارتفاع الصفحة في `verdict.json`. **إذا كان المرجع no-scroll** (home/kids) يُشترط `document.scrollHeight ≤ innerHeight` عند 1024+.

### 2.4 حين يكون الإبداع مسموحًا

- **المسموح:** microinteraction أخف، ظل أعمق، ترتيب داخلي للبطاقات، أيقونات أرقى، دخول عناصر بتسلسل، subtle parallax، لمسات ذهبية في الأوفرلايز.
- **الممنوع:** تغيير الـIA، حجم/مكان اللوجو، إعادة رسم الهيرو، لون أساسي غير موجود بالـtokens، زيادة عنصر لم يُعتمد.
- **قاعدة:** «الشكل المُعتمد هو الهيكل، وأنت تُبهر داخل الهيكل».

### 2.5 التقرير المطلوب لكل مرجع

```
artifacts/visual-diff/01/
  ├── ref.png              (المرجع المعتمد)
  ├── shot-1440.png        (الواقع)
  ├── overlay-1440.png     (ابق 50%)
  ├── diff-1440.png        (difference)
  ├── metrics.json         (heights, diff%, fps)
  └── verdict.md           (Apply/Reject + انحرافات > 8px بالأسباب)
```

**DoD:** `verdict.md` = apply مع `diff% ≤ 3` وأبعاد مطابقة، أو شرح مقنع للانحراف البصري المقصود.

---

## 🜃 القسم الثالث — المرحلة 0: السلامة والاسترجاع (قبل أي شيء بصري)

### 0.1 إنقاذ الـ10 ملفات الـstaged في worktree shell-unification

```bash
cd "K:/Knoux Projects/YaRasoolAllah/_worktrees/shell-unification"
git status --porcelain        # تأكّد 10 ملفات staged
git commit -m "wip(sources-library): preserve staged liberation work before shell merge"
git push -u origin feat/liberate-sources-library-anee-20261213
# ثم افتح PR صغير لهذا الفرع أو ادمجه ضمن رشّة واحدة بعد مراجعة بصرية
```

**DoD:** الفرع مدفوع ومعه commit مرئي على GitHub؛ لا يبقى staged بلا commit.

### 0.2 إصلاح HTTP 500 على /api/content/* في الإنتاج [P0]

```bash
# 1) افحص هل الإصلاح ESM موجود على الفرع
git log --oneline main..fix/vercel-api-entry-extension   # expect: 74d35743
git show fix/vercel-api-entry-extension:api/public.ts | head -40

# 2) هل الـPR #141 لمس api/gateway.ts أو api/public.ts؟
git log -p 71dbc69c -n 1 -- api/

# 3) محليًا: شغّل الـfunction منطقيًا
npx vercel dev --listen 3001
curl -sS http://localhost:3001/api/content/status
```

| السبب | الفحص | الحل |
|---|---|---|
| ESM entry بلا امتداد `.js` | Vercel log: `Cannot find module ...create-app` | دمج `fix/vercel-api-entry-extension` |
| DATABASE_URL/PG غائب أو خطأ | 500 فورًا قبل أي query | أضف env لـProduction في Vercel |
| SSL لـPG مع serverless | `self signed certificate` | `ssl:{rejectUnauthorized:false}` أو CA صحيح |
| cold start timeout | 504 لا 500 | refresh DB pool + maxDuration 60 |
| runtime خطأ | edge vs node | تأكد `runtime: nodejs20.x` |

```ts
// scripts/prod-content-probe.test.ts — smoke حقيقي، يفشل إذا 500
const BASE = process.env.PROD_BASE ?? 'https://www.yarasoolallah.it.com';
const routes = ['/api/content/status', '/api/content/quran/surahs', '/api/content/hadith/status'];
for (const r of routes) {
  const res = await fetch(BASE + r);
  if (res.status !== 200) throw new Error(`${r} → ${res.status} (expected 200)`);
}
```

**DoD:** الثلاثة 200 + JSON حقيقي + ملف probe في الريبو يعمل في CI، مع ذكر SHA النشر في `artifacts/prod-probe/`.

### 0.3 الأمان

```bash
git log -p --all -S "ghp_" -- '*.env*' '*.md' '*.json'   # ابحث PAT
git log -p --all -S "postgres://" | head -40               # أسرار DB
git check-ignore -v "كلمة مرور PostgreSQL.txt" || echo "NOT IGNORED — أضف ل.gitignore"
```

**DoD:** PAT مُدوّر؛ ملف كلمة المرور خارج المستودع؛ `.gitignore` يشمل الملفات الحسّاسة؛ دليل في `artifacts/security/`.

### 0.4 تسوية الفروع

```bash
git branch -d feat/institution-shell-20261212 feat/kids-yra08-noscroll-20261212
git push origin --delete feat/institution-shell-20261212 feat/kids-yra08-noscroll-20261212
git push origin recovery/visual-noscroll-20261211   # احتفظ به حتى مراجعة الـwip
# fix/*: rebase على main ثم PR
```

---

## 🜄 القسم الرابع — المرحلة 1: القرّاء والصوتيات (الدقة الفقهية والتقنية)

### 1.1 كتالوج قرّاء كامل + فلترة

```ts
// server/mp3quran-catalog.ts — إزالة cap + exposing riwayah
const reciters = parsed.reciters.map((r) => ({
  id: r.id, name: r.name, reading: r.moshaf.name,
  moshafId: r.moshaf.id, surahTotal: r.moshaf.surah_total,
  streamUrl: buildMp3QuranStreamUrl(r.moshaf.server, surah),
  riwayah: classifyRiwayah(r.moshaf.name),
}));
// .slice(0, 40) ← يُحذف تمامًا
```

```ts
function classifyRiwayah(n: string): 'hafs' | 'warsh' | 'qaloon' | 'other' {
  const s = n.toLowerCase();
  if (s.includes('ورش') || s.includes('warsh')) return 'warsh';
  if (s.includes('قالون') || s.includes('qaloon')) return 'qaloon';
  if (s.includes('حفص') || s.includes('hafs')) return 'hafs';
  return 'other';
}
```

**DoD:** endpoint يُرجع كل القرّاء + `riwayah`، وواجهة AudioPage تفلتر.

### 1.2 ردع فقهي: تحذير روایة ≠ نص

```tsx
// visual-golden/components/quran/RiwayahWarning.tsx
export function RiwayahWarning({ textR, audioR }: { textR: Riwayah; audioR: Riwayah }) {
  if (textR === audioR) return null;
  return (
    <div role="alert" className="rounded-lg border px-3 py-2"
      style={{ borderColor: 'var(--border-gold)', background: 'var(--bg-glass)', color: 'var(--text-secondary)' }}>
      تنبيه: نص المصحف «{label(textR)}» والصوت «{label(audioR)}» — قد تختلف الألفاظ.
    </div>
  );
}
```

**DoD:** لا تشغيل صوت مختلف الرواية فوق نص Hafs دون هذا التنبيه.

### 1.3 وضع الحفظ (Hifz Mode) — A-B Loop والكرار

```tsx
// visual-golden/components/quran/MemorizationPanel.tsx (منطق أساسي)
type Loop = { from: number; to: number; reps: number };

export function useAyahLoop(audioRef: React.RefObject<HTMLAudioElement>, loop: Loop | null, onAyah: (i: number) => void) {
  React.useEffect(() => {
    const a = audioRef.current; if (!a || !loop) return;
    let idx = loop.from;
    const onEnd = () => {
      if (idx < loop.to) { idx++; onAyah(idx); }
      else { idx = loop.from; onAyah(idx); }
    };
    a.addEventListener('ended', onEnd);
    return () => a.removeEventListener('ended', onEnd);
  }, [audioRef, loop]);
}
```

```css
.ayah--active {
  background: linear-gradient(90deg, transparent, rgba(212,160,23,.15) 20%, rgba(212,160,23,.15) 80%, transparent);
  border-inline-start: 3px solid var(--accent-gold);
  border-radius: var(--radius-sm);
  transition: background var(--duration-base) var(--ease-smooth);
}
.ayah--active mark { color: var(--text-gold); }
```

**DoD:** تشغيل آية-بآية من الملفات المتاحة + تكرار actionable + مؤشر visual + persist في `yra-hifz-sessions`.

### 1.4 Fallback تلقائي بين القرّاء

```ts
export async function playWithFallback(cands: Stream[]): Promise<void> {
  for (const [i, c] of cands.entries()) {
    try { await tryPlay(c.url); return; }
    catch (e) { if (i === cands.length - 1) throw e; }
  }
}
```

**DoD:** فشل بث قارئ يجرب 2-3 قرّاء، ومتى فشل الكل تظهر رسالة عربية صادقة.

### 1.5 سرعة موحّدة + offline (بعد حقوق)

```tsx
<input type="range" min={0.5} max={2} step={0.05}
  value={rate} onChange={(e) => setRate(Number(e.target.value))} />
// persist: localStorage 'yra-audio-rate'
```

**DoD (offline):** تشغيل سور محفوظة (Cache API) بدون نت + مؤشر «محفوظ» فقط بعد التنزيل الفعلي.

---

## 🜅 القسم الخامس — المرحلة 2: البصريات والإبداع (Glass Craft)

### 2.1 مبادئ الـGlass في هذه المنصة تحديدًا

1. **الزجاج طبقات:** خلفية النافذة → pane شبه شفاف → card مرتفع → overlay ذهبي.
2. **blur محسوب:** `blur(16px)` للنافذة، `blur(24px)` للمودال فقط.
3. **حدود ذهبية 1px دائمًا، وليس 2px عريض.**
4. **الإضاءة من شمال-عليا (LTR) ويمين-عليا (RTL)** — نفس المصدر لكن انعكاس الموقع.
5. **الأداء:** لا blur على عناصر متحركة (transition)، وتقليل blur عند prefers-reduced-motion.

### 2.2 الـGlass Utility الحقيقي (بلغة الـtokens الموجودة)

```css
.vg-glass {
  background: linear-gradient(160deg, rgba(255,255,255,.07), rgba(255,255,255,.02));
  backdrop-filter: blur(16px) saturate(1.35);
  -webkit-backdrop-filter: blur(16px) saturate(1.35);
  border: 1px solid var(--border-panel);
  box-shadow: var(--shadow-panel), inset 0 1px 0 rgba(255,255,255,.06);
}
.vg-glass-gold { position: relative; border-color: var(--border-gold); }
.vg-glass-gold::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; padding: 1px;
  background: linear-gradient(135deg, rgba(232,197,71,.55), transparent 35%, transparent 65%, rgba(232,197,71,.25));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}
.vg-sheen { position: relative; overflow: hidden; }
.vg-sheen::before {
  content:''; position:absolute; inset:0; pointer-events:none;
  background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.10) 46%, transparent 60%);
  transform: translateX(-120%);
  transition: transform var(--duration-slow) var(--ease-deep);
}
.vg-sheen:hover::before { transform: translateX(120%); }
@media (prefers-reduced-motion: reduce) {
  .vg-glass { backdrop-filter: none; }
  .vg-sheen::before { display: none; }
}
```

### 2.3 الشاشة الرئيسية: من «جيد» إلى «مذهل»

```tsx
const stagger = { hidden:{opacity:0, y:18}, show:{opacity:1, y:0} };
<motion.section variants={{visible:{transition:{staggerChildren: theme.reducedMotion?0:0.07}}}}>
  ...
// مقاسات مطلوبة (من بطاقة المرجع): H1 52px Amiri 700 · desc 17px Cairo · hero gap 40px · card radius 24
```

**DoD:** `verdict.md` = apply، ودوران hover يظهر على ≥ 80% من البطاقات، وكل حركة respect reduced-motion.

### 2.4 Checklist البصريات قبل الاعتماد

```text
[ ] كل نص ≥ 4.5:1 تباين في dark وlight وcontrast
[ ] لا عنصر يتجاوز viewport أفقيًا (RTL overflow موثّق)
[ ] focus-visible واضح بحدود var(--focus-ring) على كل interactive
[ ] الحالات الثلاث (available/review/blocked) ظاهرة حيثما ينطبق
[ ] لا صورة/وسائط مخترعة، لا شعار مُعاد رسمه
[ ] 9 viewports مأخوذة
[ ] fps >= 45 (rAF sample) لا ينهار في scroll
[ ] كل حركة لها reduced-motion
[ ] النص العربي يعرض بالخط الصحيح ولا يكسر الحروف
```

### 2.5 اللمسات الإبداعية المسموحة (أمثلة كود قصيرة)

```css
.section-divider {
  height: 34px;
  background:
    radial-gradient(ellipse at center, rgba(232,197,71,.35), transparent 70%) center/180px 20px no-repeat,
    linear-gradient(90deg, transparent, var(--border-gold), transparent) center/100% 1px no-repeat;
  opacity: .8;
}
```

```css
.chip[data-state="available"] { color: var(--state-available); box-shadow: inset 0 0 0 1px rgba(52,211,153,.35); }
.chip[data-state="review"]    { color: var(--state-review);    box-shadow: inset 0 0 0 1px rgba(251,191,36,.35); }
.chip[data-state="blocked"]   { color: var(--state-blocked);   box-shadow: inset 0 0 0 1px rgba(251,113,133,.35); }
```

```css
@supports (animation-timeline: scroll()) {
  .wing-aura { animation: aura linear both; animation-timeline: scroll(); }
  @keyframes aura { from { opacity: .2 } to { opacity: .55 } }
}
```

### 2.6 حرفية بلا تهويل (Micro-copy)

- لا «منصة متكاملة» بلا معيار — استبدلها بـ«محتوى محقق المصدر» إن تحقق.
- كل دعوى رقمية تحتاج واقعها: «4 عينات محلية» لا «آلاف Hypothesis».
- الردم بين الثقة النفسية والادعاء غير المسند هو هدف الجمال — لا العكس.

---

## 🜆 القسم السادس — المرحلة 3: الأداء والـShell والبناء

### 3.1 تقسيم الـBundle — الأرقام الحقيقية

**الآن:** chunk `review-gates` ≈ **805.61KB gzip**؛ three.js 0.187 في المسار المشترك.
**الهدف:** initial JS < 300KB gzip · three.js lazy فقط في مسارات 3D.

```ts
// vite.config.ts
build: {
  rollupOptions: {
    output: {
      manualChunks(id) {
        if (id.includes('node_modules/three')) return 'three';
        if (id.includes('node_modules/recharts')) return 'charts';
        if (id.includes('node_modules/framer-motion')) return 'motion';
        if (id.includes('node_modules/@radix-ui')) return 'radix';
      },
    },
  },
}
```

```tsx
// App.tsx — three.js لا يُستورد إلا في مكوّنات 3D
const SeerahTerrainStudio = lazy(() => import('@/visual-golden/pages/SeerahTerrainStudio'));
const SeerahWorldPage     = lazy(() => import('@/visual-golden/pages/SeerahWorldPage'));
```

**DoD:** سجّل قبل/بعد في `artifacts/perf-20261213/` (chunk names + gzip + lighthouse).

### 3.2 Web Vitals الحقيقي

```ts
import { onLCP, onINP, onCLS } from 'web-vitals';
onLCP((m) => console.debug('LCP', m.value));
onINP((m) => console.debug('INP', m.value));
onCLS((m) => console.debug('CLS', m.value));
```

**DoD:** LCP ≤ 2.5s (4G) · INP ≤ 200ms · CLS ≤ 0.1 · TBT ≤ 300ms. أرفق Lighthouse في `artifacts/`.

### 3.3 توحيد الـShell

```tsx
<Route path="/dashboard" component={VisualRoute(DashboardPage)} />  // أزل AppLayout
```

**DoD:** كل صفحات المنتج على InstitutionShell. `rg "AppLayout" client/src` = 0 استخدام.

### 3.4 حذف الـdead legacy

```bash
rg -l "pages/(HomePage|QuranPage|IslamicKnowledgePage|WomenInIslamPage|WhoIsMuhammadPage|PropheticDayPage|PrayerGuidePage|QiblaCompassPage)" client/src
# إن كان فقط تعريف الملف → حذفه + commit
```

**DoD:** تقليل 10 ملفات ميتة؛ CI أخضر.

---

## 🜇 القسم السابع — المرحلة 4: الموقع العام والعالمية

### 7.1 صفحات الموقع العام

```tsx
<Route path="/about" component={VisualRoute(AboutPage)} />
// /privacy /terms /contact — نفس النمط
```

```ts
export function pageMeta({ title, desc, path, image }: Seo) { /* title + description + og + canonical */ }
```

**DoD:** كل صفحة لها title/description/OG/canonical + `hreflang` ar/en/ur/fr + في Sitemap.

### 7.2 ترجمة المحتوى فعليًا

```ts
const t = useContentLocale();  // dict للـwing الحالي
<h1>{t.seerah.heroTitle}</h1>
```

**DoD:** الأجنحة الرئيسية (home / who-is-muhammad / quran chrome) لها en على الأقل، RTL/LTR سليم.

### 7.3 SEO Fabric

```tsx
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
  '@context': 'https://schema.org', '@type': 'WebSite',
  name: 'يا رسول الله ﷺ', url: 'https://www.yarasoolallah.it.com',
  potentialAction: { '@type': 'SearchAction', target: 'https://www.yarasoolallah.it.com/?q={query}' },
})}} />
```

**DoD:** Search Console يقرأ sitemap بلا خطأ؛ structured data valid.

---

## 🜈 القسم الثامن — المرحلة 5: المحتوى والصدق والاختبارات

### 8.1 فجوة الحديث (P0 صدق)

**الحالة المثبتة:** DB = 4 عينات مقابل فهرس عميل = 34,153.
**حلّان مقبولان:** (أ) وصل فهرس الحديث الكامل بالـAPI، أو (ب) وسم صريح `local-sample` في كل واجهة مع عدد معروف.

```tsx
<ContentHonestyBadge scope="local_sample" count={4} total={34153} />
```

### 8.2 مراجعة السيرة البشرية

```bash
npm run review:seerah   # 0/206 موقّعة حاليًا
```

**DoD:** خطة مراجعة موثّقة: من يراجع، معيار التوقيع، ملف sign-off، ولا ادعاء اكتمال قبل نسبة موثقة.

### 8.3 CI Gate الشامل

```yaml
- run: npm run check
- run: npm run lint
- run: npm run test:p0
- run: npm run validate:sources
- run: npm run build
- run: node scripts/prod-content-probe.mjs   # ضد staging+prod
- run: node scripts/visual-diff.mjs          # 11 golden vs routes
```

**DoD:** كل gates خضراء قبل أي merge.

---

## 🜉 القسم التاسع — بروتوكول القبول النهائي (Global/Production Ready)

| البند | المعيار القابل للقياس | الدليل |
|---|---|---|
| الإنتاج | /api/content/* كلها 200، READY، SHA نشر مؤكد، aliases صحيحة | `artifacts/prod-probe/` + Vercel |
| القرّاء | كتالوج كامل، فلترة، تزامن آية، حفظ، fallback | مقاسات + فيديو/لقطة |
| المرجع البصري | 11 route مع apply + diff ≤ 3% | `artifacts/visual-diff/*/verdict.md` |
| الأداء | initial JS < 300KB gzip، LCP ≤ 2.5s، fps ≥ 45 على 768 | `artifacts/perf-*` |
| RTL/LTR | 360..1920 بلا overflow | shot grid |
| الوصول | axe: 0 critical/serious | تقرير axe |
| الأمان | لا PAT مسرّب، ملف كلمة المرور خارج الريبو، HSTS، CORS سليم | `artifacts/security/` |
| الصدق | كل قسم غير مكتمل مُوسم صراحة، 0 ادعاء فارغ | مراجعة يدوية + badges |
| اللغة | ar/en/ur/fr متماسكة على المسارات العامة | فحص hreflang + dict |
| التوثيق | كل تمرير CI + version + dates في ledger | commit-history |

**في أي بند ناقص: الحالة = NO-GO وليست DONE.**

---

## 🜊 القسم العاشر — إيقاع العمل المقترح

```
Day 1: 0.1 rescue + 0.2 prod 500 diagnosis
Day 2: 0.2 fix + 0.3 security + 0.4 branches
Day 3: 1.1 catalog/filter + 1.2 riwayah warning
Day 4: 1.3 hifz + 1.4 fallback + 1.5 speed
Day 5: 2.1 glass utils + 2.2 home apply (verdict ≤3%)
Day 6: 3.1 split three/review-gates + 3.2 web vitals
Day 7: 3.3/3.4 shell + dead code + 4.x public pages
Day 8: SEO + i18n + content honesty
Day 9: visual regression + axe + prod probe CI
Day 10: جمع الأدلة النهائية + تقرير القبول
```

> كل يوم = PR + CI أخضر + لقطة/قياس في `artifacts/`. لا يوم بلا دليل.

---

## 🜋 القسم الحادي عشر — «نكهة عالمية»

ما يجعل المنتج عالمي المستوى هنا ليس الـpolish فقط، بل:

1. **الأمانة الفقهية الظاهرة** — مصدر كل آية/حديث/سيرة مع رقم/إصدار.
2. **الحوكمة المباشرة في الـUI** — state chips + «لم يُعتمد بعد» واضح.
3. **تزامن آية-بآية بصريًا** — مصحف ذكي يتحرك مع القراءة.
4. **وضع حفظ فائق الضبط** — عدّاد، A-B، تكرار.
5. **استيعاب 3D بذكاء** — عوالم السيرة/الأطلس مذهلة لكن لا تحمّل الفتح الرئيسي.
6. **RTL أولًا وليس مقلوبًا** — حركة وأيقونات ومسافات RTL-native.
7. **السرعة المنتظمة** — لا أنيميشن يقطع الفكرة ولا blur يقتل الأداء.
8. **مشاهد حيادية بلا تصوير النبي** — خطوط تجريدية ومهابة.

**هوية دائمة:** اسم/شعار/لون/خط ثابتة، وكل تحسّن يخدمها لا يستبدلها.

---

## الملحق ألف — قواعد كتابة الكود في هذا الريبو

```text
* TypeScript صارم، لا any جديد غير ضروري.
* React 18 + hooks؛ لا class components جديدة.
* المكونات في visual-golden/components/<wing>/NamingPascal.tsx
* CSS: module.css لكل مكون + --tokens من visual-base.css. لا raw hex في JSX.
* كل fetch عبر services/ لا داخل JSX.
* localStorage keys: `yra-...` منظمة، مع schema zod عند القراءة.
* اختبار لكل منطق حوكمة (script *.test.ts) مثل أنماط repo الحالي.
* Reduced-motion: كل motion check.
```

## الملحق ب — أوامر سريعة

```bash
npm run check               # tsc
npm run lint
npm run test:p0             # ~2000 اختبار
npm run validate:sources
npm run build
npm run dev
npm run capture:visual
npm run smoke:quran
npm run review:seerah
```

## الملحق ج — خريطة أدلة القبول

```
artifacts/
  visual-diff/<mode>/ref|shot|overlay|diff|metrics.json|verdict.md
  perf-20261213/{chunks-before.txt,chunks-after.txt,lighthouse.json,web-vitals.txt}
  prod-probe/{status.json,surahs.json,hadith.json,sha.txt}
  security/{pat-rotated.txt,env-audit.txt}
  accessibility/{axe-light.json,axe-dark.json}
```

---

**نهاية البرومبت v3.** أي تعديل يوثّق بإصدار جديد بتاريخه، ولا يُحذف سجل v2 من `MASTER-EXECUTION-PROMPT-20261213.md`.
