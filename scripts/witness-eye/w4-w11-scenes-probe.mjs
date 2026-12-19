/**
 * W4–W11 (2026-12-19) — living-world scene runtime probe.
 *
 * Runtime proof for every scene changed by the W4–W11 placement units:
 *   makkah-fath (W4), madinah-walk (W6), madinah-closing (W6),
 *   badr-valley (W8), uhud-mountain (W8), khandaq-trench (W9), desert-camp (W10).
 *
 * Per scene, per viewport (desktop 1440x900, tablet 834x1112, phone 390x844):
 *  - open the real preview, wait for ambient ready + every living GLB settled;
 *  - dataset snapshot (living loaded/failed, humans, animals, graphics tier);
 *  - desktop only: scene-graph check for each new anchor (`living-prop-<id>`),
 *    per-anchor authored camera vantage → NDC in-frame proof → screenshot;
 *  - authored overview vantage → screenshot (all viewports);
 *  - renderer budget (draw calls, triangles, fps, frame time) from getAmbientStats;
 *  - GLB HTTP rollup (every /assets/3d/living-world/...glb requested → 200);
 *  - console / page / network error counts.
 *
 * Usage:
 *   node scripts/witness-eye/w4-w11-scenes-probe.mjs [--base http://127.0.0.1:3205]
 *     [--out docs/evidence/world-living-20261219/w4-w11] [--only badr-valley,...]
 * Output: <out>/scenes-probe.json + <out>/shots/*.png
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/world-living-20261219/w4-w11");
const SKIP_SHOTS = args.includes("--skip-shots");
const ONLY = getArg("only", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const SHOTS = join(OUT, "shots");
const TIMEOUT = Number(getArg("timeout", "240000"));
const SETTLE_TIMEOUT = Number(getArg("settle-timeout", "150000"));
const EVAL_TIMEOUT_MS = 45000;

if (!SKIP_SHOTS) mkdirSync(SHOTS, { recursive: true });
mkdirSync(OUT, { recursive: true });

/**
 * Authored vantages. `cam` stands on open ground / road shoulder facing the
 * anchor (the anchor's own +z front is rotated by its yaw); `overview` frames
 * the new cluster from the nearest open street.
 */
const SCENES = [
  {
    id: "makkah-fath",
    unit: "W4",
    anchors: [
      { id: "lp-fath-horse-brown", kind: "horse-brown-standing", x: 12, z: 21, cam: { x: 0, z: 33 } },
    ],
    overview: { x: 0, z: 46, tx: 10, tz: 25 },
  },
  {
    id: "madinah-walk",
    unit: "W6",
    anchors: [
      { id: "lp-madinah-house-arab", kind: "mud-house-arab", x: -14, z: -63, cam: { x: 0, z: -58 } },
      { id: "lp-madinah-house-square", kind: "mud-house-square", x: 35, z: -65, cam: { x: 30, z: -52 } },
    ],
    overview: { x: 0, z: -52, tx: 18, tz: -62 },
  },
  {
    id: "madinah-closing",
    unit: "W6",
    anchors: [
      { id: "lp-closing-house-square", kind: "mud-house-square", x: 18, z: 39, cam: { x: 2, z: 33 } },
    ],
    overview: { x: 0, z: 42, tx: 20, tz: 44 },
  },
  {
    id: "badr-valley",
    unit: "W8",
    anchors: [
      { id: "lp-badr-camel-single", kind: "camel-single", x: 13, z: 6, cam: { x: 3, z: 14 } },
      { id: "lp-badr-horse-brown", kind: "horse-brown-standing", x: 9, z: 14, cam: { x: 1, z: 23 } },
      { id: "lp-badr-horse-chestnut", kind: "horse-chestnut", x: 8, z: 38, cam: { x: 0, z: 45 } },
      { id: "lp-badr-horse-piebald", kind: "horse-piebald", x: -9, z: 38, cam: { x: 0, z: 43 } },
      { id: "lp-badr-horse-rearing", kind: "horse-rearing", x: -9, z: 47, cam: { x: 1, z: 55 } },
    ],
    overview: { x: 2, z: 56, tx: 6, tz: 28 },
  },
  {
    id: "uhud-mountain",
    unit: "W8",
    anchors: [
      { id: "lp-uhud-house-arab", kind: "mud-house-arab", x: -52, z: 50, cam: { x: -36, z: 40 } },
      { id: "lp-uhud-house-square", kind: "mud-house-square", x: -42, z: 52, cam: { x: -30, z: 42 } },
    ],
    overview: { x: -26, z: 46, tx: -46, tz: 50 },
  },
  {
    id: "khandaq-trench",
    unit: "W9",
    anchors: [
      { id: "lp-khandaq-house-arab", kind: "mud-house-arab", x: -31, z: -5, cam: { x: -31, z: 7 } },
      { id: "lp-khandaq-house-square", kind: "mud-house-square", x: -20, z: -15, cam: { x: -18, z: -1 } },
    ],
    overview: { x: -16, z: 15, tx: -34, tz: -14 },
  },
  {
    id: "desert-camp",
    unit: "W10",
    anchors: [
      { id: "lp-camp-camel-single", kind: "camel-single", x: 36, z: 32, cam: { x: 26, z: 44 } },
    ],
    overview: { x: 8, z: 44, tx: 24, tz: 30 },
  },
].filter((s) => ONLY.length === 0 || ONLY.includes(s.id));

