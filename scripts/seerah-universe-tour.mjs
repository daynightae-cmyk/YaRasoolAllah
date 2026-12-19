#!/usr/bin/env node
/**
 * seerah-universe-tour.mjs — deterministic Eye of the Witness scene tour.
 *
 * P02a harness. Drives the merged universe shell through a fixed tour:
 *   Badr entry -> fixed ENU teleport -> station travel to desert-camp ->
 *   dock travel to Uhud -> shell exit.
 * At every stop it captures a composited screenshot plus the page-owned World
 * Core snapshot (phase, scene, disposals, floating-origin measurements and
 * published coordinates). Nothing is judged on source text: the report is a
 * runtime record.
 *
 * Determinism contract (see docs/seerah-universe/benchmarks/targets.md):
 *   - fixed viewport 1440x900, DPR 1, dark scheme, ar locale, Asia/Riyadh;
 *   - fixed scene route, fixed teleport target and fixed travel buttons;
 *   - stable fields are compared by scripts/seerah-universe-tour-compare.mjs;
 *   - timings, timestamps and screenshot bytes are recorded but never compared.
 *
 * Environment:
 *   BASE_URL         server origin (default http://127.0.0.1:3200)
 *   OUT_DIR          report + screenshot directory (default artifacts/seerah-universe-tour/run)
 *   TOUR_RUN_ID      label written into the report (default "run")
 *   SEERAH_TOUR_GL   "swiftshader" (default) or "hardware"
 *   CHROME_PATH      optional Chrome/Chromium executable (CI system Chrome)
 *   TOUR_SETTLE_MS   settle delay after ready (default 1200)
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3200 OUT_DIR=artifacts/seerah-universe-tour/run-1 \
 *     TOUR_RUN_ID=run-1 node scripts/seerah-universe-tour.mjs
 */
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/seerah-universe-tour/run");
const RUN_ID = process.env.TOUR_RUN_ID ?? "run";
const GL_MODE = process.env.SEERAH_TOUR_GL ?? "swiftshader";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const SETTLE_MS = Number(process.env.TOUR_SETTLE_MS ?? 1200);
const VIEWPORT = { width: 1440, height: 900 };
const DEVICE_SCALE_FACTOR = 1;
const ROUTE = "/seerah/universe?universe=1&scene=badr-valley&view=entry&diag=1";
const TELEPORT = { x: -80, z: 0, minTravelMeters: 50 };
const READY_TIMEOUT_MS = 120000;

mkdirSync(OUT, { recursive: true });

const round = (value, digits = 3) =>
  typeof value === "number" && Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
