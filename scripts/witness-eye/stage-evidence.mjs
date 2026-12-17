/**
 * Stage evidence — lean live verification for the remaining Witness Eye stages.
 *
 * For each scene it:
 *  - loads the real production build with ?diag=1
 *  - waits for the world + ambient layer to be ready
 *  - performs a REAL user gesture (keydown) so the opt-in audio engine unlocks
 *  - records honest diagnostics: population, living props, audio layers, draw calls
 *
 * Usage: node scripts/witness-eye/stage-evidence.mjs --base http://127.0.0.1:3211 [--only id1,id2]
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3211");
const ONLY = getArg("only", "").split(",").filter(Boolean);
const OUT_DIR = "docs/evidence/witness-eye-20261216/screenshots";
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync("docs/evidence/witness-eye-20261216/performance", { recursive: true });

async function waitReady(page, timeoutMs = 120000) {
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

const facts = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"));
const sceneIds = facts.scenes.map((s) => s.id).filter((id) => ONLY.length === 0 || ONLY.includes(id));

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=user-gesture-required"],
});

const results = [];
for (const sceneId of sceneIds) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => failedRequests.push(`${req.url()} :: ${req.failure()?.errorText ?? ""}`));

  const started = Date.now();
  let diag = null;
  let error = null;
  try {
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(page);
    await page.waitForTimeout(2500);

    // Real user gesture — the same keydown path a visitor uses.
    await page.keyboard.press("KeyW");
    await page.waitForTimeout(1500);

    diag = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      const stats = typeof d.getAmbientStats === "function" ? d.getAmbientStats() : null;
      return {
        stats,
        audioState: typeof d.getAudioState === "function" ? d.getAudioState() : null,
        audioLayers: typeof d.getAudioLayers === "function"
          ? d.getAudioLayers().map((l) => ({ id: l.id, layer: l.layer, gain: Number(l.gain.toFixed(2)), source: l.source }))
          : [],
        audioProfile: typeof d.getAudioProfile === "function" ? d.getAudioProfile() : null,
        landmarkInteractions: typeof d.getLandmarkInteractionIds === "function" ? d.getLandmarkInteractionIds().length : 0,
      };
    });
    await page.screenshot({ path: `${OUT_DIR}/${sceneId}-stage-desktop.png`, timeout: 30000 });
  } catch (e) {
    error = String(e);
  }
  const rec = { sceneId, ok: !error, error, loadMs: Date.now() - started, diag, consoleErrors, pageErrors, failedRequests };
  results.push(rec);
  const s = diag?.stats;
  console.log(`${sceneId}: ${error ? `FAIL ${error}` : "ok"} ${s ? `=humans:${s.humans} total:${s.total} fail:${s.assetFailures} policy:${s.policy} distant:${s.distantGatheringSilhouettes ?? 0} draw:${s.drawCalls}` : ""} audio=${diag?.audioState?.state} unlocked=${diag?.audioState?.unlocked} layers=${diag?.audioLayers?.length ?? 0} errs=${consoleErrors.length + pageErrors.length + failedRequests.length}`);
  await context.close();
}

await browser.close();

const SUMMARY_PATH = "docs/evidence/witness-eye-20261216/performance/stage-summary.json";
let merged = results;
if (existsSync(SUMMARY_PATH)) {
  try {
    const previous = JSON.parse(readFileSync(SUMMARY_PATH, "utf8"));
    const byScene = new Map((previous.results ?? []).map((r) => [r.sceneId, r]));
    for (const r of results) byScene.set(r.sceneId, r);
    merged = [...byScene.values()].sort((a, b) => String(a.sceneId).localeCompare(String(b.sceneId)));
  } catch { merged = results; }
}
writeFileSync(SUMMARY_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results: merged }, null, 2), "utf8");
const failed = merged.filter((r) => !r.ok);
console.log(`\nSUMMARY scenes=${merged.length} ok=${merged.length - failed.length} failed=${failed.length}`);
process.exit(failed.length ? 1 : 0);