const VIEWPORTS = [
  { key: "desktop", width: 1440, height: 900, full: true },
  { key: "tablet", width: 834, height: 1112, full: false },
  { key: "phone", width: 390, height: 844, full: false },
];

function withTimeout(promise, ms, label) {
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`probe timeout after ${ms}ms: ${label}`)), ms);
  });
  return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
}

function makeRec(sceneId, unit, viewport) {
  return {
    sceneId,
    unit,
    viewport,
    ok: false,
    error: null,
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    failedRequests: [],
    assetResponses: [],
    anchorRecords: [],
  };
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
    if (!host) return null;
    const { worldLivingProps, worldLivingPropsFailed, worldLivingScene, worldPopulationHumans, worldPopulationAnimals, worldGrandCrowdId, worldGrandCrowdHumans, worldGrandCrowdBanners, worldAmbientQuality, worldAmbientDrawCalls, worldAmbientFrameMs, threeGraphicsTier } = host.dataset;
    return { worldLivingProps, worldLivingPropsFailed, worldLivingScene, worldPopulationHumans, worldPopulationAnimals, worldGrandCrowdId, worldGrandCrowdHumans, worldGrandCrowdBanners, worldAmbientQuality, worldAmbientDrawCalls, worldAmbientFrameMs, threeGraphicsTier };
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
        worldY: anchor ? Number(anchor.position.y.toFixed(2)) : null,
      };
    }
    return { found: true, totalAnchors: group.children.length, perAnchor: found };
  }, anchorIds);
}

async function readBudget(page) {
  return page.evaluate(() => {
    const diag = window.__seerahWorldDiag;
    const stats = diag?.getAmbientStats?.();
    if (!stats) return null;
    return {
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      fps: stats.fps,
      frameTimeMs: stats.frameTimeMs,
      qualityTier: stats.qualityTier,
      humans: stats.humans,
      camels: stats.camels,
      horses: stats.horses,
      otherAnimals: stats.otherAnimals,
      grandCrowdId: stats.grandCrowdId ?? null,
      grandCrowdHumans: stats.grandCrowdHumans ?? 0,
      grandCrowdBanners: stats.grandCrowdBanners ?? 0,
    };
  });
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
  await page.waitForTimeout(1500);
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
      inFrame: Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z > -1 && ndc.z < 1,
      world: [Number(world.x.toFixed(2)), Number(world.y.toFixed(2)), Number(world.z.toFixed(2))],
    };
  }, anchorId);
}

function rollupGlbs(rec) {
  const byUrl = new Map();
  for (const r of rec.assetResponses) if (!byUrl.has(r.url)) byUrl.set(r.url, r);
  const glbs = [...byUrl.values()].filter((r) => r.url.endsWith(".glb"));
  return {
    requested: glbs.length,
    ok: glbs.filter((g) => g.status === 200).length,
    failed: glbs.filter((g) => g.status >= 400).length,
    glbs: glbs.sort((a, b) => a.url.localeCompare(b.url)),
    byUrl,
  };
}

