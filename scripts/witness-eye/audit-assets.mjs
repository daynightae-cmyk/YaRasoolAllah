/**
 * Witness Eye — visual audit of the 54 incoming GLBs.
 * Renders each GLB in a real three.js GLTFLoader page inside headless Chrome
 * (SwiftShader WebGL) and captures 3 angles per asset + world-space bounds.
 * Usage: node scripts/witness-eye/audit-assets.mjs [--only GLB-001,GLB-002] [--force]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const OUT = "docs/evidence/witness-eye-20261216/asset-audit";
const SHOTS = join(OUT, "shots");
mkdirSync(SHOTS, { recursive: true });
const PORT = 3199;
const args = process.argv.slice(2);
const onlyArg = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const only = onlyArg ? new Set(onlyArg.split(",")) : null;
const force = args.includes("--force");

const matrix = JSON.parse(readFileSync(join(OUT, "technical.json"), "utf8"));
const visualPath = join(OUT, "visual.json");
const visual = existsSync(visualPath) ? JSON.parse(readFileSync(visualPath, "utf8")) : { generatedAt: null, results: {} };
if (!visual.results) visual.results = {};

const server = spawn(process.execPath, ["scripts/witness-eye/asset-viewer-server.mjs"], {
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, WITNESS_EYE_VIEWER_PORT: String(PORT) },
});
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("viewer server start timeout")), 8000);
  server.stdout.on("data", (d) => {
    if (String(d).includes("http://")) { clearTimeout(timer); resolve(); }
  });
  server.on("error", reject);
});

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--disable-dev-shm-usage"],
});

let failures = 0;
try {
  const page = await browser.newPage({ viewport: { width: 440, height: 330 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction("window.__viewerReady === true", null, { timeout: 20000 });

  for (const asset of matrix.results) {
    if (only && !only.has(asset.assetId)) continue;
    const shotA = join(SHOTS, `${asset.assetId}-a.png`);
    if (!force && visual.results[asset.assetId]?.ok && existsSync(shotA)) continue;
    const entry = { assetId: asset.assetId, filename: asset.filename, ok: false };
    if (asset.parse === "FAIL") {
      entry.ok = false;
      entry.error = `Container parse failed: ${asset.error}`;
      visual.results[asset.assetId] = entry;
      console.log(`${asset.assetId} SKIP (container parse failed)`);
      continue;
    }
    consoleErrors.length = 0;
    try {
      const url = `http://127.0.0.1:${PORT}/glb/${encodeURIComponent(asset.filename)}`;
      const info = await page.evaluate(({ url, name }) => window.inspectModel(url, name), { url, name: asset.assetId });
      entry.info = info;
      if (!info.ok) {
        entry.ok = false;
        entry.error = info.error;
        failures++;
      } else {
        const views = [
          ["a", 35, 14],
          ["b", 140, 20],
          ["c", 250, 12],
        ];
        for (const [suffix, az, el] of views) {
          await page.evaluate(([a, e]) => window.setView(a, e), [az, el]);
          await page.waitForTimeout(60);
          await page.screenshot({ path: join(SHOTS, `${asset.assetId}-${suffix}.png`), clip: { x: 0, y: 0, width: 440, height: 330 } });
        }
        entry.ok = true;
        entry.shots = [`${asset.assetId}-a.png`, `${asset.assetId}-b.png`, `${asset.assetId}-c.png`];
        entry.views = { a: "az35 el14", b: "az140 el20", c: "az250 el12" };
      }
    } catch (error) {
      entry.ok = false;
      entry.error = String(error?.message ?? error);
      failures++;
    }
    entry.consoleErrors = [...new Set(consoleErrors)].slice(0, 5);
    visual.results[asset.assetId] = entry;
    visual.generatedAt = new Date().toISOString();
    writeFileSync(visualPath, JSON.stringify(visual, null, 2), "utf8");
    const i = entry.info;
    console.log(`${asset.assetId} ${entry.ok ? "OK" : "FAIL"} ${asset.filename} ${i?.ok ? `tris=${i.triangles} bounds=${i.bounds.size.join("x")} loadMs=${i.loadMs}` : entry.error ?? ""}`);
  }
} finally {
  await browser.close();
  server.kill();
  writeFileSync(visualPath, JSON.stringify({ ...visual, generatedAt: new Date().toISOString() }, null, 2), "utf8");
}
console.log("done. failures:", failures);
process.exit(0);
