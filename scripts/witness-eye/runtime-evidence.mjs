/**
 * Runtime evidence for the Witness Eye living world (Phase 8).
 * Walks all 15 scenes against the production server, captures a real WebGL
 * screenshot per scene and records the honest runtime diagnostics
 * (population policy, humans/animals, distant gathering, audio layers).
 *
 * Usage: node scripts/witness-eye/runtime-evidence.mjs [--base http://127.0.0.1:3000] [--only id1,id2]
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3000");
const ONLY = getArg("only", "").split(",").filter(Boolean);
const OUT_DIR = process.env.WITNESS_EYE_OUT_DIR ?? "docs/evidence/witness-eye-20261216/screenshots";
const CONSOLE_DIR = process.env.WITNESS_EYE_CONSOLE_DIR ?? "docs/evidence/witness-eye-20261216/console";
const PERF_DIR = process.env.WITNESS_EYE_PERF_DIR ?? "docs/evidence/witness-eye-20261216/performance";
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(CONSOLE_DIR, { recursive: true });
mkdirSync(PERF_DIR, { recursive: true });

/**
 * The world reports "ready" only once the ambient layer has spawned. On a
 * software rasteriser that can take longer than a single 30s poll window, so
 * the readiness wait polls instead of using a single waitForFunction timeout.
 */
async function waitReady(page, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      return {
        hasDiag: Boolean(d),
        hasHandle: Boolean(d?.getHandle?.()),
        ambient: typeof d?.getAmbientState === "function" ? d.getAmbientState() : null,
      };
    }).catch(() => null);
    if (last?.hasDiag && last?.hasHandle && last?.ambient === "ready") return true;
    await page.waitForTimeout(1000);
  }
  throw new Error(`world not ready after ${timeoutMs}ms (last=${JSON.stringify(last)})`);
}

async function waitLivingPropsSettled(page, sceneId, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await page.evaluate((id) => {
      const scene = document.querySelector('[data-visual="living-seerah-world"]');
      const host = document.querySelector('[data-visual="world-canvas"]');
      const dataset = host instanceof HTMLElement ? host.dataset : null;
      const [loaded = 0, requested = 0] = (dataset?.worldLivingProps ?? "0/0").split("/").map(Number);
      const failed = Number(dataset?.worldLivingPropsFailed ?? 0);
      return {
        sceneMatches: scene?.getAttribute("data-scene") === id,
        livingSceneMatches: dataset?.worldLivingScene === id,
        loaded, requested, failed,
      };
    }, sceneId).catch(() => null);
    if (last?.sceneMatches && last?.livingSceneMatches
      && last.loaded + last.failed >= last.requested) {
      if (last.failed > 0 || last.loaded !== last.requested) {
        throw new Error(`living-world GLB props did not all load: ${JSON.stringify(last)}`);
      }
      return last;
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`living-world GLB props did not settle after ${timeoutMs}ms: ${JSON.stringify(last)}`);
}

const facts = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"));
const sceneIds = facts.scenes.map((s) => s.id).filter((id) => ONLY.length === 0 || ONLY.includes(id));

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});

const results = [];
// A true handset context is required: changing only the viewport does not
// change matchMedia("(pointer: coarse)") or mount the world's touch controls.
const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  locale: "ar",
  timezoneId: "Asia/Dubai",
  colorScheme: "dark",
});

