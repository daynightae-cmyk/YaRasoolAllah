import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const PORT = 3197;
mkdirSync("docs/evidence/witness-eye-20261216/asset-audit/processed-shots", { recursive: true });
const server = spawn(process.execPath, ["scripts/witness-eye/asset-viewer-server.mjs"], { stdio: "ignore", env: { ...process.env, WITNESS_EYE_VIEWER_PORT: String(PORT), WITNESS_EYE_GLB_DIR: "client/public/assets/3d/living-world/incoming" } });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 440, height: 330 } });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load" });
await page.waitForFunction("window.__viewerReady === true");
const proc = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/processing.json", "utf8"));
const out = {};
for (const item of proc.results) {
  const url = `http://127.0.0.1:${PORT}/glb/${encodeURIComponent(item.file.split("/").pop())}`;
  const info = await page.evaluate(([u, n]) => window.inspectModel(u, n), [url, item.id]);
  if (info.ok) {
    await page.evaluate(() => window.setView(35, 16));
    await page.waitForTimeout(80);
    await page.screenshot({ path: `docs/evidence/witness-eye-20261216/asset-audit/processed-shots/${item.id}.png`, clip: { x: 0, y: 0, width: 440, height: 330 } });
  }
  out[item.id] = { ok: info.ok, error: info.error, triangles: info.triangles, bounds: info.bounds, loadMs: info.loadMs };
  console.log(item.id, info.ok ? `OK tris=${info.triangles} size=${info.bounds.size.join("x")} load=${info.loadMs}ms` : `FAIL ${info.error}`);
}
writeFileSync("docs/evidence/witness-eye-20261216/asset-audit/processed-visual.json", JSON.stringify(out, null, 2), "utf8");
await browser.close(); server.kill();