const report = { generatedAt: new Date().toISOString(), base: BASE, unit: "W4–W11 living-world scenes", scenes: [] };
function writeReport() {
  writeFileSync(join(OUT, "scenes-probe.json"), JSON.stringify(report, null, 2));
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
  for (const scene of SCENES) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const rec = makeRec(scene.id, scene.unit, vp.key);
      attachListeners(page, rec);
      try {
        await openScene(page, scene.id);
        await page.waitForTimeout(1600);
        rec.dataset = await readDataset(page);

        if (vp.full) {
          rec.graph = await withTimeout(
            readAnchorGraph(page, scene.anchors.map((a) => a.id)),
            EVAL_TIMEOUT_MS,
            `${scene.id}: graph`,
          );
          for (const a of scene.anchors) {
            const record = { ...a, http: null, instance: null, shot: null };
            const yaw = Math.atan2(-(a.x - a.cam.x), -(a.z - a.cam.z));
            await teleport(page, a.cam.x, a.cam.z, yaw);
            record.instance = await withTimeout(
              readNdc(page, a.id),
              EVAL_TIMEOUT_MS,
              `${scene.id}/${a.id}: ndc`,
            );
            if (!SKIP_SHOTS) {
              record.shot = join(SHOTS, `${scene.id}-${vp.key}-${a.id}.png`).replaceAll("\\", "/");
              await page.screenshot({ path: record.shot, timeout: 60000 });
            }
            rec.anchorRecords.push(record);
            console.log(
              `${scene.id}/${a.id} [${vp.key}]: present=${record.instance?.present ?? "?"} inFrame=${record.instance?.inFrame ?? "?"} ndc=${JSON.stringify(record.instance?.ndc ?? null)}`,
            );
          }
        }

        // Overview vantage (all viewports).
        const ov = scene.overview;
        const yaw = Math.atan2(-(ov.tx - ov.x), -(ov.tz - ov.z));
        await teleport(page, ov.x, ov.z, yaw);
        rec.budget = await withTimeout(readBudget(page), EVAL_TIMEOUT_MS, `${scene.id}: budget`);
        rec.datasetAfter = await readDataset(page);
        if (!SKIP_SHOTS) {
          rec.overviewShot = join(SHOTS, `${scene.id}-${vp.key}-overview.png`).replaceAll("\\", "/");
          await page.screenshot({ path: rec.overviewShot, timeout: 60000 });
        }
        const rolled = rollupGlbs(rec);
        for (const record of rec.anchorRecords) {
          const kindFile = `/assets/3d/living-world/incoming/${record.kind}.glb`;
          record.http = rolled.byUrl.get(kindFile) ? { status: rolled.byUrl.get(kindFile).status } : null;
        }
        rec.glb = { requested: rolled.requested, ok: rolled.ok, failed: rolled.failed, glbs: rolled.glbs };
        rec.ok = true;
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
        `${scene.id} [${vp.key}]: ${rec.ok ? "ok" : "FAIL"} living=${rec.dataset?.worldLivingProps ?? "n/a"} failed=${rec.dataset?.worldLivingPropsFailed ?? "n/a"} humans=${rec.datasetAfter?.worldPopulationHumans ?? rec.dataset?.worldPopulationHumans ?? "n/a"} animals=${rec.datasetAfter?.worldPopulationAnimals ?? rec.dataset?.worldPopulationAnimals ?? "n/a"} glb=${rec.glb?.ok ?? "?"}/${rec.glb?.requested ?? "?"} draws=${rec.budget?.drawCalls ?? "?"} tris=${rec.budget?.triangles ?? "?"} fps=${rec.budget?.fps ?? "?"} errors=${rec.errorCount}${rec.error ? ` err=${rec.error}` : ""}`,
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
  writeReport();
  console.log(`report: ${join(OUT, "scenes-probe.json")}`);
}
