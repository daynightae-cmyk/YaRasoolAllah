/**
 * scripts/mihrab-visual-compare.mjs — objective reference-vs-app comparison.
 *
 *   node scripts/mihrab-visual-compare.mjs [--branch B17] [--no-capture]
 *
 * For each branch it renders the live route at the owner-reference size
 * (1672×941), captures the screenshot, then computes the metrics with the
 * shared, unit-tested module `scripts/lib/mihrab-metrics.mjs`:
 *  - pixel similarity (mean |ΔRGB| over a 160×90 downscale);
 *  - windowed SSIM on luminance (8×8 windows, standard C1/C2);
 *  - edge agreement (symmetric F1 of gradient edges, 1px tolerance);
 *  - chroma shift (colour-only distance, structure removed);
 *  - best shift (diagnoses misalignment vs genuinely different structure);
 *  - top-6 dominant colours of both images.
 * It writes <BRANCH>-app.png (capture), <BRANCH>-ref.png (normalized copy of
 * the reference for inspection), <BRANCH>-compare.png (side by side),
 * <BRANCH>-overlay.png (50 %), <BRANCH>-diff.png (amplified heatmap) and a JSON
 * report. The numbers are honest measurements — never a claim.
 *
 * Images cross into the browser as base64 → Blob → createImageBitmap (never as
 * data: URLs, whose ~2 MB URL limit rejected the 2.4 MB owner PNGs). Formats
 * are detected by magic bytes (WebP/JPEG/PNG), not by the .png extension.
 *
 * Evidence directories: report JSON stays in artifacts/mihrab/compare/;
 * large PNGs go to YRA_COMPARE_OUT (default E:/yra-compare because the D:
 * drive hosting the artifacts junction has very little free space).
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import {
  pixelSimilarity,
  ssim,
  chromaShift,
  edgeAgreement,
  bestShift,
  palette,
  luminance,
  diffHeatmap,
  bytesToBase64,
} from "./lib/mihrab-metrics.mjs";

const BASE = (process.env.YRA_BASE || "http://127.0.0.1:3039").replace(/\/$/, "");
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
const GW = 160;
const GH = 90;

const browser = await chromium.launch();
const report = {
  at: new Date().toISOString(),
  base: BASE,
  viewport: { width: W, height: H },
  method: {
    grid: `${GW}x${GH}`,
    pixelSimilarity: "1 - mean|ΔR|+|ΔG|+|ΔB|/3 / 255 (white-backed RGBA)",
    ssim: "windowed SSIM on BT.601 luminance, 8x8 non-overlapping windows, C1=(0.01*255)^2, C2=(0.03*255)^2",
    edgeAgreement: "symmetric F1 of gradient magnitude > 24 edges with 1px neighbourhood",
    chromaShift: "mean |ΔCb|+|ΔCr| / 2 / 255 after luminance removal",
    bestShift: "±3px search maximising SSIM (clamped edges) — alignment diagnosis",
    note: "metrics validated by scripts/mihrab-metrics.test.mjs on synthetic images",
  },
  branches: [],
};

/** Decode base64 → Blob → ImageBitmap. Shared by the evaluates below as source text. */
const b64 = `(b64, mime) => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) u[i] = s.charCodeAt(i); return new Blob([u], { type: mime }); }`;

