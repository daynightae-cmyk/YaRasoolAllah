import { spawn } from "node:child_process";
import { chromium } from "playwright";
const PORT = 3198;
const server = spawn(process.execPath, ["scripts/witness-eye/asset-viewer-server.mjs"], { stdio: "ignore", env: { ...process.env, WITNESS_EYE_VIEWER_PORT: String(PORT) } });
await new Promise(r => setTimeout(r, 1200));
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader","--use-angle=swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 440, height: 330 } });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load" });
await page.waitForFunction("window.__viewerReady === true");
const jobs = [
  ["tent_01.glb", "GLB-046-top.png", [[40, 58, 1.15], [140, 45, 1.0]]],
  ["horse_trot.glb", "GLB-028-zoom.png", [[35, 12, 0.075], [140, 12, 0.075]]],
];
for (const [file, out, views] of jobs) {
  const info = await page.evaluate(([u]) => window.inspectModel(u, ""), [`http://127.0.0.1:${PORT}/glb/${encodeURIComponent(file)}`]);
  console.log(file, info.ok, info.bounds?.size);
  let idx = 0;
  for (const [az, el, zoom] of views) {
    await page.evaluate(([a, e, z]) => window.setView(a, e, z), [az, el, zoom]);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `docs/evidence/witness-eye-20261216/asset-audit/shots/${out.replace(".png", `-${idx++}.png`)}`, clip: { x: 0, y: 0, width: 440, height: 330 } });
  }
}
await browser.close(); server.kill();
