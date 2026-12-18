/**
 * Living Seerah World runtime load probe.
 *
 * Opens all 15 scenes on the real built app (`dist/public` via `npm start`),
 * waits for the WebGL world + diag handle, and records:
 *   - host dataset attributes (`worldLivingProps`, `worldLivingPropsFailed`,
 *     `worldImportedProps`, `worldImportedPropsFailed`)
 *   - living-world GLB/manifest HTTP requests + statuses + bytes
 *   - console errors / page errors / failed requests
 *   - WebGL renderer + draw calls
 *   - optional desktop screenshot per scene
 *
 * Usage:
 *   node scripts/witness-eye/living-world-load-probe.mjs --base http://127.0.0.1:3205 \
 *     [--out docs/evidence/witness-eye-20261218/living-world-reconciliation/load-probe-before.json] \
 *     [--shots docs/evidence/witness-eye-20261218/living-world-reconciliation/before]
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/witness-eye-20261218/living-world-reconciliation/load-probe.json");
const SHOTS = getArg("shots", "");
const ONLY = getArg("only", "").split(",").filter(Boolean);
const TIMEOUT = Number(getArg("timeout", "240000"));
const SETTLE_TIMEOUT = Number(getArg("settle-timeout", "120000"));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

const sceneIds = JSON.parse(
  readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"),
).scenes
  .map((s) => s.id)
  .filter((id) => ONLY.length === 0 || ONLY.includes(id));

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--ignore-gpu-blocklist",
    "--use-angle=d3d11",
    "--enable-gpu",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
    "--autoplay-policy=user-gesture-required",
  ],
});

const results = [];
for (const sceneId of sceneIds) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const failedRequests = [];
  const assetResponses = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/fonts\.(googleapis|gstatic)\.com/.test(text)) return;
    if (msg.type() === "error") consoleErrors.push(text);
    else if (msg.type() === "warning") consoleWarnings.push(text);
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) return;
    failedRequests.push(`${req.method()} ${req.url()} :: ${req.failure()?.errorText ?? "unknown"}`);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (!url.includes("/assets/3d/living-world/")) return;
    const req = res.request();
    assetResponses.push({
      url: url.replace(BASE, ""),
      status: res.status(),
      bytes: Number(res.headers()["content-length"] ?? 0) || null,
      method: req.method(),
    });
  });

  const started = Date.now();
  let error = null;
  let settleError = null;
  let dataset = null;
  let scene = null;
  let stats = null;
  let shot = null;
  try {
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForFunction(
      () => {
        const d = window.__seerahWorldDiag;
        const h = d?.getHandle?.();
        return Boolean(d && h && d.getAmbientState?.() === "ready");
      },
      null,
      { timeout: TIMEOUT },
    );
    // Wait until manifest fetch + prop loads settle (lazy, concurrency 2):
    // loaded + failed === requested for living props (and imported props when
    // that dataset exists). No fixed sleep — the honest total is required.
    try {
      await page.waitForFunction(
        () => {
          const parse = (value) => {
            const m = /^(\d+)\/(\d+)$/.exec(value || "");
            return m ? { loaded: Number(m[1]), requested: Number(m[2]) } : null;
          };
          const host = document.querySelector("[data-world-living-props]");
          const living = parse(host?.dataset.worldLivingProps);
          if (!living) return false;
          const livingFailed = Number(host.dataset.worldLivingPropsFailed ?? "0");
          if (living.loaded + livingFailed < living.requested) return false;
          if (host.dataset.worldImportedProps !== undefined) {
            const imported = parse(host.dataset.worldImportedProps);
            if (!imported) return false;
            const importedFailed = Number(host.dataset.worldImportedPropsFailed ?? "0");
            if (imported.loaded + importedFailed < imported.requested) return false;
          }
          return true;
        },
        null,
        { timeout: SETTLE_TIMEOUT },
      );
    } catch {
      settleError = `living/imported props did not settle within ${SETTLE_TIMEOUT}ms`;
    }
    dataset = await page.evaluate(() => {
      const host = document.querySelector("[data-world-scene], [data-scene-id], .seerah-world-host, main [data-world-living-props]") ??
        document.querySelector("[data-world-living-props]");
      const all = host ? [host] : [...document.querySelectorAll("*")];
      const el = all.find((n) => n.dataset && (n.dataset.worldLivingProps !== undefined || n.dataset.worldImportedProps !== undefined));
      return el ? { ...el.dataset } : null;
    });
    scene = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      const h = d?.getHandle?.();
      const st = h?.getPlayerState?.();
      const amb = typeof d?.getAmbientStats === "function" ? d.getAmbientStats() : null;
      return {
        sceneId: d?.currentSceneId ?? null,
        player: st ? { x: Number(st.position.x.toFixed(2)), y: Number(st.position.y.toFixed(2)), z: Number(st.position.z.toFixed(2)), yaw: st.yaw } : null,
        ambientStats: amb,
      };
    });
    stats = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return null;
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (!gl) return { canvas: [canvas.width, canvas.height], gl: null };
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        canvas: [canvas.width, canvas.height],
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        gl: gl.getParameter(gl.VERSION),
      };
    });
    if (SHOTS) {
      shot = join(SHOTS, `${sceneId}-desktop.png`).replace(/\\/g, "/");
      await page.screenshot({ path: shot, timeout: 60000 });
    }
  } catch (e) {
    error = String(e);
  }
  const parseRatio = (value) => {
    const m = /^(\d+)\/(\d+)$/.exec(value || "");
    return m ? { loaded: Number(m[1]), requested: Number(m[2]) } : null;
  };
  const living = parseRatio(dataset?.worldLivingProps);
  const livingFailed = dataset?.worldLivingPropsFailed !== undefined ? Number(dataset.worldLivingPropsFailed) : null;
  const imported = parseRatio(dataset?.worldImportedProps);
  const importedFailed = dataset?.worldImportedPropsFailed !== undefined ? Number(dataset.worldImportedPropsFailed) : null;
  const livingOk = Boolean(living && living.loaded === living.requested && (livingFailed ?? 0) === 0);
  // `worldImportedPropsFailed` / `worldLivingPropsFailed` are only emitted when
  // non-zero; an absent attribute means zero failures.
  const importedOk = imported ? imported.loaded === imported.requested && (importedFailed ?? 0) === 0 : (importedFailed ?? 0) === 0;
  const problem = error ?? settleError ?? (!livingOk || !importedOk ? "props not fully loaded" : null);
  // Summarise unique living-world assets requested.
  const byUrl = new Map();
  for (const r of assetResponses) {
    const prev = byUrl.get(r.url);
    if (!prev) byUrl.set(r.url, r);
  }
  const glbs = [...byUrl.values()].filter((r) => r.url.endsWith(".glb"));
  const rec = {
    sceneId,
    ok: !problem,
    error: problem,
    elapsedMs: Date.now() - started,
    dataset,
    living: { ...(living ?? {}), failed: livingFailed },
    imported: { ...(imported ?? {}), failed: importedFailed },
    scene,
    webgl: stats,
    assets: {
      manifest: byUrl.get("/assets/3d/living-world/manifest.json") ?? null,
      glbRequested: glbs.length,
      glbOk: glbs.filter((g) => g.status === 200).length,
      glbFailed: glbs.filter((g) => g.status >= 400).length,
      glbs: glbs.sort((a, b) => a.url.localeCompare(b.url)),
    },
    consoleErrors,
    consoleWarnings,
    pageErrors,
    failedRequests,
    shot,
  };
  results.push(rec);
  console.log(
    `${sceneId}: ${rec.ok ? "ok" : "FAIL"} living=${dataset?.worldLivingProps ?? "n/a"} failed=${dataset?.worldLivingPropsFailed ?? "n/a"} imported=${dataset?.worldImportedProps ?? "n/a"} glb=${rec.assets.glbOk}/${rec.assets.glbRequested} errs=${consoleErrors.length + pageErrors.length + failedRequests.length}${problem ? ` err=${problem}` : ""}`,
  );
  await context.close();
}

const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  scenes: results.length,
  ok: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).map((r) => r.sceneId),
  totalGlbOk: results.reduce((n, r) => n + r.assets.glbOk, 0),
  totalGlbRequested: results.reduce((n, r) => n + r.assets.glbRequested, 0),
  results,
};
writeFileSync(OUT, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ out: OUT, scenes: summary.scenes, ok: summary.ok, failed: summary.failed, totalGlbOk: summary.totalGlbOk, totalGlbRequested: summary.totalGlbRequested }));
await browser.close();
