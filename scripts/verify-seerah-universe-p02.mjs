/**
 * verify-seerah-universe-p02.mjs — Eye of the Witness P02 runtime evidence.
 *
 * Drives the real universe shell in Chromium and verifies, against the running
 * world rather than source text:
 * - the page-owned world core reaches `ready` for a real scene;
 * - the floating-origin tracker measures actual player displacement;
 * - coordinates convert the player position using the scene anchor;
 * - in-world station travel and the dock keep the universe route + flag;
 * - every scene unload emits a disposal report with tracked/disposed counts;
 * - unmounting the shell disposes the core and publishes a final snapshot.
 *
 * Environment variables:
 *   BASE_URL  dev server origin (default http://127.0.0.1:3000)
 *   OUT_DIR   screenshot + report directory (default artifacts/seerah-universe-p02)
 *
 * Usage: BASE_URL=http://127.0.0.1:3200 node scripts/verify-seerah-universe-p02.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/seerah-universe-p02");
mkdirSync(OUT, { recursive: true });

const checks = [];
const record = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  args: [
    "--use-gl=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text().slice(0, 400));
});
page.on("pageerror", (error) => consoleErrors.push("pageerror: " + String(error).slice(0, 400)));
page.on("requestfailed", (request) => {
  failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ""}`);
});
page.on("response", (response) => {
  if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
});

const probe = () =>
  page.evaluate(() => {
    const diagnostics = globalThis.__seerahUniverseP02;
    const host = globalThis.document.querySelector('[data-visual="world-canvas"]');
    const dataset = host instanceof globalThis.HTMLElement ? { ...host.dataset } : {};
    return {
      href: globalThis.location.href,
      pathname: globalThis.location.pathname,
      universe: new URLSearchParams(globalThis.location.search).get("universe"),
      scene: globalThis.document.querySelector('[data-visual="living-seerah-world"]')?.getAttribute("data-scene") ?? null,
      canvasCount: globalThis.document.querySelectorAll("canvas").length,
      core: diagnostics?.snapshot?.() ?? null,
      events: diagnostics?.events?.() ?? [],
      dataset,
    };
  });

async function waitForScene(sceneId, timeout = 90000) {
  await page.waitForFunction(
    (id) => {
      const snapshot = globalThis.__seerahUniverseP02?.snapshot?.();
      return snapshot?.phase === "ready" && snapshot?.sceneId === id;
    },
    sceneId,
    { timeout, polling: 250 },
  );
  await sleep(1800);
}

const report = { base: BASE, checks, consoleErrors, failedRequests, phases: {}, screenshotErrors: [] };
// Playwright's screenshot waits for fonts and can stall for a minute under
// swiftshader in a loaded headless browser. CDP captures the drawn surface
// directly, which is the evidence we actually need.
const cdp = await context.newCDPSession(page);
const screenshot = async (name) => {
  try {
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(resolve(OUT, name), Buffer.from(data, "base64"));
  } catch (error) {
    report.screenshotErrors.push(`${name}: ${String(error).slice(0, 200)}`);
  }
};
try {
  await page.goto(`${BASE}/seerah/universe?universe=1&scene=badr-valley&view=entry&diag=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await waitForScene("badr-valley");

  const initial = await probe();
  report.phases.initial = initial;
  record(
    "world core reaches ready on the universe route",
    initial.core?.phase === "ready" && initial.core?.sceneId === "badr-valley",
    initial.core,
  );
  record("universe route and flag are preserved on entry", initial.pathname === "/seerah/universe" && initial.universe === "1", {
    pathname: initial.pathname,
    universe: initial.universe,
  });
  record("one WebGL world is mounted", initial.canvasCount >= 1 && initial.dataset.threeRuntimeState === "running", {
    canvasCount: initial.canvasCount,
    runtime: initial.dataset.threeRuntimeState,
  });

  await page.waitForFunction(
    () => Boolean(globalThis.__seerahUniverseP02?.snapshot()?.origin),
    null,
    { timeout: 120000, polling: 250 },
  );
  await screenshot("00-badr-entry.png");
  await page.evaluate(() => {
    const host = globalThis.document.querySelector('[data-visual="living-seerah-world"]');
    if (host instanceof globalThis.HTMLElement) host.focus();
  });
  const walkBefore = await probe();
  await page.keyboard.down("w");
  await sleep(800);
  await page.keyboard.up("w");
  await sleep(600);
  const walkAfter = await probe();
  report.phases.walkBefore = walkBefore;
  report.phases.walkAfter = walkAfter;

  // Headless swiftshader can take seconds per frame, so a key-hold alone is
  // not a reliable distance probe. Use the world's own supported teleport API
  // (the same one arrival poses use), then wait for the per-frame tracker to
  // measure the new position. The target is inside Badr's 180 m bounds.
  const teleportProbe = await page.evaluate(() => {
    const diagnostics = globalThis.__seerahWorldDiag;
    const handle = diagnostics?.getHandle?.();
    const THREE = diagnostics?.getTHREE?.();
    if (!handle || !THREE) return null;
    const state = handle.getPlayerState();
    const from = { x: state.position.x, z: state.position.z };
    const originBefore = globalThis.__seerahUniverseP02?.snapshot()?.origin;
    const target = new THREE.Vector3(-80, state.position.y, 0);
    handle.setPlayerPosition(target);
    return {
      from,
      to: { x: -80, z: 0 },
      travelledBefore: originBefore?.travelledMeters ?? 0,
    };
  });
  const beforeTeleport = await probe();
  const travelledBefore = teleportProbe?.travelledBefore ?? 0;
  if (teleportProbe) {
    await page.waitForFunction(
      (minimum) => {
        const origin = globalThis.__seerahUniverseP02?.snapshot()?.origin;
        return Boolean(origin && origin.travelledMeters >= minimum);
      },
      travelledBefore + 50,
      { timeout: 120000, polling: 250 },
    );
  }
  const afterTeleport = await probe();
  report.phases.teleportProbe = teleportProbe;
  report.phases.beforeTeleport = beforeTeleport;
  report.phases.afterTeleport = afterTeleport;
  const walked = afterTeleport.core?.origin;
  const travelledDelta = (walked?.travelledMeters ?? 0) - travelledBefore;
  record(
    "floating origin measures a real runtime displacement",
    Boolean(teleportProbe && walked && travelledDelta >= 50 && walked.maxDistanceMeters >= 50),
    { teleportProbe, travelledDelta, walked },
  );
  record(
    "origin policy is declared and rebases honestly reported",
    Boolean(walked && walked.thresholdMeters === 4096 && walked.rebases === 0),
    walked,
  );
  record(
    "player coordinates are published from the scene anchor",
    Boolean(afterTeleport.dataset.worldGeoLat && afterTeleport.dataset.worldGeoLng),
    {
      lat: afterTeleport.dataset.worldGeoLat,
      lng: afterTeleport.dataset.worldGeoLng,
      precision: afterTeleport.dataset.worldGeoPrecision,
    },
  );
  const lat = Number(afterTeleport.dataset.worldGeoLat);
  const lng = Number(afterTeleport.dataset.worldGeoLng);
  record(
    "Badr coordinates stay on the Badr anchor",
    Math.abs(lat - 23.78) < 0.05 && Math.abs(lng - 38.79) < 0.05,
    { lat, lng },
  );
  await screenshot("01-badr-after-walk.png");

  // In-world station log: the exact path that used to drop the universe flag.
  await page.evaluate(() => {
    const button = globalThis.document.querySelector('[aria-label="سجل المحطات"]');
    if (button instanceof globalThis.HTMLElement) button.click();
  });
  await sleep(600);
  const stationClicked = await page.evaluate(() => {
    const buttons = [...globalThis.document.querySelectorAll("button")];
    const target = buttons.find((button) => button.textContent?.includes("درب الصحراء"));
    if (!target) return null;
    target.click();
    return target.textContent?.trim().slice(0, 80) ?? "clicked";
  });
  record("station log exposes the authored travel gate", Boolean(stationClicked), stationClicked);
  if (stationClicked) {
    await waitForScene("desert-camp");
    const afterStation = await probe();
    report.phases.afterStationTravel = afterStation;
    record(
      "in-world travel keeps /seerah/universe and universe=1",
      afterStation.pathname === "/seerah/universe" && afterStation.universe === "1",
      { pathname: afterStation.pathname, universe: afterStation.universe, scene: afterStation.scene },
    );
    record(
      "first scene unload emitted a disposal report",
      afterStation.core?.disposals?.length === 1,
      afterStation.core?.disposals?.[0] ?? null,
    );
    record(
      "un-anchored scene publishes no coordinate claim",
      !afterStation.dataset.worldGeoLat && !afterStation.dataset.worldGeoLng,
      {
        geoLat: afterStation.dataset.worldGeoLat ?? null,
        geoLng: afterStation.dataset.worldGeoLng ?? null,
        precision: afterStation.dataset.worldGeoPrecision ?? null,
      },
    );
    const disposal = afterStation.core?.disposals?.[0];
    record(
      "disposal report accounts for tracked resources",
      Boolean(disposal && disposal.trackedResources > 0 && disposal.disposedResources === disposal.trackedResources),
      disposal,
    );
    record(
      "disposal report returns GPU geometries to the baseline",
      Boolean(disposal && disposal.residualGeometries === 0),
      disposal ? { residualGeometries: disposal.residualGeometries, memoryEnd: disposal.memoryAtEnd } : null,
    );
  }

  // Dock travel: the page-owned scene switcher must also stay in the shell.
  const dockClicked = await page.evaluate(() => {
    const buttons = [...globalThis.document.querySelectorAll("[data-world-dock] button")];
    const target = buttons.find((button) => button.getAttribute("aria-label")?.includes("جبل أحد"));
    if (!target) return null;
    target.click();
    return target.getAttribute("aria-label");
  });
  record("dock exposes the authored Uhud scene", Boolean(dockClicked), dockClicked);
  if (dockClicked) {
    await waitForScene("uhud-mountain");
    const afterDock = await probe();
    report.phases.afterDockTravel = afterDock;
    record(
      "dock travel keeps /seerah/universe and universe=1",
      afterDock.pathname === "/seerah/universe" && afterDock.universe === "1",
      { pathname: afterDock.pathname, universe: afterDock.universe, scene: afterDock.scene },
    );
    record(
      "second scene unload emitted a second disposal report",
      afterDock.core?.disposals?.length === 2,
      afterDock.core?.disposals?.map((item) => ({
        sceneId: item.sceneId,
        tracked: item.trackedResources,
        disposed: item.disposedResources,
        residualGeometries: item.residualGeometries,
        residualTextures: item.residualTextures,
        clean: item.clean,
      })) ?? null,
    );
    await screenshot("02-uhud-after-dock-travel.png");
  }

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => Boolean(globalThis.__seerahUniverseP02Final), null, { timeout: 30000, polling: 250 });
  const final = await page.evaluate(() => ({
    href: globalThis.location.href,
    pathname: globalThis.location.pathname,
    diagnostics: Boolean(globalThis.__seerahUniverseP02),
    final: globalThis.__seerahUniverseP02Final ?? null,
  }));
  report.phases.final = final;
  record(
    "leaving the shell disposes the world core",
    final.final?.snapshot?.phase === "disposed",
    final.final?.snapshot,
  );
  record(
    "every loaded scene was unloaded",
    final.final?.snapshot?.loadCount === final.final?.snapshot?.unloadCount,
    {
      loads: final.final?.snapshot?.loadCount,
      unloads: final.final?.snapshot?.unloadCount,
    },
  );
  record("shell diagnostics are removed after exit", final.diagnostics === false && final.pathname !== "/seerah/universe", {
    diagnostics: final.diagnostics,
    pathname: final.pathname,
  });
  record("lifecycle event log captured load/ready/unload", Boolean(
    final.final?.events?.some((event) => event.type === "load-started") &&
    final.final?.events?.some((event) => event.type === "scene-ready") &&
    final.final?.events?.some((event) => event.type === "scene-unloaded") &&
    final.final?.events?.some((event) => event.type === "disposed"),
  ), final.final?.events?.map((event) => event.type) ?? null);
} catch (error) {
  record("probe completed without an exception", false, String(error).slice(0, 600));
  report.exception = String(error).slice(0, 1200);
} finally {
  report.consoleErrors = consoleErrors;
  report.failedRequests = failedRequests;
  report.checks = checks;
  report.passed = checks.every((check) => check.pass);
  writeFileSync(resolve(OUT, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
}

for (const check of checks) {
  console.log(`${check.pass ? "PASS" : "FAIL"}  ${check.name}`);
  if (!check.pass) console.log("      " + JSON.stringify(check.detail).slice(0, 500));
}
console.log(`\n${checks.filter((check) => check.pass).length}/${checks.length} checks passed`);
console.log(`console errors: ${consoleErrors.length}; failed requests: ${failedRequests.length}`);
console.log(`report: ${resolve(OUT, "report.json")}`);
if (!checks.every((check) => check.pass) || consoleErrors.length > 0 || failedRequests.length > 0) {
  process.exitCode = 1;
}
