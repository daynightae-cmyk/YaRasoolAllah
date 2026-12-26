/**
 * scripts/mihrab-3d-plates.mjs — render the Mihrab 3D hero plates.
 *
 * The owner asked for real 3D WebP plates for the scenes that had no painted
 * master (B02 fortress, B06 meaning, B17 access, HUB verse scroll, B13
 * calendar). This script bundles scripts/mihrab-3d-plates.lab.js (Three.js +
 * bloom), renders each scene in headless Chromium at 1600×900, encodes the
 * frame to WebP with ffmpeg, and records SHA-256 hashes in
 * docs/mihrab-delivery/ARTWORK_3D_MANIFEST.json so every plate is auditable
 * and reproducible.
 *
 * Guardrails: scenes are decorative only — no Arabic text, no human figure,
 * no logo. Arabic labels stay DOM text on the pages.
 *
 * Usage:  node scripts/mihrab-3d-plates.mjs [plate-name ...]
 */
import { build } from "esbuild";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "client/public/visual-golden/art/mihrab");
const MANIFEST = path.join(ROOT, "docs/mihrab-delivery/ARTWORK_3D_MANIFEST.json");
const TMP = path.join(os.tmpdir(), "yra-plate-lab");
const W = 1600;
const H = 900;

fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const labSource = fs.readFileSync(path.join(ROOT, "scripts/mihrab-3d-plates.lab.js"), "utf8");
const bundled = await build({
  stdin: { contents: labSource, resolveDir: ROOT, sourcefile: "mihrab-3d-plates.lab.js", loader: "js" },
  bundle: true,
  format: "iife",
  platform: "browser",
  write: false,
  minify: false,
  logLevel: "warning",
});
const code = bundled.outputFiles[0].text;

const requested = process.argv.slice(2);
const manifest = fs.existsSync(MANIFEST)
  ? JSON.parse(fs.readFileSync(MANIFEST, "utf8"))
  : {
      generatedBy: "scripts/mihrab-3d-plates.mjs",
      renderer: "Three.js (headless Chromium) + UnrealBloom + ffmpeg libwebp",
      note:
        "Procedurally rendered 3D scenes (decorative only: no Arabic text, no human figure, no logo). Arabic labels stay DOM text on the pages.",
      plates: {},
    };

const browser = await chromium.launch({
  args: ["--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(String(error.message || error).slice(0, 300)));

await page.setContent(
  `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;overflow:hidden}</style></head><body></body></html>`,
);
await page.addScriptTag({ content: code });

const names = requested.length ? requested : await page.evaluate(() => window.__plateNames);
console.log("plates:", names.join(", "));

for (const name of names) {
  pageErrors.length = 0;
  const info = await page.evaluate((plateName) => window.__renderPlate(plateName), name);
  await page.waitForTimeout(180);
  const pngPath = path.join(TMP, `${name}.png`);
  await page.screenshot({ path: pngPath, type: "png" });
  const webpPath = path.join(OUT_DIR, `${name}.webp`);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      pngPath,
      "-vf",
      `scale=${W}:${H}`,
      "-c:v",
      "libwebp",
      "-quality",
      "82",
      "-compression_level",
      "6",
      webpPath,
    ],
    { stdio: "inherit" },
  );
  const bytes = fs.readFileSync(webpPath);
  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  manifest.plates[name] = {
    out: `client/public/visual-golden/art/mihrab/${name}.webp`,
    width: W,
    height: H,
    bytes: bytes.length,
    sha256,
    renderer: info.renderer || null,
    webgl: info.webgl,
  };
  console.log(`${name}.webp  ${(bytes.length / 1024).toFixed(0)} KB  sha=${sha256.slice(0, 12)}  webgl=${info.webgl}`);
  if (pageErrors.length) console.log("  page errors:", JSON.stringify(pageErrors.slice(0, 2)));
}

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
await browser.close();
console.log("manifest:", path.relative(ROOT, MANIFEST));
