/**
 * W3 (2026-12-19) — Makkah neighborhood runtime probe.
 *
 * Runtime proof for the W3 unit (owner prompt §3 مكة والأسواق): the connected
 * mud neighborhoods of makkah-dwellings and makkah-lanes must LOAD at runtime
 * — every new GLB anchor served HTTP 200, decoded into a scene-graph instance,
 * appeared in the camera frame from an authored vantage, and the CIVIL
 * population (vendors/buyers/residents) must be alive in the scene.
 *
 * Phases per scene (desktop 1440x900, real preview at --base):
 *  1. open + settle (ambient ready, all living props loaded, 0 failed);
 *  2. dataset: population humans > 0, living props ratio, GLB HTTP rollup;
 *  3. scene graph: the new W3 anchors exist as `living-prop-<id>` instances;
 *  4. per anchor: teleport to the W1 vantage formula, NDC in-frame check,
 *     per-anchor screenshot;
 *  5. neighborhood overview shot (the connected rows from a street vantage).
 *
 * Outputs (under --out, default docs/evidence/world-living-20261219/w3):
 *  - neighborhood-probe.json
 *  - shots/ PNGs
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/world-living-20261219/w3");
const SKIP_SHOTS = args.includes("--skip-shots");
const ONLY_OVERVIEW = args.includes("--only-overview");
const SHOTS = join(OUT, "shots");
const TIMEOUT = Number(getArg("timeout", "240000"));
const SETTLE_TIMEOUT = Number(getArg("settle-timeout", "150000"));
const EVAL_TIMEOUT_MS = 45000;

if (!SKIP_SHOTS) mkdirSync(SHOTS, { recursive: true });
mkdirSync(OUT, { recursive: true });

/**
 * The W3 GLB anchors (registry ids; mirrored by scripts/world-assets.test.ts).
 * `cam` is an authored ground-level vantage in front of the anchor's own yaw
 * (the mud houses open their doors on their +z face, rotated by yaw) and clear
 * of every neighbouring structure footprint — the lanes are 4 m wide, so a
 * generic radial offset lands inside walls.
 */
const W3_ANCHORS = {
  "makkah-dwellings": [
    { id: "lp-dwellings-house-arab", kind: "mud-house-arab", x: -16, z: -24, cam: { x: -9.5, z: -14.5 } },
    { id: "lp-dwellings-house-square", kind: "mud-house-square", x: 10, z: -24, cam: { x: 8.5, z: -13.5 } },
    { id: "lp-dwellings-stall-nw", kind: "market-stall-striped", x: -22, z: -20, cam: { x: -30, z: -18 } },
  ],
  "makkah-lanes": [
    { id: "lp-lanes-house-arab", kind: "mud-house-arab", x: -20, z: -24, cam: { x: -12.3, z: -10 } },
    { id: "lp-lanes-house-square", kind: "mud-house-square", x: 12, z: -30, cam: { x: 6.2, z: -19.5 } },
  ],
};

/** Neighborhood overview vantages: the main road looking straight into the new rows. */
const OVERVIEWS = {
  "makkah-dwellings": { x: 2, z: -34, tx: -20, tz: -33, shot: "makkah-dwellings-w3-nw-neighborhood.png" },
  "makkah-lanes": { x: 0, z: -26, tx: -13, tz: -26, shot: "makkah-lanes-w3-west-alley.png" },
};

function withTimeout(promise, ms, label) {
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`probe timeout after ${ms}ms: ${label}`)), ms);
  });
  return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
}

function attachListeners(page, rec) {
  page.on("console", (msg) => {
    const text = msg.text();
    if (/fonts\.(googleapis|gstatic)\.com/.test(text)) return;
    if (msg.type() === "error") rec.consoleErrors.push(text);
    else if (msg.type() === "warning") rec.consoleWarnings.push(text);
  });
  page.on("pageerror", (err) => rec.pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) return;
    rec.failedRequests.push(`${req.method()} ${req.url()} :: ${req.failure()?.errorText ?? "unknown"}`);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (!url.includes("/assets/3d/living-world/")) return;
    rec.assetResponses.push({ url: url.replace(BASE, ""), status: res.status() });
  });
}

