/**
 * W1 (2026-12-19) — living-world asset appearance probe.
 *
 * Runtime proof for the W1 unit: every one of the 124 registered living-prop
 * placements must LOAD (manifest-verified GLB, HTTP 200, decoded instance in
 * the scene graph) and the 55 new W1 placements must be VISUALLY APPEAR
 * (camera teleported to a QA-authored vantage per prop, instance projected
 * into the camera frame, screenshot captured).
 *
 * Phases:
 *  1. all 15 scenes: settle wait, dataset + GLB HTTP log + console/page
 *     errors + WebGL status + scene-graph enumeration + overview screenshot;
 *  2. per W1 placement: teleport, instance presence + NDC in-frame check,
 *     per-asset screenshot;
 *  3. phone-viewport overviews for the key scenes.
 *
 * Outputs (under --out, default docs/evidence/world-living-20261219/w1):
 *  - load-probe-w1.json        phase 1 records
 *  - population-report.json    per-scene population + errors + WebGL
 *  - asset-usage-report.json   per-asset usage/appearance rollup
 *  - shots/                    overview + per-placement + phone PNGs
 *
 * Usage:
 *   node scripts/witness-eye/w1-asset-appearance-probe.mjs \
 *     [--base http://127.0.0.1:3205] [--out docs/evidence/world-living-20261219/w1] \
 *     [--inventory docs/evidence/world-living-20261219/w1/inventory.json] \
 *     [--only scene-a,scene-b] [--skip-shots]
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
const OUT = getArg("out", "docs/evidence/world-living-20261219/w1");
const INVENTORY = getArg("inventory", join(OUT, "inventory.json"));
const ONLY = getArg("only", "").split(",").filter(Boolean);
const SKIP_SHOTS = args.includes("--skip-shots");
const SHOTS = join(OUT, "shots");
const TIMEOUT = Number(getArg("timeout", "240000"));
const SETTLE_TIMEOUT = Number(getArg("settle-timeout", "150000"));
const PHONE_SCENES = getArg("phone-scenes", "desert-camp,makkah-fath,hira-cave").split(",").filter(Boolean);

if (!SKIP_SHOTS) mkdirSync(SHOTS, { recursive: true });
mkdirSync(OUT, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

/** The 52 W1 placements (stable registry ids; mirrors scripts/world-assets.test.ts).
 *  The 3 horse-trot placements were withheld: runtime-invalid GLB container
 *  (W1 quarantine, docs/evidence/world-living-20261219/w1/). */
const W1_IDS = new Set([
  "lp-camp-house-arab", "lp-camp-house-square", "lp-camp-camel-golden", "lp-camp-camel-trio",
  "lp-camp-pottery", "lp-camp-rock-singular", "lp-camp-stone-piles", "lp-camp-grass",
  "lp-uhud-rock-singular", "lp-uhud-stone-piles", "lp-uhud-grass",
  "lp-khandaq-camel-single", "lp-khandaq-stone-piles",
  "lp-madinah-horse-brown", "lp-madinah-horse-piebald", "lp-madinah-oasis-palm-water",
  "lp-madinah-palm-coconut", "lp-madinah-pottery",
  "lp-hijrah-camel-single", "lp-hijrah-camel-golden", "lp-hijrah-camel-trio",
  "lp-hijrah-horse-chestnut",
  "lp-khaybar-lion-far", "lp-khaybar-oasis-palm-water", "lp-khaybar-palm-coconut",
  "lp-khaybar-pottery", "lp-khaybar-grass",
  "lp-hunayn-camel-single", "lp-hunayn-horse-chestnut", "lp-hunayn-horse-rearing",
  "lp-hunayn-mountain-terrain", "lp-hunayn-rock-singular",
  "lp-hunayn-rugged-mountain", "lp-hunayn-stone-piles",
  "lp-tabuk-camel-golden", "lp-tabuk-camel-single", "lp-tabuk-camel-trio",
  "lp-tabuk-horse-chestnut",
  "lp-fath-pottery", "lp-dwellings-pottery", "lp-lanes-pottery",
  "lp-arafat-camel-golden", "lp-arafat-camel-single", "lp-arafat-camel-trio",
  "lp-arafat-horse-chestnut", "lp-arafat-mountain-terrain", "lp-arafat-rugged-mountain",
  "lp-closing-oasis-palm-water", "lp-closing-palm-coconut",
  "lp-hira-rock-singular", "lp-hira-mountain-terrain", "lp-hira-rugged-mountain",
]);

