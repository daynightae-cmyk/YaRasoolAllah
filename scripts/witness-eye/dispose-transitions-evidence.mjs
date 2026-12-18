/**
 * Dispose-after-10-transitions evidence for the Living Seerah World (QA stage 7).
 *
 * Drives ten real in-app scene switches through the rendered scene-selector
 * dock (real mouse clicks). Because those switches are client-side route
 * changes, each switch unmounts LivingSeerahWorld, which must stop ThreeRuntime,
 * dispose the scene graph, dispose the renderer and remove its canvas.
 *
 * Without touching product code, the harness wraps the live runtime's
 * `stop()`, `scene.dispose()` and `renderer.dispose()` on every arrival so the
 * disposal summary published by LivingSeerahWorld (`data-world-disposed-*`)
 * is captured even after the host element leaves the DOM. It also samples
 * renderer.info.memory, JS heap (with --expose-gc when available), canvas and
 * world-host counts after every arrival.
 *
 * Usage: node scripts/witness-eye/dispose-transitions-evidence.mjs --base http://127.0.0.1:3205
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/witness-eye-20261218/performance/dispose-10-transitions.json");
const STEPS = Number(getArg("steps", "10"));
const START_SCENE = getArg("scene", "desert-camp");
const SETTLE_MS = Number(getArg("settle-ms", "3000"));

mkdirSync(OUT.replace(/[\\/][^\\/]+$/, ""), { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--ignore-gpu-blocklist",
    "--use-angle=d3d11",
    "--enable-gpu",
    "--no-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--hide-scrollbars",
    "--mute-audio",
    "--js-flags=--expose-gc",
  ],
});

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(60000);

const consoleErrors = [];
const pageErrors = [];
const requestFailures = [];
page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 300)); });
page.on("pageerror", (err) => pageErrors.push(String(err).slice(0, 300)));
page.on("requestfailed", (req) => {
  const url = req.url();
  if (/fonts\.(googleapis|gstatic)\.com/.test(url)) return; // isolated-network font fetch, not an app failure
  requestFailures.push(`${url} :: ${req.failure()?.errorText ?? ""}`);
});

async function waitReady(expectedScene = null, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      const cfg = d?.getSceneConfig?.();
      return {
        hasDiag: Boolean(d),
        hasHandle: Boolean(d?.getHandle?.()),
        ambient: typeof d?.getAmbientState === "function" ? d.getAmbientState() : null,
        scene: cfg?.id ?? null,
        canvasCount: document.querySelectorAll("canvas").length,
        hostCount: document.querySelectorAll('[data-visual="world-canvas"]').length,
      };
    }).catch(() => null);
    if (
      last?.hasDiag && last?.hasHandle && last?.ambient === "ready" &&
      (!expectedScene || last.scene === expectedScene)
    ) return last;
    await page.waitForTimeout(400);
  }
  throw new Error(`world not ready (expected=${expectedScene}, last=${JSON.stringify(last)})`);
}

async function snapshot(label) {
  return page.evaluate((tag) => {
    const d = window.__seerahWorldDiag;
    const r = d?.runtime ?? null;
    const renderer = r?.renderer ?? null;
    const host = document.querySelector('[data-visual="world-canvas"]');
    const ds = host ? { ...host.dataset } : {};
    const keep = {};
    for (const [k, v] of Object.entries(ds)) if (/worldProfile|worldAmbient|worldDisposed/i.test(k)) keep[k] = v;
    if (typeof window.gc === "function") {
      try { window.gc(); } catch { /* ignore */ }
    }
    return {
      label: tag,
      scene: d?.getSceneConfig?.()?.id ?? null,
      url: location.pathname + location.search,
      stats: (() => { const s = d?.getAmbientStats?.(); return s ? { visibleEntities: s.visibleEntities, activeEntities: s.activeEntities, drawCalls: s.drawCalls, triangles: s.triangles, qualityTier: s.qualityTier, assetFailures: s.assetFailures } : null; })(),
      rendererMemory: renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures } : null,
      rendererRender: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null,
      rendererPrograms: renderer?.info?.programs?.length ?? null,
      heap: performance.memory ? {
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize,
      } : null,
      gcExposed: typeof window.gc === "function",
      domNodes: document.querySelectorAll("*").length,
      canvasCount: document.querySelectorAll("canvas").length,
      worldHosts: document.querySelectorAll('[data-visual="world-canvas"]').length,
      hostDataset: keep,
      disposeEvidence: window.__seerahDisposeEvidence ? {
        entries: window.__seerahDisposeEvidence.entries.length,
        stopCalls: window.__seerahDisposeEvidence.stopCalls ?? 0,
        sceneDisposeCalls: window.__seerahDisposeEvidence.sceneDisposeCalls ?? 0,
        rendererDisposeCalls: window.__seerahDisposeEvidence.rendererDisposeCalls ?? 0,
      } : null,
    };
  }, label);
}

