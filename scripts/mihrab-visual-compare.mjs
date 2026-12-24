/**
 * scripts/mihrab-visual-compare.mjs — objective reference-vs-app comparison.
 *
 *   node scripts/mihrab-visual-compare.mjs [--branch B05] [--no-capture]
 *
 * For each branch it renders the live route at the owner-reference size
 * (1672×941), captures the screenshot, then inside the browser canvas:
 *  - downscales both images to 160×90 and computes pixel similarity
 *    (1 − mean |Δ| / 255 across RGB),
 *  - computes a windowed SSIM over the luminance channel (8×8 windows),
 *  - compares the top-5 dominant colours.
 * It writes a side-by-side and a 50% overlay image to artifacts/mihrab/compare/
 * and a JSON report. The numbers are honest measurements — never a claim.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.YRA_BASE || "http://127.0.0.1:3039").replace(/\/$/, "");
// Large comparison images go to the E: drive when set (the D: drive that hosts
// the artifacts junction can be full); the small JSON report stays in artifacts.
const OUT = process.env.YRA_COMPARE_OUT || "E:/yra-compare";
const REPORT_DIR = "artifacts/mihrab/compare";
mkdirSync(OUT, { recursive: true });
mkdirSync(REPORT_DIR, { recursive: true });

const REF_DIR = "docs/mihrab-delivery/references/originals";

const PAIRS = [
  { branch: "HUB", route: "/mihrab", ref: "واجهة القسم.webp" },
  { branch: "B01", route: "/mihrab/hifz", ref: "محراب الحفظ_ جلسة النور اليومية.png" },
  { branch: "B04", route: "/mihrab/hifz/atlas", ref: "أطلس المتشابهات القرآنية الفاخر.png" },
  { branch: "B05", route: "/mihrab/hifz/tajweed", ref: "واجهة معمل التجويد الفاخرة.png" },
  { branch: "B06", route: "/mihrab/hifz/meaning", ref: "لوحة خريطة المعنى القرآنية.png" },
  { branch: "B07", route: "/mihrab/hifz/khatma", ref: "لوحة فلك الختمة القرآنية.png" },
  { branch: "B08", route: "/mihrab/hifz/circle", ref: "لوحة حلقة العائلة والمعلّم.png" },
  { branch: "B09", route: "/mihrab/fortress/shield", ref: "لوحة درع النور اليومية.png" },
  { branch: "B10", route: "/mihrab/fortress/ruqyah", ref: "لوحة الوعي بالرقية الشرعية الإسلاميّة.png" },
  { branch: "B11", route: "/mihrab/service/times", ref: "لوحة مواقيت الصلاة والقبلة الإسلامية.png" },
  { branch: "B12", route: "/mihrab/service/prayer", ref: "لوحة طريق الصلاة التعليمية الإسلامية.png" },
  { branch: "B13", route: "/mihrab/service/calendar", ref: "لوحة رفيق الصيام والتقويم الهجري.png" },
  { branch: "B14", route: "/mihrab/service/zakat", ref: "لوحة ميزان الزكاة الإسلامية.png" },
  { branch: "B15", route: "/mihrab/service/library", ref: "مكتبة الموثوق الإسلامية الفاخرة.png" },
  { branch: "B16", route: "/mihrab/fortress/night", ref: "مصباح الليل_ نوم وسكينة.png" },
  { branch: "B17", route: "/mihrab/service/accessibility", ref: "لوحة مصحف للجميع بإتاحة وكرامة.png" },
  { branch: "B18", route: "/mihrab/service/begin", ref: "لوحة بداية الطريق الإسلامية التعليمية.png" },
  { branch: "B19", route: "/mihrab/service/cards", ref: "لوحة بطاقات النور الإسلامية.png" },
];

const argBranch = process.argv.includes("--branch") ? process.argv[process.argv.indexOf("--branch") + 1] : null;
const skipCapture = process.argv.includes("--no-capture");
const pairs = argBranch ? PAIRS.filter((pair) => pair.branch === argBranch) : PAIRS;

const W = 1672;
const H = 941;

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), base: BASE, viewport: { width: W, height: H }, branches: [] };

for (const pair of pairs) {
  const refPath = join(REF_DIR, pair.ref);
  if (!existsSync(refPath)) {
    console.log("SKIP missing ref", pair.branch, refPath);
    continue;
  }
  const appShot = join(OUT, `${pair.branch}-app.png`);
  if (!skipCapture) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, locale: "ar-SA" });
    await context.addInitScript(() => {
      try {
        localStorage.setItem("yra-portal-seen-v1", "1");
        localStorage.setItem("institution-welcome-seen", "true");
        sessionStorage.setItem("yra-splash", "1");
      } catch {}
    });
    const page = await context.newPage();
    await page.goto(`${BASE}${pair.route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    await page.waitForTimeout(2600);
    await page.screenshot({ path: appShot, fullPage: false });
    await context.close();
  }
  if (!existsSync(appShot)) {
    console.log("SKIP missing app shot", pair.branch);
    continue;
  }

  const refData = "data:image/png;base64," + readFileSync(refPath).toString("base64");
  const appData = "data:image/png;base64," + readFileSync(appShot).toString("base64");

  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const metric = await page.evaluate(async ({ refData, appData, W, H }) => {
    const load = async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    };
    const [refImg, appImg] = await Promise.all([load(refData), load(appData)]);
    const GW = 160, GH = 90;
    const sample = (img) => {
      const c = document.createElement("canvas");
      c.width = GW; c.height = GH;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, GW, GH);
      return ctx.getImageData(0, 0, GW, GH).data;
    };
    const a = sample(refImg);
    const b = sample(appImg);
    // pixel similarity
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) {
      diff += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
    }
    const pixelSim = 1 - diff / (255 * (a.length / 4));
    // luminance arrays
    const lum = (d) => {
      const out = new Float32Array(GW * GH);
      for (let i = 0, j = 0; i < d.length; i += 4, j += 1) out[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      return out;
    };
    const la = lum(a), lb = lum(b);
    // windowed SSIM (8x8 windows, C1/C2 standard)
    const win = 8, C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2;
    let ssimSum = 0, windows = 0;
    for (let wy = 0; wy + win <= GH; wy += win) {
      for (let wx = 0; wx + win <= GW; wx += win) {
        let ma = 0, mb = 0, n = 0;
        for (let y = wy; y < wy + win; y++) for (let x = wx; x < wx + win; x++) { ma += la[y * GW + x]; mb += lb[y * GW + x]; n++; }
        ma /= n; mb /= n;
        let va = 0, vb = 0, cov = 0;
        for (let y = wy; y < wy + win; y++) for (let x = wx; x < wx + win; x++) {
          const da = la[y * GW + x] - ma, db = lb[y * GW + x] - mb;
          va += da * da; vb += db * db; cov += da * db;
        }
        va /= n; vb /= n; cov /= n;
        const s = ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
        ssimSum += s; windows++;
      }
    }
    const ssim = ssimSum / windows;
    // dominant colour palettes (4-bit per channel quantization)
    const palette = (d) => {
      const map = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
        map.set(key, (map.get(key) || 0) + 1);
      }
      const total = d.length / 4;
      return [...map.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, n]) => ({ rgb: [((k >> 8) & 15) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17], share: +(n / total).toFixed(3) }));
    };
    return { pixelSim: +(pixelSim * 100).toFixed(1), ssim: +(ssim * 100).toFixed(1), refPalette: palette(a), appPalette: palette(b) };
  }, { refData, appData, W, H });

  // side-by-side + overlay written with canvas → PNG saved via Playwright page
  const compareShot = join(OUT, `${pair.branch}-compare.png`);
  const overlayShot = join(OUT, `${pair.branch}-overlay.png`);
  const page2 = await browser.newPage({ viewport: { width: W * 2, height: H } });
  await page2.setContent(`<body style="margin:0;background:#000"><canvas id="c" width="${W * 2}" height="${H}"></canvas></body>`);
  const sideB64 = await page2.evaluate(async ({ refData, appData, W, H }) => {
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const [r, a] = await Promise.all([load(refData), load(appData)]);
    const c = document.getElementById("c");
    const ctx = c.getContext("2d");
    ctx.drawImage(r, 0, 0, W, H);
    ctx.drawImage(a, W, 0, W, H);
    return c.toDataURL("image/png").split(",")[1];
  }, { refData, appData, W, H });
  writeFileSync(compareShot, Buffer.from(sideB64, "base64"));
  const overlayB64 = await page2.evaluate(async ({ refData, appData, W, H }) => {
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const [r, a] = await Promise.all([load(refData), load(appData)]);
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.drawImage(r, 0, 0, W, H);
    ctx.globalAlpha = 0.5;
    ctx.drawImage(a, 0, 0, W, H);
    return c.toDataURL("image/png").split(",")[1];
  }, { refData, appData, W, H });
  writeFileSync(overlayShot, Buffer.from(overlayB64, "base64"));
  await page2.close();

  report.branches.push({ ...pair, ...metric, compareShot, overlayShot });
  console.log(`${pair.branch}  pixel=${metric.pixelSim}%  ssim=${metric.ssim}%  ref=${metric.refPalette[0]?.rgb}  app=${metric.appPalette[0]?.rgb}`);
  await page.close();
}

writeFileSync(join(REPORT_DIR, "visual-compare-report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("report:", join(REPORT_DIR, "visual-compare-report.json"));