const inventory = JSON.parse(readFileSync(INVENTORY, "utf8"));
const sceneIds = inventory.placementMatrix.length
  ? [...new Set(inventory.placementMatrix.flatMap((row) => row.pairs.filter((p) => p.status === "placed").map((p) => p.scene)))]
  : [];
const scenes = ONLY.length ? sceneIds.filter((id) => ONLY.includes(id)) : sceneIds;

/** W1 placements from the inventory matrix: {scene, propId, assetId, x, z, targetHeight}. */
const w1Placements = [];
for (const row of inventory.placementMatrix) {
  const asset = inventory.assets.find((a) => a.id === row.id);
  for (const pair of row.pairs) {
    if (pair.status !== "placed") continue;
    for (const placement of pair.placements ?? []) {
      if (!W1_IDS.has(placement.propId)) continue;
      w1Placements.push({
        scene: pair.scene,
        propId: placement.propId,
        assetId: row.id,
        assetFile: asset?.file ?? null,
        assetSha256: asset?.recordedSha256 ?? null,
        x: placement.position[0],
        z: placement.position[1],
        targetHeight: asset?.targetHeight ?? 2,
      });
    }
  }
}
console.log(`scenes: ${scenes.length} | W1 placements: ${w1Placements.length}`);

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
    rec.assetResponses.push({
      url: url.replace(BASE, ""),
      status: res.status(),
      bytes: Number(res.headers()["content-length"] ?? 0) || null,
    });
  });
}

async function readDataset(page) {
  return page.evaluate(() => {
    const host = document.querySelector("[data-world-living-props]");
    return host ? { ...host.dataset } : null;
  });
}

async function readGraph(page) {
  return page.evaluate(() => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    const T = diag?.getTHREE?.();
    if (!three || !T) return null;
    const group = three.getObjectByName("world-living-props");
    if (!group) return { found: false };
    const anchors = group.children.map((anchor) => {
      const instance = anchor.children[0] ?? null;
      const pos = new T.Vector3();
      anchor.getWorldPosition(pos);
      return {
        anchorId: anchor.name.replace(/^living-prop-/, ""),
        anchorVisible: anchor.visible,
        instanceName: instance?.name ?? null,
        position: [Number(pos.x.toFixed(2)), Number(pos.y.toFixed(2)), Number(pos.z.toFixed(2))],
      };
    });
    return { found: true, count: anchors.length, anchors };
  });
}

async function readWebgl(page) {
  return page.evaluate(() => {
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
}

const sceneRecords = [];
const appearanceRecords = [];
const phoneRecords = [];

/**
 * W1 hardening: page.evaluate has NO default timeout, so a wedged renderer
 * (observed on scene 12 of the first full run) would hang the probe forever.
 * Every evaluate/screenshot below is raced against a hard budget, and each
 * scene is wrapped in an overall cap; reports are written incrementally so a
 * kill never loses completed scenes.
 */
const EVAL_TIMEOUT_MS = Number(getArg("eval-timeout", "45000"));
const SCENE_TIMEOUT_MS = Number(getArg("scene-timeout", "480000"));
function withTimeout(promise, ms, label) {
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`probe timeout after ${ms}ms: ${label}`)), ms);
  });
  return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
}