for (const sceneId of sceneIds) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => failedRequests.push(`${req.url()} :: ${req.failure()?.errorText ?? ""}`));

  const started = Date.now();
  let diag = null;
  let mobileDiagnostics = null;
  let error = null;
  try {
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(page);
    const livingProps = await waitLivingPropsSettled(page, sceneId);
    // Let the scene settle (quality tier, LOD, distant gathering, HUD datasets).
    await page.waitForTimeout(4500);
    // Capture the authored vantage points too — entry is dark in some scenes
    // (Hira at night), so "landmark" and "landscape" carry the visual proof.
    for (const view of ["entry", "road", "landmark", "landscape"]) {
      await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1&view=${view}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitReady(page);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${OUT_DIR}/${sceneId}-${view}.png`, timeout: 30000 });
    }
    // Back to the entry pose for the diagnostic read + mobile pass.
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(page);
    await page.waitForTimeout(3000);
    diag = await page.evaluate((livingProps) => {
      const d = window.__seerahWorldDiag;
      const stats = typeof d.getAmbientStats === "function" ? d.getAmbientStats() : null;
      const host = document.querySelector("[data-scene]");
      const ds = host ? { ...host.dataset } : {};
      return {
        stats,
        audioState: typeof d.getAudioState === "function" ? d.getAudioState() : null,
        audioLayers: typeof d.getAudioLayers === "function" ? d.getAudioLayers().map((l) => ({ id: l.id, layer: l.layer, gain: Number(l.gain.toFixed(2)) })) : [],
        landmarkInteractions: typeof d.getLandmarkInteractionIds === "function" ? d.getLandmarkInteractionIds().length : 0,
        livingProps,
        dataset: ds,
      };
    }, livingProps);
    await page.screenshot({ path: `${OUT_DIR}/${sceneId}-desktop.png`, timeout: 30000 });
    // Real handset pass: a new Playwright context enables touch + coarse
    // pointer before React mounts, so the actual thumb controls are rendered.
    const mobilePage = await mobileContext.newPage();
    mobilePage.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(`mobile: ${msg.text()}`); });
    mobilePage.on("pageerror", (err) => pageErrors.push(`mobile: ${String(err)}`));
    mobilePage.on("requestfailed", (req) => failedRequests.push(`mobile: ${req.url()} :: ${req.failure()?.errorText ?? ""}`));
    await mobilePage.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(mobilePage);
    const mobileLivingProps = await waitLivingPropsSettled(mobilePage, sceneId);
    await mobilePage.waitForTimeout(1200);
    mobileDiagnostics = await mobilePage.evaluate(() => {
      const dock = document.querySelector('[data-world-dock="true"]');
      const rails = dock ? [...dock.querySelectorAll("[data-world-rail]")] : [];
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        primaryPointerCoarse: window.matchMedia("(pointer: coarse)").matches,
        anyPointerCoarse: window.matchMedia("(any-pointer: coarse)").matches,
        maxTouchPoints: navigator.maxTouchPoints,
        touchControls: Boolean(document.querySelector('[data-visual="world-touch-controls"]')),
        movementStick: Boolean(document.querySelector('[data-visual="world-touch-stick"]')),
        lookSurface: Boolean(document.querySelector('[data-visual="world-touch-look"]')),
        dockRails: rails.map((element) => ({
          name: element.dataset.worldRail ?? "unknown",
          flexWrap: getComputedStyle(element).flexWrap,
          overflowX: getComputedStyle(element).overflowX,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
        })),
      };
    });
    if (!mobileDiagnostics.primaryPointerCoarse || mobileDiagnostics.maxTouchPoints < 1
      || !mobileDiagnostics.touchControls || !mobileDiagnostics.movementStick || !mobileDiagnostics.lookSurface) {
      throw new Error(`true mobile input was not mounted: ${JSON.stringify(mobileDiagnostics)}`);
    }
    mobileDiagnostics.livingProps = mobileLivingProps;
    if (mobileDiagnostics.dockRails.length !== 3
      || mobileDiagnostics.dockRails.some((rail) => rail.flexWrap !== "nowrap" || rail.overflowX !== "auto")) {
      throw new Error(`mobile scene dock is not horizontally scrollable: ${JSON.stringify(mobileDiagnostics.dockRails)}`);
    }
    await mobilePage.screenshot({ path: `${OUT_DIR}/${sceneId}-mobile.png`, timeout: 30000 });
    await mobilePage.close();
  } catch (e) {
    error = String(e);
  }
  const loadMs = Date.now() - started;
  const rec = { sceneId, ok: !error, error, loadMs, diag, mobile: mobileDiagnostics, consoleErrors, pageErrors, failedRequests };
  results.push(rec);
  writeFileSync(`${CONSOLE_DIR}/${sceneId}.json`, JSON.stringify({ sceneId, consoleErrors, pageErrors, failedRequests }, null, 2), "utf8");
  writeFileSync(`${PERF_DIR}/${sceneId}.json`, JSON.stringify({ sceneId, loadMs, stats: diag?.stats ?? null, audio: diag?.audioState ?? null, audioLayers: diag?.audioLayers ?? null }, null, 2), "utf8");
  const s = diag?.stats;
  console.log(`${sceneId}: ${error ? `FAIL ${error}` : `ok ${loadMs}ms`} ${s ? `policy=${s.policy} humans=${s.humans} camels=${s.camels} horses=${s.horses} other=${s.otherAnimals} total=${s.total} distant=${s.distantGatheringSilhouettes ?? 0} quality=${s.qualityTier} drawCalls=${s.drawCalls} interactions=${diag.landmarkInteractions}` : ""} mobileCoarse=${mobileDiagnostics?.primaryPointerCoarse ?? false} touchControls=${mobileDiagnostics?.touchControls ?? false} errs=${consoleErrors.length + pageErrors.length}`);
  await context.close();
}
await mobileContext.close();
await browser.close();

// Merge with any previous run so a partial re-run (--only) never discards the
// evidence already captured for the scenes it did not visit.
const SUMMARY_PATH = process.env.WITNESS_EYE_SUMMARY_PATH ?? "docs/evidence/witness-eye-20261216/performance/runtime-summary.json";
let merged = results;
if (existsSync(SUMMARY_PATH)) {
  try {
    const previous = JSON.parse(readFileSync(SUMMARY_PATH, "utf8"));
    const byScene = new Map((previous.results ?? []).map((r) => [r.sceneId, r]));
    for (const r of results) byScene.set(r.sceneId, r);
    merged = [...byScene.values()].sort((a, b) => String(a.sceneId).localeCompare(String(b.sceneId)));
  } catch {
    merged = results;
  }
}
writeFileSync(SUMMARY_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results: merged }, null, 2), "utf8");
const failed = merged.filter((r) => !r.ok);
console.log(`\nSUMMARY scenes=${merged.length} ok=${merged.length - failed.length} failed=${failed.length}`);
process.exit(failed.length ? 1 : 0);
