import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "https://ya-rasool-allah.vercel.app";
const OUT = "D:\\Temp\\opencode\\seerah-p02a-evidence\\prod-smoke";
mkdirSync(OUT, { recursive: true });

const args = ["--disable-background-timer-throttling", "--hide-scrollbars", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ args });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  locale: "ar",
  timezoneId: "Asia/Riyadh",
  colorScheme: "dark",
});
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
const pageErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));
page.on("requestfailed", (r) => failedRequests.push(`${r.url().slice(0, 160)} :: ${r.failure()?.errorText ?? ""}`));

const started = Date.now();
let status = null;
let ready = false;
let canvases = 0;
let scene = null;
let phase = null;
let sceneId = null;
let snapshot = null;
let title = null;
try {
  const response = await page.goto(`${BASE}/seerah/universe?universe=1&scene=badr-valley&view=entry&diag=1`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  status = response?.status() ?? null;
  await page.waitForTimeout(8000);
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => {
      const core = globalThis.__seerahUniverseP02?.snapshot?.() ?? null;
      return {
        ready: core?.phase === "ready",
        phase: core?.phase ?? null,
        sceneId: core?.sceneId ?? null,
        canvases: document.querySelectorAll("canvas").length,
        scene: document.querySelector('[data-visual="living-seerah-world"]')?.getAttribute("data-scene") ?? null,
        snapshot: core
          ? {
              phase: core.phase ?? null,
              sceneId: core.sceneId ?? null,
              loadCount: core.loadCount ?? null,
              readyCount: core.readyCount ?? null,
              unloadCount: core.unloadCount ?? null,
            }
          : null,
      };
    });
    canvases = state.canvases;
    scene = state.scene;
    phase = state.phase;
    sceneId = state.sceneId;
    snapshot = state.snapshot;
    if (state.ready) { ready = true; break; }
    await page.waitForTimeout(2000);
  }
  title = await page.title();
  await page.screenshot({ path: `${OUT}\\prod-universe-1440.png`, type: "png" });
} catch (error) {
  pageErrors.push(`SMOKE_FAIL ${String(error).slice(0, 400)}`);
}
const result = {
  base: BASE,
  route: "/seerah/universe?universe=1&scene=badr-valley&view=entry&diag=1",
  httpStatus: status,
  worldReady: ready,
  canvases,
  scene,
  sceneId,
  phase,
  snapshot,
  title,
  consoleErrors,
  pageErrors,
  failedRequests,
  durationMs: Date.now() - started,
  capturedAt: new Date().toISOString(),
};
writeFileSync(`${OUT}\\smoke.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
process.exit(
  result.pageErrors.length === 0 &&
    result.consoleErrors.length === 0 &&
    result.failedRequests.length === 0 &&
    status === 200 &&
    canvases >= 1 &&
    ready
    ? 0
    : 2,
);