for (const pair of pairs) {
  const refPath = join(REF_DIR, pair.ref);
  if (!existsSync(refPath)) {
    console.log("SKIP missing ref", pair.branch, refPath);
    continue;
  }
  const appShot = join(OUT, `${pair.branch}-app.png`);
  if (!skipCapture) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, locale: "ar-SA", deviceScaleFactor: 1 });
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
    await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
    await page.waitForTimeout(2600);
    await page.screenshot({ path: appShot, fullPage: false });
    await context.close();
  }
  if (!existsSync(appShot)) {
    console.log("SKIP missing app shot", pair.branch);
    continue;
  }

  const refBytesRaw = readFileSync(refPath);
  // Detect the real format by magic bytes — some owner references are WebP
  // even when the extension says .png.
  const magic = refBytesRaw.subarray(0, 12).toString("hex");
  const refIsPng = magic.startsWith("89504e470d0a1a0a");
  const refIsWebp = magic.startsWith("52494646") && refBytesRaw.subarray(8, 12).toString("ascii") === "WEBP";
  const refIsJpeg = magic.startsWith("ffd8ff");
  const refMime = refIsPng ? "image/png" : refIsWebp ? "image/webp" : refIsJpeg ? "image/jpeg" : "application/octet-stream";
  if (refMime === "application/octet-stream") {
    console.log("SKIP undecodable ref", pair.branch, refPath, magic);
    continue;
  }
  const refB64 = refBytesRaw.toString("base64");
  const appB64 = readFileSync(appShot).toString("base64");

  // One persistent page holds both decoded bitmaps so each evaluate only
  // returns lightweight arrays.
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(`<body style="margin:0;background:#000"><canvas id="c" width="${W * 2}" height="${H}"></canvas></body>`);
  await page.evaluate(
    async ({ refB64, appB64, refMime, b64src }) => {
      const mkBlob = eval(b64src);
      // Decode through an <img> + object URL (not createImageBitmap): the
      // bitmap path resamples differently (~12.7/255 mean) and would silently
      // change the metric. The <img> path is byte-identical to the data-URL
      // path (verified: dataVsUrl = 0).
      const decode = async (data, mime) => {
        const url = URL.createObjectURL(mkBlob(data, mime));
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          return img;
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      window.__imgs = { ref: await decode(refB64, refMime), app: await decode(appB64, "image/png") };
      return true;
    },
    { refB64, appB64, refMime, b64src: b64 },
  );

  const sampled = await page.evaluate(
    async ({ GW, GH }) => {
      const draw = (bmp) => {
        const c = document.createElement("canvas");
        c.width = GW;
        c.height = GH;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, GW, GH);
        ctx.drawImage(bmp, 0, 0, GW, GH);
        return Array.from(ctx.getImageData(0, 0, GW, GH).data);
      };
      return { ref: draw(window.__imgs.ref), app: draw(window.__imgs.app) };
    },
    { GW, GH },
  );
  const refPx = Uint8ClampedArray.from(sampled.ref);
  const appPx = Uint8ClampedArray.from(sampled.app);

  // ---- metrics via the shared, tested module -------------------------------
  const pixel = pixelSimilarity(refPx, appPx);
  const structural = ssim(refPx, appPx, GW, GH, 8);
  const edge = edgeAgreement(luminance(refPx), luminance(appPx), GW, GH, 24);
  const chroma = chromaShift(refPx, appPx);
  const shifted = bestShift(refPx, appPx, GW, GH, 8, 3);
  const refPal = palette(refPx, 6);
  const appPal = palette(appPx, 6);

  // ---- visual evidence: normalized ref, diff heatmap, side-by-side, overlay
  const refCopy = join(OUT, `${pair.branch}-ref.png`);
  const diffShot = join(OUT, `${pair.branch}-diff.png`);
  const compareShot = join(OUT, `${pair.branch}-compare.png`);
  const overlayShot = join(OUT, `${pair.branch}-overlay.png`);

  // Amplified |Δ| heatmap at quarter resolution, upscaled (pixelated) to W×H.
  const DW = Math.round(W / 4);
  const DH = Math.round(H / 4);
  const heat = await page.evaluate(
    async ({ DW, DH }) => {
      const draw = (bmp) => {
        const c = document.createElement("canvas");
        c.width = DW;
        c.height = DH;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, DW, DH);
        ctx.drawImage(bmp, 0, 0, DW, DH);
        return Array.from(ctx.getImageData(0, 0, DW, DH).data);
      };
      return { a: draw(window.__imgs.ref), b: draw(window.__imgs.app) };
    },
    { DW, DH },
  );
  const heatPx = diffHeatmap(Uint8ClampedArray.from(heat.a), Uint8ClampedArray.from(heat.b), 4);
  const heatB64 = bytesToBase64(heatPx);

  const outputs = await page.evaluate(
    async ({ W, H, DW, DH, heatB64 }) => {
      const c = document.getElementById("c");
      const ctx = c.getContext("2d");
      ctx.drawImage(window.__imgs.ref, 0, 0, W, H);
      ctx.drawImage(window.__imgs.app, W, 0, W, H);
      const side = c.toDataURL("image/png").split(",")[1];

      const c2 = document.createElement("canvas");
      c2.width = W;
      c2.height = H;
      const x2 = c2.getContext("2d");
      x2.drawImage(window.__imgs.ref, 0, 0, W, H);
      x2.globalAlpha = 0.5;
      x2.drawImage(window.__imgs.app, 0, 0, W, H);
      const overlay = c2.toDataURL("image/png").split(",")[1];

      const c3 = document.createElement("canvas");
      c3.width = W;
      c3.height = H;
      const x3 = c3.getContext("2d");
      x3.fillStyle = "#ffffff";
      x3.fillRect(0, 0, W, H);
      x3.drawImage(window.__imgs.ref, 0, 0, W, H);
      const refPng = c3.toDataURL("image/png").split(",")[1];

      // The heatmap bytes are raw RGBA (not an encoded PNG): paint them as
      // ImageData on a DW×DH canvas, then upscale pixelated to W×H.
      const bin = atob(heatB64);
      const rgba = new Uint8ClampedArray(bin.length);
      for (let i = 0; i < bin.length; i += 1) rgba[i] = bin.charCodeAt(i);
      const small = document.createElement("canvas");
      small.width = DW;
      small.height = DH;
      small.getContext("2d").putImageData(new ImageData(rgba, DW, DH), 0, 0);
      const c4 = document.createElement("canvas");
      c4.width = W;
      c4.height = H;
      const x4 = c4.getContext("2d");
      x4.imageSmoothingEnabled = false;
      x4.fillStyle = "#000000";
      x4.fillRect(0, 0, W, H);
      x4.drawImage(small, 0, 0, W, H);
      const hh = c4.toDataURL("image/png").split(",")[1];
      return { side, overlay, refPng, hh };
    },
    { W, H, DW, DH, heatB64 },
  );

  writeFileSync(compareShot, Buffer.from(outputs.side, "base64"));
  writeFileSync(overlayShot, Buffer.from(outputs.overlay, "base64"));
  writeFileSync(refCopy, Buffer.from(outputs.refPng, "base64"));
  writeFileSync(diffShot, Buffer.from(outputs.hh, "base64"));
  await page.close();

  // Structural diagnosis derived from the numbers (never a claim of parity).
  let diagnosis;
  if (structural >= 0.9 && pixel >= 0.97) diagnosis = "close";
  else if (shifted.ssim - structural > 0.04) diagnosis = "misaligned-capture";
  else if (edge < 0.35) diagnosis = "different-layout";
  else if (chroma > 0.04) diagnosis = "colour-dominant-gap";
  else diagnosis = "artwork-gap";

  const entry = {
    ...pair,
    refFile: pair.ref,
    refFormat: refIsPng ? "png" : refIsWebp ? "webp" : "jpeg",
    pixelSim: +(pixel * 100).toFixed(1),
    ssim: +(structural * 100).toFixed(1),
    edgeAgreement: +(edge * 100).toFixed(1),
    chromaShift: +(chroma * 100).toFixed(1),
    bestShift: {
      dx: shifted.dx,
      dy: shifted.dy,
      ssim: +(shifted.ssim * 100).toFixed(1),
      gain: +((shifted.ssim - structural) * 100).toFixed(1),
    },
    diagnosis,
    refPalette: refPal,
    appPalette: appPal,
    refShot: refCopy,
    diffShot,
    compareShot,
    overlayShot,
  };
  report.branches.push(entry);
  console.log(
    `${pair.branch}  pixel=${entry.pixelSim}%  ssim=${entry.ssim}%  edge=${entry.edgeAgreement}%  chroma=${entry.chromaShift}%  shift=(${shifted.dx},${shifted.dy})+${entry.bestShift.gain}  → ${diagnosis}`,
  );
}

writeFileSync(join(REPORT_DIR, "visual-compare-report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("report:", join(REPORT_DIR, "visual-compare-report.json"));