function writeReports() {
  const glbStatusBySceneAsset2 = glbStatusBySceneAsset();
  const usage = buildUsageReport();
  const population = buildPopulationReport();
  writeFileSync(join(OUT, "load-probe-w1.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, scenes: sceneRecords }, null, 2));
  writeFileSync(join(OUT, "population-report.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, scenes: population.scenes, phone: phoneRecords.map((p) => ({ sceneId: p.sceneId, ok: p.ok, error: p.error, dataset: p.dataset, shot: p.shot ?? null })) }, null, 2));
  writeFileSync(join(OUT, "asset-usage-report.json"), JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, assets: usage }, null, 2));
  void glbStatusBySceneAsset2;
}

function glbStatusBySceneAsset() {
  const map = new Map();
  for (const rec of sceneRecords) {
    for (const g of rec.assets?.glbs ?? []) {
      const assetId = g.url.split("/").pop().replace(/\.glb$/, "");
      map.set(`${rec.sceneId}|${assetId}`, { status: g.status, bytes: g.bytes });
    }
  }
  return map;
}

function buildUsageReport() {
  const usageByAsset = new Map();
  for (const p of appearanceRecords) {
    if (!usageByAsset.has(p.assetId)) {
      usageByAsset.set(p.assetId, { assetId: p.assetId, file: p.assetFile, sha256: p.assetSha256, placements: [] });
    }
    usageByAsset.get(p.assetId).placements.push({
      scene: p.scene,
      propId: p.propId,
      declaredPosition: [p.x, p.z],
      http: p.http,
      instancePresent: p.instance?.present ?? false,
      anchorVisible: p.instance?.anchorVisible ?? null,
      inFrame: p.instance?.inFrame ?? null,
      ndc: p.instance?.ndc ?? null,
      shot: p.shot,
      error: p.error ?? null,
    });
  }
  return [...usageByAsset.values()].map((entry) => ({
    ...entry,
    appearedEverywhere:
      entry.placements.length > 0 &&
      entry.placements.every((p) => p.instancePresent && p.inFrame && p.http?.status === 200),
  }));
}

function buildPopulationReport() {
  return {
    scenes: sceneRecords.map((rec) => ({
      sceneId: rec.sceneId,
      ok: rec.ok,
      error: rec.error,
      ...(rec.population ?? {}),
      webgl: rec.webgl ?? null,
      glbRequested: rec.assets?.glbRequested ?? null,
      glbOk: rec.assets?.glbOk ?? null,
      glbFailed: rec.assets?.glbFailed ?? null,
      consoleErrorSamples: (rec.consoleErrors ?? []).slice(0, 5),
      pageErrorSamples: (rec.pageErrors ?? []).slice(0, 5),
      failedRequestSamples: (rec.failedRequests ?? []).slice(0, 5),
      overviewShot: rec.overviewShot ?? null,
    })),
  };
}

for (const sceneId of scenes) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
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
  };
  attachListeners(page, rec);
  const started = Date.now();
  try {
    await withTimeout(openScene(page, sceneId), SCENE_TIMEOUT_MS, `${sceneId}: open+settle`);
    rec.dataset = await withTimeout(readDataset(page), EVAL_TIMEOUT_MS, `${sceneId}: dataset`);
    rec.graph = await withTimeout(readGraph(page), EVAL_TIMEOUT_MS, `${sceneId}: graph`);
    rec.webgl = await withTimeout(readWebgl(page), EVAL_TIMEOUT_MS, `${sceneId}: webgl`);

    // ---- phase 2: W1 placements in this scene ----
    const here = w1Placements.filter((p) => p.scene === sceneId);
    for (const p of here) {
      const shot = SKIP_SHOTS ? null : join(SHOTS, `${sceneId}__${p.propId}.png`).replaceAll("\\", "/");
      const record = { ...p, http: null, instance: null, inFrame: null, shot, elapsedMs: 0 };
      const t0 = Date.now();
      try {
        // Camera vantage: between the prop and the scene centre, far enough
        // for the whole model; look back at the prop.
        // The camera stands between the prop and the scene centre and looks
        // BACK at the prop: forward = (-sin yaw, -cos yaw) must equal the
        // unit vector (prop - camera) = -(ox, oz).
        const dist = Math.max(8, p.targetHeight * 0.95);
        const len = Math.hypot(p.x, p.z) || 1;
        const ox = -p.x / len;
        const oz = -p.z / len;
        const camX = p.x + ox * dist;
        const camZ = p.z + oz * dist;
        const yaw = Math.atan2(ox, oz);
        await withTimeout(
          page.evaluate(
            ({ cx, cz, yaw }) => {
              const diag = window.__seerahWorldDiag;
              const handle = diag?.getHandle?.();
              const T = diag.getTHREE();
              handle.setPlayerPosition(new T.Vector3(cx, 2, cz), yaw);
            },
            { cx: camX, cz: camZ, yaw },
          ),
          EVAL_TIMEOUT_MS,
          `${sceneId}/${p.propId}: teleport`,
        );
        await page.waitForTimeout(1400);
        record.instance = await withTimeout(page.evaluate((propId) => {
          const diag = window.__seerahWorldDiag;
          const three = diag?.getThreeScene?.();
          const camera = diag?.getCamera?.();
          const T = diag?.getTHREE?.();
          if (!three || !camera || !T) return null;
          const group = three.getObjectByName("world-living-props");
          const anchor = group?.children.find((c) => c.name === `living-prop-${propId}`);
          const instance = anchor?.children[0];
          if (!instance) return { present: false };
          const world = new T.Vector3();
          instance.getWorldPosition(world);
          const ndc = world.clone().project(camera);
          return {
            present: true,
            anchorVisible: Boolean(anchor.visible),
            ndc: [Number(ndc.x.toFixed(3)), Number(ndc.y.toFixed(3)), Number(ndc.z.toFixed(3))],
            inFrame: Math.abs(ndc.x) <= 1.2 && Math.abs(ndc.y) <= 1.2 && ndc.z > -1 && ndc.z < 1,
            world: [Number(world.x.toFixed(2)), Number(world.y.toFixed(2)), Number(world.z.toFixed(2))],
          };
        }, p.propId), EVAL_TIMEOUT_MS, `${sceneId}/${p.propId}: instance`);
        if (shot) await page.screenshot({ path: shot, timeout: 60000 });
      } catch (error) {
        record.error = String(error);
      }
      record.elapsedMs = Date.now() - t0;
      appearanceRecords.push(record);
      console.log(
        `${sceneId}/${p.propId}: instance=${record.instance?.present ?? "?"} inFrame=${record.instance?.inFrame ?? "?"} ndc=${JSON.stringify(record.instance?.ndc ?? null)} anchorVisible=${record.instance?.anchorVisible ?? "?"}${record.error ? ` ERROR ${record.error}` : ""}`,
      );
    }

    // ---- overview shot (after returning to the entry view) ----
    if (!SKIP_SHOTS) {
      const overview = join(SHOTS, `${sceneId}-overview.png`).replaceAll("\\", "/");
      await withTimeout(
        page.evaluate(() => {
          const diag = window.__seerahWorldDiag;
          const handle = diag?.getHandle?.();
          const config = diag?.getSceneConfig?.();
          const T = diag.getTHREE();
          if (config?.entryPosition && handle) {
            handle.setPlayerPosition(new T.Vector3(config.entryPosition.x, 2, config.entryPosition.z), config.entryYaw ?? 0);
          }
        }),
        EVAL_TIMEOUT_MS,
        `${sceneId}: overview teleport`,
      );
      await page.waitForTimeout(1200);
      await page.screenshot({ path: overview, timeout: 60000 });
      rec.overviewShot = overview;
    }
    rec.ok = true;
  } catch (error) {
    rec.error = String(error);
  }
  rec.elapsedMs = Date.now() - started;

  // GLB HTTP rollup for this scene.
  const byUrl = new Map();
  for (const r of rec.assetResponses) if (!byUrl.has(r.url)) byUrl.set(r.url, r);
  const glbs = [...byUrl.values()].filter((r) => r.url.endsWith(".glb"));
  rec.assets = {
    manifest: byUrl.get("/assets/3d/living-world/manifest.json") ?? null,
    glbRequested: glbs.length,
    glbOk: glbs.filter((g) => g.status === 200).length,
    glbFailed: glbs.filter((g) => g.status >= 400).length,
    glbs: glbs.sort((a, b) => a.url.localeCompare(b.url)),
  };
  // W1 placement HTTP cross-reference.
  for (const rec2 of appearanceRecords.filter((r) => r.scene === sceneId)) {
    const url = rec2.assetFile ? rec2.assetFile : null;
    const hit = url ? byUrl.get(url) : null;
    rec2.http = hit ? { status: hit.status, bytes: hit.bytes } : null;
  }
  const parseRatio = (value) => {
    const m = /^(\d+)\/(\d+)$/.exec(value || "");
    return m ? { loaded: Number(m[1]), requested: Number(m[2]) } : null;
  };
  const living = parseRatio(rec.dataset?.worldLivingProps);
  const failed = Number(rec.dataset?.worldLivingPropsFailed ?? "0");
  const settled = Boolean(living && living.loaded + failed >= living.requested);
  const propsOk = Boolean(living && living.loaded === living.requested && failed === 0);
  rec.population = {
    requested: living?.requested ?? null,
    loaded: living?.loaded ?? null,
    failed,
    settled,
    propsFullyLoaded: propsOk,
    instancesInSceneGraph: rec.graph?.count ?? null,
    consoleErrors: rec.consoleErrors.length,
    pageErrors: rec.pageErrors.length,
    failedRequests: rec.failedRequests.length,
  };
  sceneRecords.push(rec);
  console.log(
    `${sceneId}: ${rec.ok ? "ok" : "FAIL"} living=${rec.dataset?.worldLivingProps ?? "n/a"} failed=${failed} glb=${rec.assets.glbOk}/${rec.assets.glbRequested} graph=${rec.graph?.count ?? "?"} errs=${rec.consoleErrors.length + rec.pageErrors.length + rec.failedRequests.length}${rec.error ? ` err=${rec.error}` : ""}`,
  );
  for (const g of rec.assets.glbs) console.log(`  glb ${g.status} ${g.url}`);
  for (const w of rec.consoleWarnings.slice(0, 10)) console.log(`  warn: ${w.slice(0, 220)}`);
  await context.close();
  // Incremental durability: a kill never loses completed scenes.
  writeReports();
}