/** Wrap the live runtime so its teardown records real disposal calls. */
async function installTeardownProbe() {
  return page.evaluate(() => {
    const w = window;
    w.__seerahDisposeEvidence ??= { entries: [], stopCalls: 0, sceneDisposeCalls: 0, rendererDisposeCalls: 0 };
    const ev = w.__seerahDisposeEvidence;
    const d = w.__seerahWorldDiag;
    const r = d?.runtime;
    if (!r || r.__teardownProbed) return Boolean(r);
    r.__teardownProbed = true;
    const liveSceneId = d?.getSceneConfig?.()?.id ?? null;
    const host = document.querySelector('[data-visual="world-canvas"]');
    const scene = r.scene;
    if (scene && typeof scene.dispose === "function") {
      const origSceneDispose = scene.dispose.bind(scene);
      scene.dispose = () => {
        ev.sceneDisposeCalls = (ev.sceneDisposeCalls ?? 0) + 1;
        let thrown = null;
        try { origSceneDispose(); } catch (error) { thrown = String(error); }
        const ds = host?.dataset ?? {};
        ev.entries.push({
          at: Date.now(),
          fromScene: liveSceneId,
          scene: ds.scene ?? liveSceneId,
          disposedObjects: ds.worldDisposedObjects ? Number(ds.worldDisposedObjects) : null,
          disposedGeometries: ds.worldDisposedGeometries ? Number(ds.worldDisposedGeometries) : null,
          disposedMaterials: ds.worldDisposedMaterials ? Number(ds.worldDisposedMaterials) : null,
          disposedTextures: ds.worldDisposedTextures ? Number(ds.worldDisposedTextures) : null,
          hostStillConnected: Boolean(host?.isConnected),
          hostInDom: host ? document.contains(host) : false,
          thrown,
        });
      };
    }
    const renderer = r.renderer;
    if (renderer && typeof renderer.dispose === "function") {
      const origRendererDispose = renderer.dispose.bind(renderer);
      renderer.dispose = () => {
        ev.rendererDisposeCalls = (ev.rendererDisposeCalls ?? 0) + 1;
        return origRendererDispose();
      };
    }
    if (typeof r.stop === "function") {
      const origStop = r.stop.bind(r);
      r.stop = () => {
        ev.stopCalls = (ev.stopCalls ?? 0) + 1;
        return origStop();
      };
    }
    return true;
  });
}

const liveErrorCount = () => consoleErrors.length + pageErrors.length + requestFailures.length;
const transitions = [];
let ok = true;
let failure = null;