const num = (value) => (value === undefined || value === null || value === "" ? null : Number(value));
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function pngInfo(buffer) {
  if (buffer.length < 24 || buffer.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const checks = [];
const record = (name, pass, detail) => {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}`);
  if (!pass) console.log(`      ${JSON.stringify(detail).slice(0, 500)}`);
};

const consoleErrors = [];
const failedRequests = [];
const screenshotErrors = [];
const steps = [];
const startedAt = new Date().toISOString();
const t0 = Date.now();

const launchArgs = [
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--hide-scrollbars",
];
if (process.env.CI) launchArgs.push("--no-sandbox", "--disable-dev-shm-usage");
if (GL_MODE === "swiftshader") {
  launchArgs.push("--use-gl=swiftshader", "--enable-unsafe-swiftshader");
}

const browser = await chromium.launch({ executablePath: CHROME_PATH, args: launchArgs });
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: DEVICE_SCALE_FACTOR,
  locale: "ar",
  timezoneId: "Asia/Riyadh",
  colorScheme: "dark",
});
await context.addInitScript(() => {
  try {
    localStorage.setItem("institution-welcome-seen", "true");
    localStorage.setItem("preferred-language", "ar");
    sessionStorage.setItem("yra-splash", "1");
  } catch {
    /* storage can be unavailable before a document exists */
  }
});
const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text().slice(0, 400));
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${String(error).slice(0, 400)}`));
page.on("requestfailed", (request) => {
  failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ""}`);
});
page.on("response", (response) => {
  if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
});

const cdp = await context.newCDPSession(page);
const screenshot = async (name) => {
  try {
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    const buffer = Buffer.from(data, "base64");
    writeFileSync(resolve(OUT, name), buffer);
    const info = pngInfo(buffer);
    return { file: name, bytes: buffer.length, sha256: sha256(buffer), ...(info ?? { width: null, height: null }) };
  } catch (error) {
    screenshotErrors.push(`${name}: ${String(error).slice(0, 200)}`);
    return { file: name, error: String(error).slice(0, 200) };
  }
};

const probe = () =>
  page.evaluate(() => {
    const diagnostics = globalThis.__seerahUniverseP02;
    const core = diagnostics?.snapshot?.() ?? null;
    const host = document.querySelector('[data-visual="world-canvas"]');
    const dataset = host instanceof HTMLElement ? { ...host.dataset } : {};
    return {
      href: globalThis.location.href,
      pathname: globalThis.location.pathname,
      universe: new URLSearchParams(globalThis.location.search).get("universe"),
      scene:
        document.querySelector('[data-visual="living-seerah-world"]')?.getAttribute("data-scene") ?? null,
      canvasCount: document.querySelectorAll("canvas").length,
      core,
      dataset,
    };
  });

async function waitForScene(sceneId, timeout = READY_TIMEOUT_MS) {
  await page.waitForFunction(
    (id) => {
      const snapshot = globalThis.__seerahUniverseP02?.snapshot?.();
      return snapshot?.phase === "ready" && snapshot?.sceneId === id;
    },
    sceneId,
    { timeout, polling: 250 },
  );
  // World Core readiness and the page's WGS84 publication are separate
  // commits. Wait for the destination's own anchor state before capturing it:
  // an anchored scene must publish its coordinates, and an unanchored scene
  // must publish the explicit no-claim (no coordinates inherited from the
  // previous scene). A previous scene's dataset or an early null must never
  // enter the comparison.
  await page.waitForFunction(
    (id) => {
      const snapshot = globalThis.__seerahUniverseP02?.snapshot?.();
      const scene = document.querySelector('[data-visual="living-seerah-world"]');
      const host = document.querySelector('[data-visual="world-canvas"]');
      const dataset = host instanceof HTMLElement ? host.dataset : null;
      if (!dataset) return false;
      const anchored = dataset.worldGeoAnchored;
      const hasGeo = Number.isFinite(Number(dataset.worldGeoLat))
        && Number.isFinite(Number(dataset.worldGeoLng))
        && Boolean(dataset.worldGeoPrecision);
      const noClaim = !dataset.worldGeoLat && !dataset.worldGeoLng && !dataset.worldGeoPrecision;
      return snapshot?.phase === "ready"
        && snapshot?.sceneId === id
        && scene?.getAttribute("data-scene") === id
        && (anchored === "true" ? hasGeo : anchored === "false" && noClaim);
    },
    sceneId,
    { timeout, polling: 250 },
  );
  // Scene Core may be ready while manifest-backed animal/market GLBs are
  // still streaming. Never capture an "empty" world before its props settle.
  await page.waitForFunction(
    (id) => {
      const scene = document.querySelector('[data-visual="living-seerah-world"]');
      const host = document.querySelector('[data-visual="world-canvas"]');
      const dataset = host instanceof HTMLElement ? host.dataset : null;
      const [loaded = 0, requested = 0] = (dataset?.worldLivingProps ?? "").split("/").map(Number);
      const failed = Number(dataset?.worldLivingPropsFailed ?? 0);
      return scene?.getAttribute("data-scene") === id
        && dataset?.worldLivingScene === id
        && Number.isFinite(loaded)
        && Number.isFinite(requested)
        && loaded + failed >= requested;
    },
    sceneId,
    { timeout: 45000, polling: 250 },
  );
  const propResult = await page.evaluate(() => {
    const scene = document.querySelector('[data-visual="living-seerah-world"]');
    const host = document.querySelector('[data-visual="world-canvas"]');
    const dataset = host instanceof HTMLElement ? host.dataset : null;
    const [loaded = 0, requested = 0] = (dataset?.worldLivingProps ?? "0/0").split("/").map(Number);
    const failed = Number(dataset?.worldLivingPropsFailed ?? 0);
    return { sceneId: scene?.getAttribute("data-scene") ?? null, livingScene: dataset?.worldLivingScene ?? null, loaded, requested, failed };
  });
  if (propResult.failed > 0 || propResult.loaded !== propResult.requested) {
    throw new Error(`living-world GLB props failed to settle: ${JSON.stringify(propResult)}`);
  }
  await page.waitForTimeout(SETTLE_MS);
}

function stableOf(snapshot, dataset) {
  return {
    phase: snapshot?.phase ?? null,
    sceneId: snapshot?.sceneId ?? null,
    loadCount: snapshot?.loadCount ?? null,
    readyCount: snapshot?.readyCount ?? null,
    unloadCount: snapshot?.unloadCount ?? null,
    origin: snapshot?.origin
      ? {
          travelledMeters: round(snapshot.origin.travelledMeters),
          maxDistanceMeters: round(snapshot.origin.maxDistanceMeters),
          thresholdMeters: snapshot.origin.thresholdMeters ?? null,
          rebases: snapshot.origin.rebases ?? null,
        }
      : null,
    disposals: (snapshot?.disposals ?? []).map((disposal) => ({
      sceneId: disposal.sceneId ?? null,
      trackedResources: disposal.trackedResources ?? null,
      disposedResources: disposal.disposedResources ?? null,
      residualGeometries: disposal.residualGeometries ?? null,
      residualTextures: disposal.residualTextures ?? null,
      clean: disposal.clean ?? null,
    })),
    geo: {
      lat: round(num(dataset.worldGeoLat), 6),
      lng: round(num(dataset.worldGeoLng), 6),
      precision: dataset.worldGeoPrecision ?? null,
    },
    livingProps: dataset.worldLivingProps ?? "0/0",
    livingPropsFailed: Number(dataset.worldLivingPropsFailed ?? 0),
    runtimeState: dataset.threeRuntimeState ?? null,
    ambientState: dataset.worldAmbientState ?? null,
  };
}

async function captureStep(id, extra = {}) {
  const state = await probe();
  const shot = await screenshot(`${String(steps.length).padStart(2, "0")}-${id}.png`);
  const step = {
    id,
    capturedAt: new Date().toISOString(),
    pathname: state.pathname,
    universe: state.universe,
    scene: state.scene,
    canvasCount: state.canvasCount,
    screenshot: shot,
    stable: stableOf(state.core, state.dataset),
    // Frame-sampled values are useful performance/diagnostic evidence, but
    // they vary with capture timing and are intentionally not determinism keys.
    measurements: {
      originMaxDistanceMeters: round(state.core?.origin?.maxDistanceMeters),
    },
    ...extra,
  };
  steps.push(step);
  return step;
}

const report = {
  schemaVersion: "1.0.0",
  kind: "seerah-universe-tour",
  runId: RUN_ID,
  base: BASE,
  route: ROUTE,
  environment: {
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    locale: "ar",
    timezoneId: "Asia/Riyadh",
    colorScheme: "dark",
    glMode: GL_MODE,
    chromePath: CHROME_PATH ?? null,
  },
  startedAt,
  steps,
  checks,
  consoleErrors,
  failedRequests,
  screenshotErrors,
};
let fatal = null;

try {
  await page.goto(`${BASE}${ROUTE}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  report.environment.userAgent = await page.evaluate(() => navigator.userAgent);
  report.environment.browserVersion = browser.version();

  await waitForScene("badr-valley");
  const entry = await captureStep("badr-entry");
  record("tour entered Badr through the universe shell", entry.pathname === "/seerah/universe" && entry.universe === "1", {
    pathname: entry.pathname,
    universe: entry.universe,
    scene: entry.scene,
    phase: entry.stable.phase,
  });
  record("Badr world is ready and rendered", entry.stable.phase === "ready" && entry.stable.sceneId === "badr-valley" && entry.canvasCount >= 1, {
    phase: entry.stable.phase,
    sceneId: entry.stable.sceneId,
    canvasCount: entry.canvasCount,
    runtimeState: entry.stable.runtimeState,
  });

  const teleport = await page.evaluate((target) => {
    const diagnostics = globalThis.__seerahWorldDiag;
    const handle = diagnostics?.getHandle?.();
    const THREE = diagnostics?.getTHREE?.();
    if (!handle || !THREE) return null;
    const state = handle.getPlayerState();
    const before = globalThis.__seerahUniverseP02?.snapshot?.()?.origin?.travelledMeters ?? 0;
    handle.setPlayerPosition(new THREE.Vector3(target.x, state.position.y, target.z));
    return {
      from: { x: state.position.x, z: state.position.z },
      target,
      travelledBefore: before,
    };
  }, TELEPORT);
  if (teleport) {
    await page.waitForFunction(
      (minimum) => (globalThis.__seerahUniverseP02?.snapshot?.()?.origin?.travelledMeters ?? 0) >= minimum,
      teleport.travelledBefore + TELEPORT.minTravelMeters,
      { timeout: READY_TIMEOUT_MS, polling: 250 },
    );
    await page.waitForTimeout(600);
  }
  const teleported = await captureStep("badr-teleport", { teleport });
  const travelled =
    (teleported.stable.origin?.travelledMeters ?? 0) - (teleport?.travelledBefore ?? 0);
  record(
    "fixed teleport produced a measured displacement",
    Boolean(teleport && travelled >= TELEPORT.minTravelMeters && teleported.stable.origin?.maxDistanceMeters >= TELEPORT.minTravelMeters),
    { teleport, travelled, origin: teleported.stable.origin },
  );
  record(
    "Badr coordinates stay on the Badr anchor after teleport",
    Math.abs((teleported.stable.geo.lat ?? 0) - 23.78) < 0.05 && Math.abs((teleported.stable.geo.lng ?? 0) - 38.79) < 0.05,
    teleported.stable.geo,
  );

  await page.evaluate(() => {
    const button = document.querySelector('[aria-label="سجل المحطات"]');
    if (button instanceof HTMLElement) button.click();
  });
  await page.waitForTimeout(600);
  const stationClicked = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll("button")];
    const target = buttons.find((button) => button.textContent?.includes("درب الصحراء"));
    if (!target) return null;
    target.click();
    return target.textContent?.trim().slice(0, 80) ?? "clicked";
  });
  if (stationClicked) await waitForScene("desert-camp");
  const desert = await captureStep("desert-camp", { stationClicked });
  record("station travel reached the authored desert-camp scene", Boolean(stationClicked) && desert.stable.sceneId === "desert-camp", {
    stationClicked,
    sceneId: desert.stable.sceneId,
    phase: desert.stable.phase,
  });
  record("station travel kept the universe route and flag", desert.pathname === "/seerah/universe" && desert.universe === "1", {
    pathname: desert.pathname,
    universe: desert.universe,
  });

  const dockClicked = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll("[data-world-dock] button")];
    const target = buttons.find((button) => button.getAttribute("aria-label")?.includes("جبل أحد"));
    if (!target) return null;
    target.click();
    return target.getAttribute("aria-label");
  });
  if (dockClicked) await waitForScene("uhud-mountain");
  const uhud = await captureStep("uhud-mountain", { dockClicked });
  record("dock travel reached the authored Uhud scene", Boolean(dockClicked) && uhud.stable.sceneId === "uhud-mountain", {
    dockClicked,
    sceneId: uhud.stable.sceneId,
    phase: uhud.stable.phase,
  });
  record("dock travel kept the universe route and flag", uhud.pathname === "/seerah/universe" && uhud.universe === "1", {
    pathname: uhud.pathname,
    universe: uhud.universe,
  });

  const disposals = uhud.stable.disposals;
  record("two scene unloads emitted disposal reports", disposals.length === 2, disposals);
  record(
    "every disposal accounted for its tracked resources",
    disposals.length > 0 &&
      disposals.every(
        (disposal) =>
          disposal.trackedResources > 0 &&
          disposal.disposedResources === disposal.trackedResources &&
          disposal.residualGeometries === 0,
      ),
    disposals,
  );
  // P02's accepted pre-dispose limitation: one residual texture keeps
  // `clean:false` in the report. It is recorded, not hidden, and not treated as
  // a P02a regression. `residualGeometries` must still return to zero.
  record(
    "known residual texture is recorded without claiming clean disposal",
    disposals.every((disposal) => disposal.residualTextures === 1 && disposal.clean === false),
    disposals.map((disposal) => ({
      sceneId: disposal.sceneId,
      residualTextures: disposal.residualTextures,
      clean: disposal.clean,
    })),
  );

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => Boolean(globalThis.__seerahUniverseP02Final), null, {
    timeout: 30000,
    polling: 250,
  });
  const exitShot = await screenshot("04-after-exit.png");
  const finalState = await page.evaluate(() => ({
    href: globalThis.location.href,
    pathname: globalThis.location.pathname,
    diagnostics: Boolean(globalThis.__seerahUniverseP02),
    final: globalThis.__seerahUniverseP02Final ?? null,
  }));
  report.final = {
    href: finalState.href,
    pathname: finalState.pathname,
    diagnosticsRemoved: finalState.diagnostics === false,
    phase: finalState.final?.snapshot?.phase ?? null,
    loadCount: finalState.final?.snapshot?.loadCount ?? null,
    unloadCount: finalState.final?.snapshot?.unloadCount ?? null,
    eventTypes: (finalState.final?.events ?? []).map((event) => event.type),
    screenshot: exitShot,
  };
  record(
    "leaving the shell disposed the world core",
    report.final.phase === "disposed" && report.final.loadCount === report.final.unloadCount,
    report.final,
  );
  record("shell diagnostics were removed after exit", report.final.diagnosticsRemoved === true, {
    pathname: report.final.pathname,
    diagnosticsRemoved: report.final.diagnosticsRemoved,
  });
  record(
    "lifecycle log captured load, ready and unload",
    report.final.eventTypes.includes("load-started") &&
      report.final.eventTypes.includes("scene-ready") &&
      report.final.eventTypes.includes("scene-unloaded") &&
      report.final.eventTypes.includes("disposed"),
    report.final.eventTypes,
  );

  const shots = [...steps.map((step) => step.screenshot), exitShot];
  record(
    "all tour screenshots were captured at the fixed viewport",
    shots.every((shot) => !shot.error && shot.width === VIEWPORT.width && shot.height === VIEWPORT.height && shot.bytes > 20000),
    shots.map((shot) => ({ file: shot.file, width: shot.width, height: shot.height, bytes: shot.bytes, error: shot.error ?? null })),
  );
} catch (error) {
  fatal = String(error).slice(0, 1200);
  record("tour completed without an exception", false, fatal);
} finally {
  report.finishedAt = new Date().toISOString();
  report.durationMs = Date.now() - t0;
  report.consoleErrors = consoleErrors;
  report.failedRequests = failedRequests;
  report.screenshotErrors = screenshotErrors;
  report.fatal = fatal;
  report.passed =
    fatal === null &&
    checks.every((check) => check.pass) &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0 &&
    screenshotErrors.length === 0;
  writeFileSync(resolve(OUT, "tour.json"), JSON.stringify(report, null, 2));
  // SwiftShader occasionally keeps a compositor handle after the last frame;
  // never let a hung browser close strand the next tour run.
  await Promise.race([browser.close(), new Promise((resolveClose) => setTimeout(resolveClose, 15000))]);
}

const passed = checks.filter((check) => check.pass).length;
console.log(`\n${passed}/${checks.length} checks passed`);
console.log(`console errors: ${consoleErrors.length}; failed requests: ${failedRequests.length}`);
console.log(`report: ${resolve(OUT, "tour.json")}`);
process.exit(report.passed ? 0 : 1);