async function openScene(page, sceneId) {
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
  await page.waitForFunction(
    (id) => {
      const host = document.querySelector("[data-world-living-props]");
      const parse = (value) => {
        const m = /^(\d+)\/(\d+)$/.exec(value || "");
        return m ? { loaded: Number(m[1]), requested: Number(m[2]) } : null;
      };
      const living = parse(host?.dataset.worldLivingProps);
      if (!living || host?.dataset.worldLivingScene !== id) return false;
      const failed = Number(host.dataset.worldLivingPropsFailed ?? "0");
      return living.loaded + failed >= living.requested;
    },
    sceneId,
    { timeout: SETTLE_TIMEOUT, polling: 250 },
  );
}

async function readDataset(page) {
  return page.evaluate(() => {
    const host = document.querySelector("[data-world-living-props]");
    return host ? { ...host.dataset } : null;
  });
}

async function readAnchorGraph(page, anchorIds) {
  return page.evaluate((ids) => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    if (!three) return null;
    const group = three.getObjectByName("world-living-props");
    if (!group) return { found: false };
    const found = {};
    for (const id of ids) {
      const anchor = group.children.find((c) => c.name === `living-prop-${id}`);
      const instance = anchor?.children[0] ?? null;
      found[id] = {
        anchorPresent: Boolean(anchor),
        instancePresent: Boolean(instance),
        anchorVisible: Boolean(anchor?.visible),
      };
    }
    return { found: true, totalAnchors: group.children.length, perAnchor: found };
  }, anchorIds);
}

async function teleport(page, x, z, yaw) {
  await withTimeout(
    page.evaluate(
      ({ cx, cz, yaw }) => {
        const diag = window.__seerahWorldDiag;
        const handle = diag?.getHandle?.();
        const T = diag.getTHREE();
        handle.setPlayerPosition(new T.Vector3(cx, 2, cz), yaw);
      },
      { cx: x, cz: z, yaw },
    ),
    EVAL_TIMEOUT_MS,
    "teleport",
  );
  await page.waitForTimeout(1400);
}

async function readNdc(page, anchorId) {
  return page.evaluate((id) => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    const camera = diag?.getCamera?.();
    const T = diag?.getTHREE?.();
    if (!three || !camera || !T) return null;
    const group = three.getObjectByName("world-living-props");
    const anchor = group?.children.find((c) => c.name === `living-prop-${id}`);
    const instance = anchor?.children[0];
    if (!instance) return { present: false };
    const world = new T.Vector3();
    instance.getWorldPosition(world);
    const ndc = world.clone().project(camera);
    return {
      present: true,
      ndc: [Number(ndc.x.toFixed(3)), Number(ndc.y.toFixed(3)), Number(ndc.z.toFixed(3))],
      inFrame: Math.abs(ndc.x) <= 1.2 && Math.abs(ndc.y) <= 1.2 && ndc.z > -1 && ndc.z < 1,
      world: [Number(world.x.toFixed(2)), Number(world.y.toFixed(2)), Number(world.z.toFixed(2))],
    };
  }, anchorId);
}

const report = { generatedAt: new Date().toISOString(), base: BASE, unit: "W3 Makkah neighborhoods", scenes: [] };
/**
 * Overview-only refresh keeps the previous per-anchor evidence (records and
 * GLB rollup) and only re-shoots the neighborhood views.
 */
const previousReport = ONLY_OVERVIEW
  ? JSON.parse(readFileSync(join(OUT, "neighborhood-probe.json"), "utf8"))
  : null;
function writeReport() {
  writeFileSync(join(OUT, "neighborhood-probe.json"), JSON.stringify(report, null, 2));
}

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