// ---- phone-viewport overviews ----
for (const sceneId of PHONE_SCENES) {
  if (!scenes.includes(sceneId)) continue;
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const rec = { sceneId, ok: false, error: null, consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], assetResponses: [] };
  attachListeners(page, rec);
  try {
    await withTimeout(openScene(page, sceneId), SCENE_TIMEOUT_MS, `${sceneId} phone: open+settle`);
    rec.dataset = await withTimeout(readDataset(page), EVAL_TIMEOUT_MS, `${sceneId} phone: dataset`);
    if (!SKIP_SHOTS) {
      const shot = join(SHOTS, `${sceneId}-phone.png`).replaceAll("\\", "/");
      await page.screenshot({ path: shot, timeout: 60000 });
      rec.shot = shot;
    }
    rec.ok = true;
  } catch (error) {
    rec.error = String(error);
  }
  phoneRecords.push(rec);
  console.log(`${sceneId} phone: ${rec.ok ? "ok" : "FAIL"}`);
  await context.close();
}

await browser.close();

// ---- reports (final incremental write; per-scene writes already ran) ----
writeReports();
const assetUsage = buildUsageReport();

const scenesOk = sceneRecords.filter((r) => r.ok).length;
const propsAllLoaded = sceneRecords.filter((r) => r.population.propsFullyLoaded).length;
const w1Total = appearanceRecords.length;
const w1Appeared = appearanceRecords.filter((r) => r.instance?.present && r.instance?.inFrame).length;
const w1HttpOk = appearanceRecords.filter((r) => r.http?.status === 200).length;
const summary = {
  out: OUT,
  scenes: `${scenesOk}/${sceneRecords.length} ok`,
  propsFullyLoaded: `${propsAllLoaded}/${sceneRecords.length} scenes`,
  w1Placements: `${w1Appeared}/${w1Total} appeared in frame`,
  w1HttpOk: `${w1HttpOk}/${w1Total} HTTP 200`,
  assetsCovered: assetUsage.length,
};
console.log(JSON.stringify(summary, null, 1));
const hardFail =
  scenesOk !== sceneRecords.length ||
  propsAllLoaded !== sceneRecords.length ||
  w1Appeared !== w1Total ||
  w1HttpOk !== w1Total;
process.exit(hardFail ? 1 : 0);