try {
  await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(START_SCENE)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitReady(START_SCENE);
  await page.waitForTimeout(SETTLE_MS);
  await installTeardownProbe();
  const initial = await snapshot("initial");

  const sceneButtons = page.locator('nav[data-world-dock="true"] button:not([data-visual="world-viewpoint"])');
  const buttonCount = await sceneButtons.count();
  const dockTitles = [];
  for (let i = 0; i < buttonCount; i += 1) dockTitles.push((await sceneButtons.nth(i).getAttribute("title")) ?? (await sceneButtons.nth(i).textContent())?.trim() ?? "");

  let currentScene = initial.scene;
  for (let step = 1; step <= STEPS; step += 1) {
    const fromScene = currentScene;
    // Pick a dock button that is not the current scene; cycle deterministically.
    let clickedIndex = -1;
    let beforeDisposeEntries = 0;
    for (let offset = 1; offset <= buttonCount; offset += 1) {
      const idx = (step - 1 + offset) % buttonCount;
      const isCurrent = await sceneButtons.nth(idx).getAttribute("aria-current");
      if (isCurrent !== "true") { clickedIndex = idx; break; }
    }
    if (clickedIndex < 0) throw new Error("no non-current scene button found in dock");
    const clickedTitle = dockTitles[clickedIndex];
    const before = await snapshot(`before-${step}`);
    beforeDisposeEntries = before.disposeEvidence?.entries ?? 0;
    const startMs = Date.now();
    await sceneButtons.nth(clickedIndex).click();
    // Wait until the diag world reports a different scene id and is ready.
    const deadline = Date.now() + 120000;
    let arrived = null;
    let lastProbe = null;
    while (Date.now() < deadline) {
      lastProbe = await page.evaluate(() => {
        const d = window.__seerahWorldDiag;
        return {
          hasDiag: Boolean(d),
          scene: d?.getSceneConfig?.()?.id ?? null,
          ambient: typeof d?.getAmbientState === "function" ? d.getAmbientState() : null,
          hasHandle: Boolean(d?.getHandle?.()),
        };
      }).catch(() => null);
      if (lastProbe?.hasDiag && lastProbe?.hasHandle && lastProbe?.ambient === "ready" && lastProbe?.scene && lastProbe.scene !== fromScene) {
        arrived = lastProbe;
        break;
      }
      await page.waitForTimeout(400);
    }
    if (!arrived) throw new Error(`transition ${step} (${fromScene} -> dock[${clickedIndex}] "${clickedTitle}") did not arrive: ${JSON.stringify(lastProbe)} (url=${page.url()})`);
    const transitionMs = Date.now() - startMs;
    await page.waitForTimeout(SETTLE_MS);
    const probed = await installTeardownProbe();
    const after = await snapshot(`after-${step}`);
    const disposeNew = await page.evaluate((from) => {
      const ev = window.__seerahDisposeEvidence;
      return ev ? ev.entries.slice(from) : [];
    }, beforeDisposeEntries);
    transitions.push({
      step,
      from: fromScene,
      to: arrived.scene,
      dockButtonIndex: clickedIndex,
      dockButtonTitle: clickedTitle,
      transitionMs,
      probeInstalledOnNewRuntime: Boolean(probed),
      disposeEntries: disposeNew,
      before,
      after,
    });
    console.log(
      `step ${step}: ${fromScene} -> ${arrived.scene} (${transitionMs}ms) | disposedEntries=${disposeNew.length}` +
      (disposeNew[0] ? ` objects=${disposeNew[0].disposedObjects} geometries=${disposeNew[0].disposedGeometries} materials=${disposeNew[0].disposedMaterials} textures=${disposeNew[0].disposedTextures}` : "") +
      ` | stopCalls=${after.disposeEvidence?.stopCalls} sceneDisposeCalls=${after.disposeEvidence?.sceneDisposeCalls} rendererDisposeCalls=${after.disposeEvidence?.rendererDisposeCalls}` +
      ` | rendererMem=${JSON.stringify(after.rendererMemory)} heapMB=${after.heap ? (after.heap.usedJSHeapSize / 1048576).toFixed(1) : null}` +
      ` | canvases=${after.canvasCount} hosts=${after.worldHosts} | assetsFailures=${after.stats?.assetFailures}`,
    );
    currentScene = arrived.scene;
    if (after.stats?.assetFailures) throw new Error(`scene ${arrived.scene} reported assetFailures=${after.stats.assetFailures}`);
    if (after.worldHosts !== 1) throw new Error(`expected exactly 1 world host after transition ${step}, got ${after.worldHosts}`);
  }

  await page.screenshot({ path: OUT.replace(/\.json$/i, ".jpg"), type: "jpeg", quality: 70, timeout: 30000 }).catch(() => {});
  const finalSnapshot = await snapshot("final");
  const evAll = await page.evaluate(() => window.__seerahDisposeEvidence ?? null);

  const disposeEntries = transitions.flatMap((t) => t.disposeEntries);
  const totalDisposed = disposeEntries.reduce((sum, e) => sum + (e.disposedObjects ?? 0), 0);
  const assetsConsistent = disposeEntries.every((e) => e.thrown === null);
  const result = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    protocol: {
      startScene: START_SCENE,
      steps: STEPS,
      driver: "real mouse clicks on the rendered scene-selector dock (client-side SPA navigation)",
      probe: "runtime.stop / scene.dispose / renderer.dispose wrapped in-page; data-world-disposed-* read from the captured host element; --js-flags=--expose-gc for heap reads",
    },
    ok: Boolean(ok && transitions.length === STEPS && liveErrorCount() === 0 && disposeEntries.length >= STEPS && assetsConsistent),
    failure,
    dockTitles,
    initial,
    transitions,
    finalSnapshot,
    summary: {
      transitions: transitions.length,
      distinctScenesVisited: new Set([initial.scene, ...transitions.map((t) => t.to)]).size,
      stopCalls: evAll?.stopCalls ?? 0,
      sceneDisposeCalls: evAll?.sceneDisposeCalls ?? 0,
      rendererDisposeCalls: evAll?.rendererDisposeCalls ?? 0,
      disposeEntries: disposeEntries.length,
      totalDisposedObjects: totalDisposed,
      disposeSummaries: disposeEntries,
      assetsConsistent,
      errors: { consoleErrors, pageErrors, requestFailures },
      rendererMemory: [initial, ...transitions.map((t) => t.after), finalSnapshot].map((s) => s.rendererMemory),
      heapUsedBytes: [initial, ...transitions.map((t) => t.after), finalSnapshot].map((s) => s.heap?.usedJSHeapSize ?? null),
      canvasCounts: [initial, ...transitions.map((t) => t.after), finalSnapshot].map((s) => s.canvasCount),
      worldHostCounts: [initial, ...transitions.map((t) => t.after), finalSnapshot].map((s) => s.worldHosts),
      domNodes: [initial, ...transitions.map((t) => t.after), finalSnapshot].map((s) => s.domNodes),
      totalBaseLoadMs: transitions.reduce((sum, t) => sum + t.transitionMs, 0),
    },
  };
  writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  console.log(`\nSUMMARY ok=${result.ok} transitions=${result.summary.transitions} disposeEntries=${result.summary.disposeEntries}/${result.summary.sceneDisposeCalls} stopCalls=${result.summary.stopCalls} rendererDisposeCalls=${result.summary.rendererDisposeCalls} errors=${liveErrorCount()} -> ${OUT}`);
  if (!result.ok) process.exitCode = 1;
} catch (error) {
  failure = String(error);
  ok = false;
  const partial = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    ok: false,
    failure,
    transitions,
    errors: { consoleErrors, pageErrors, requestFailures },
  };
  writeFileSync(OUT, `${JSON.stringify(partial, null, 2)}\n`, "utf8");
  console.error(`FAILED: ${failure}`);
  process.exitCode = 1;
} finally {
  await context.close().catch(() => {});
  await browser.close().catch(() => {});
}