try {
  for (const [sceneId, anchors] of Object.entries(W3_ANCHORS)) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const rec = {
      sceneId,
      ok: false,
      error: null,
      consoleErrors: [],
      consoleWarnings: [],
      pageErrors: [],
      failedRequests: [],
      assetResponses: [],
      anchorRecords: [],
    };
    attachListeners(page, rec);
    try {
      await openScene(page, sceneId);
      // Let the throttled HUD tick publish the population diagnostics.
      await page.waitForTimeout(1500);
      rec.dataset = await readDataset(page);

      // Scene graph: all scene anchors (existing + W3) present with instances.
      rec.graph = await withTimeout(
        readAnchorGraph(page, [...anchors.map((a) => a.id)]),
        EVAL_TIMEOUT_MS,
        `${sceneId}: graph`,
      );

      // Per-anchor vantage + in-frame + shot (the overview-only refresh keeps
      // the previous anchor records and only re-shoots the neighborhood views).
      for (const a of ONLY_OVERVIEW ? [] : anchors) {
        const record = { ...a, http: null, instance: null, shot: null };
        const camX = a.cam.x;
        const camZ = a.cam.z;
        // three.js forward = (-sin yaw, -cos yaw) → yaw = atan2(-dx, -dz).
        const yaw = Math.atan2(-(a.x - camX), -(a.z - camZ));
        await teleport(page, camX, camZ, yaw);
        record.instance = await withTimeout(readNdc(page, a.id), EVAL_TIMEOUT_MS, `${sceneId}/${a.id}: ndc`);
        if (!SKIP_SHOTS) {
          record.shot = join(SHOTS, `${sceneId}__${a.id}.png`).replaceAll("\\", "/");
          await page.screenshot({ path: record.shot, timeout: 60000 });
        }
        rec.anchorRecords.push(record);
        if (!ONLY_OVERVIEW) {
          console.log(
            `${sceneId}/${a.id}: present=${record.instance?.present ?? "?"} inFrame=${record.instance?.inFrame ?? "?"} ndc=${JSON.stringify(record.instance?.ndc ?? null)}`,
          );
        }
      }

      // Neighborhood overview from the street vantage.
      const overview = OVERVIEWS[sceneId];
      if (overview) {
        const yaw = Math.atan2(-(overview.tx - overview.x), -(overview.tz - overview.z));
        await teleport(page, overview.x, overview.z, yaw);
        if (!SKIP_SHOTS) {
          rec.overviewShot = join(SHOTS, overview.shot).replaceAll("\\", "/");
          await page.screenshot({ path: rec.overviewShot, timeout: 60000 });
        }
      }

      // GLB HTTP rollup.
      const byUrl = new Map();
      for (const r of rec.assetResponses) if (!byUrl.has(r.url)) byUrl.set(r.url, r);
      const glbs = [...byUrl.values()].filter((r) => r.url.endsWith(".glb"));
      rec.glb = {
        requested: glbs.length,
        ok: glbs.filter((g) => g.status === 200).length,
        failed: glbs.filter((g) => g.status >= 400).length,
        glbs: glbs.sort((x, y) => x.url.localeCompare(y.url)),
      };
      for (const record of rec.anchorRecords) {
        const kindFile = `/assets/3d/living-world/incoming/${record.kind}.glb`;
        record.http = byUrl.get(kindFile) ? { status: byUrl.get(kindFile).status } : null;
      }
      rec.ok = true;
      if (ONLY_OVERVIEW) {
        const prior = previousReport?.scenes?.find((s) => s.sceneId === sceneId);
        if (prior) {
          rec.anchorRecords = prior.anchorRecords;
          rec.glb = prior.glb;
        }
      }
    } catch (error) {
      rec.error = String(error);
    }
    rec.consoleErrorSamples = rec.consoleErrors.slice(0, 6);
    rec.pageErrorSamples = rec.pageErrors.slice(0, 6);
    rec.failedRequestSamples = rec.failedRequests.slice(0, 6);
    delete rec.consoleErrors;
    delete rec.pageErrors;
    delete rec.failedRequests;
    delete rec.assetResponses;
    rec.errorCount = rec.consoleErrorSamples.length + rec.pageErrorSamples.length + rec.failedRequestSamples.length;
    report.scenes.push(rec);
    writeReport();
    console.log(
      `${sceneId}: ${rec.ok ? "ok" : "FAIL"} living=${rec.dataset?.worldLivingProps ?? "n/a"} failed=${rec.dataset?.worldLivingPropsFailed ?? "n/a"} humans=${rec.dataset?.worldPopulationHumans ?? "n/a"} animals=${rec.dataset?.worldPopulationAnimals ?? "n/a"} glb=${rec.glb?.ok ?? "?"}/${rec.glb?.requested ?? "?"} errors=${rec.errorCount}${rec.error ? ` err=${rec.error}` : ""}`,
    );
    await context.close();
  }
} finally {
  await browser.close();
  writeReport();
  console.log(`report: ${join(OUT, "neighborhood-probe.json")}`);
}
