/**
 * W2 (2026-12-19) — grand crowd field runtime probe.
 *
 * Runtime proof for the W2 unit (owner prompt §3 makkah-fath): the grand
 * crowd field must EXIST in the live scene graph (instanced, ≥1500 human
 * representations on desktop-high), stay inside the camera frustum, respect
 * the FAR policy at runtime, keep plain banners, and cost a bounded draw
 * budget — captured from the real preview (default http://127.0.0.1:3205).
 *
 * Phases:
 *  1. desktop 1440x900 makkah-fath: ambient ready + props settled +
 *     grand crowd dataset (GRAND_FATH, humans ≥ 1500);
 *  2. scene-graph enumeration of every grand-crowd-* InstancedMesh
 *     (counts by LOD band, animals, banners) + renderer budget
 *     (draw calls / triangles / fps / frame ms from getAmbientStats);
 *  3. entry view: instance NDC projection (in-frame share) + overview shot;
 *  4. Kaaba approach view (~38 m south of the focus): crowd + banner
 *     in-frame share, sway motion proof (figure-band matrices move between
 *     two samples while the visitor is near), approach shot;
 *  5. tablet (820x1180) and phone (390x844) runs: dataset counts only;
 *  6. control scene (desert-camp): no grand crowd field may exist.
 *
 * Outputs (under --out, default docs/evidence/world-living-20261219/w2):
 *  - grand-crowd-report.json
 *  - shots/ PNGs
 *
 * Usage:
 *   node scripts/witness-eye/w2-grand-crowd-probe.mjs \
 *     [--base http://127.0.0.1:3205] \
 *     [--out docs/evidence/world-living-20261219/w2] [--skip-shots]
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
const OUT = getArg("out", "docs/evidence/world-living-20261219/w2");
const SKIP_SHOTS = args.includes("--skip-shots");
const SHOTS = join(OUT, "shots");
const TIMEOUT = Number(getArg("timeout", "240000"));
const SETTLE_TIMEOUT = Number(getArg("settle-timeout", "150000"));
const EVAL_TIMEOUT_MS = 45000;

if (!SKIP_SHOTS) mkdirSync(SHOTS, { recursive: true });
mkdirSync(OUT, { recursive: true });

function withTimeout(promise, ms, label) {
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`probe timeout after ${ms}ms: ${label}`)), ms);
  });
  return Promise.race([promise, guard]).finally(() => clearTimeout(timer));
}

function writeReport() {
  writeFileSync(join(OUT, "grand-crowd-report.json"), JSON.stringify(report, null, 2));
}

function makeRec() {
  return { consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], assetResponses: [] };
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

/** Enumerate every grand-crowd InstancedMesh in the live scene graph. */
async function readCrowdGraph(page) {
  return page.evaluate(() => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    if (!three) return null;
    const meshes = [];
    let humans = 0;
    let horses = 0;
    let camels = 0;
    let banners = 0;
    three.traverse((object) => {
      if (!object.name || !object.name.startsWith("grand-crowd-")) return;
      if (!object.isInstancedMesh) return;
      const isHuman = /-s\d+-(figure|silhouette|horizon)$/.test(object.name);
      const isHorse = /-horse$/.test(object.name);
      const isCamel = /-camel$/.test(object.name);
      const isBanner = /-banner-/.test(object.name);
      if (isHuman) humans += object.count;
      if (isHorse) horses += object.count;
      if (isCamel) camels += object.count;
      if (isBanner && /poles|cloth/.test(object.name)) banners += object.count;
      meshes.push({
        name: object.name,
        count: object.count,
        visible: object.visible,
        frustumCulled: object.frustumCulled,
        category: isHuman ? "human" : isHorse ? "horse" : isCamel ? "camel" : isBanner ? "banner" : "other",
      });
    });
    const group = three.getObjectByName("grand-crowd-GRAND_FATH");
    return {
      found: Boolean(group),
      groupName: group?.name ?? null,
      groupUserData: group ? { forbidden: group.userData.forbidden, noProminentIndividual: group.userData.noProminentIndividual } : null,
      meshCount: meshes.length,
      humans,
      horses,
      camels,
      bannerInstances: banners,
      meshes: meshes.sort((a, b) => a.name.localeCompare(b.name)),
    };
  });
}

/** Project crowd instance positions into the camera frame; in-frame share. */
async function readInFrame(page, sampleLimit) {
  return page.evaluate((limit) => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    const camera = diag?.getCamera?.();
    const T = diag?.getTHREE?.();
    if (!three || !camera || !T) return null;
    const mesh = [];
    three.traverse((object) => {
      if (object.isInstancedMesh && object.name.startsWith("grand-crowd-") && /-s\d+-(figure|silhouette|horizon)$/.test(object.name)) {
        mesh.push(object);
      }
    });
    if (!mesh.length) return null;
    const matrix = new T.Matrix4();
    const world = new T.Vector3();
    let sampled = 0;
    let inFrame = 0;
    const perBand = { figure: { sampled: 0, inFrame: 0 }, silhouette: { sampled: 0, inFrame: 0 }, horizon: { sampled: 0, inFrame: 0 } };
    for (const object of mesh) {
      const band = /-figure$/.test(object.name) ? "figure" : /-silhouette$/.test(object.name) ? "silhouette" : "horizon";
      const stride = Math.max(1, Math.floor(object.count / Math.max(1, Math.ceil(limit / mesh.length))));
      for (let i = 0; i < object.count; i += stride) {
        if (sampled >= limit) break;
        object.getMatrixAt(i, matrix);
        world.setFromMatrixPosition(matrix);
        const ndc = world.clone().project(camera);
        const inside = Math.abs(ndc.x) <= 1.2 && Math.abs(ndc.y) <= 1.2 && ndc.z > -1 && ndc.z < 1;
        sampled++;
        perBand[band].sampled++;
        if (inside) {
          inFrame++;
          perBand[band].inFrame++;
        }
      }
    }
    return { sampled, inFrame, inFrameShare: sampled ? Number((inFrame / sampled).toFixed(3)) : 0, perBand };
  }, sampleLimit);
}

/** Read one matrix element fingerprint of the figure band (sway proof). */
async function readFigureFingerprint(page) {
  return page.evaluate(() => {
    const diag = window.__seerahWorldDiag;
    const three = diag?.getThreeScene?.();
    if (!three) return null;
    const parts = [];
    three.traverse((object) => {
      if (!object.isInstancedMesh || !/-s\d+-figure$/.test(object.name)) return;
      const matrix = object.instanceMatrix.array;
      // First 4 instances × first 8 elements is enough motion signal.
      for (let i = 0; i < Math.min(64, matrix.length); i++) parts.push(matrix[i].toFixed(5));
    });
    return parts.join("|");
  });
}

async function readRendererBudget(page) {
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
      grandCrowdId: stats.grandCrowdId ?? null,
      grandCrowdHumans: stats.grandCrowdHumans ?? 0,
      grandCrowdAnimals: stats.grandCrowdAnimals ?? 0,
      grandCrowdBanners: stats.grandCrowdBanners ?? 0,
      grandCrowdChunks: stats.grandCrowdChunks ?? 0,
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

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  unit: "W2 grand crowd field (makkah-fath)",
  disclosure: {
    // detectGraphicsTier demands ≥8 cores and ≥8 GB for the "high" tier, which
    // maps to the desktop-high population tier (the owner's 1500+ target).
    // This evidence machine reports 4 cores, so the official desktop run
    // simulates desktop-class capacity signals (hardwareConcurrency=8,
    // deviceMemory=8) in the headless browser via addInitScript. The native
    // run records the tier this machine actually resolves to. Both are real
    // runtime measurements of the shipped engine; only the device signals are
    // simulated, and that is stated here.
    nativeRun: "real device signals",
    desktopClassRun: "simulated hardwareConcurrency=8 + deviceMemory=8 in headless Chrome",
  },
  desktopNative: null,
  desktopDesktopClass: null,
  tablet: null,
  phone: null,
  control: null,
};

/** Tier-aware human expectation: desktop-high must carry the owner's 1500+. */
function expectedHumansForTier(tier) {
  if (tier === "high") return 1500;
  if (tier === "low") return 300;
  return 850; // balanced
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
  // ---- Phase 1-4: desktop (native signals + simulated desktop-class) -------
  async function runDesktopPhase(reportKey, { simulateDesktopClass, fullEvidence }) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    if (simulateDesktopClass) {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8, configurable: true });
        Object.defineProperty(navigator, "deviceMemory", { get: () => 8, configurable: true });
      });
    }
    const page = await context.newPage();
    const rec = { ...makeRec(), simulateDesktopClass };
    attachListeners(page, rec);
    await openScene(page, "makkah-fath");

    // Capture the dataset BEFORE the gate so a failure is diagnosable.
    rec.datasetEarly = await readDataset(page);
    const graphicsTier = rec.datasetEarly?.threeGraphicsTier ?? "unknown";
    rec.graphicsTier = graphicsTier;
    const expectedHumans = expectedHumansForTier(graphicsTier);

    // Grand crowd dataset gate: the field must exist with the tier's target.
    try {
      await page.waitForFunction(
        (min) => {
          const host = document.querySelector("[data-world-living-props]");
          return host?.dataset.worldGrandCrowdId === "GRAND_FATH" && Number(host.dataset.worldGrandCrowdHumans ?? 0) >= min;
        },
        expectedHumans,
        { timeout: 90000, polling: 300 },
      );
    } catch (error) {
      rec.gateError = String(error);
      rec.datasetAtGate = await readDataset(page);
      rec.consoleWarningSamples = rec.consoleWarnings.slice(0, 8);
      report[reportKey] = rec;
      writeReport();
      await context.close();
      throw error;
    }
    rec.dataset = await readDataset(page);
    rec.expectedHumans = expectedHumans;
    rec.graph = await withTimeout(readCrowdGraph(page), EVAL_TIMEOUT_MS, "crowd graph");
    rec.budgetAtEntry = await withTimeout(readRendererBudget(page), EVAL_TIMEOUT_MS, "budget");

    if (!fullEvidence) {
      rec.consoleErrors = rec.consoleErrors.slice(0, 8);
      rec.pageErrors = rec.pageErrors.slice(0, 8);
      rec.failedRequests = rec.failedRequests.slice(0, 8);
      rec.consoleWarningCount = rec.consoleWarnings.length;
      report[reportKey] = rec;
      writeReport();
      await context.close();
      return;
    }

    // Entry view: in-frame share + overview shot.
    const config = await page.evaluate(() => {
      const diag = window.__seerahWorldDiag;
      const c = diag?.getSceneConfig?.();
      return c ? { x: c.entryPosition.x, z: c.entryPosition.z, yaw: c.entryYaw ?? 0 } : null;
    });
    if (config) await teleport(page, config.x, config.z, config.yaw);
    rec.entryInFrame = await withTimeout(readInFrame(page, 60), EVAL_TIMEOUT_MS, "entry in-frame");
    if (!SKIP_SHOTS) {
      rec.entryShot = join(SHOTS, `makkah-fath-w2-${reportKey}-entry.png`).replaceAll("\\", "/");
      await page.screenshot({ path: rec.entryShot, timeout: 60000 });
    }

    // Kaaba approach: stand ~36 m south-west of the focus on the open ground
    // (the south-east line is blocked by the courtyard houses at (-8,-18) and
    // (8,-16)), look at the focus. Focus is the sanctioned kaaba-sanctuary
    // placement (-14, -36).
    // three.js forward = (-sin yaw, -cos yaw) → yaw = atan2(-tx, -tz).
    const focus = { x: -14, z: -36 };
    const camX = focus.x - 30;
    const camZ = focus.z - 20;
    const yawToFocus = Math.atan2(-(focus.x - camX), -(focus.z - camZ));
    await teleport(page, camX, camZ, yawToFocus);
    rec.approachInFrame = await withTimeout(readInFrame(page, 60), EVAL_TIMEOUT_MS, "approach in-frame");
    rec.approachGraph = await withTimeout(readCrowdGraph(page), EVAL_TIMEOUT_MS, "approach graph");

    // Sway proof: the figure band matrices move while the visitor is near.
    const swayBefore = await withTimeout(readFigureFingerprint(page), EVAL_TIMEOUT_MS, "sway before");
    await page.waitForTimeout(900);
    const swayAfter = await withTimeout(readFigureFingerprint(page), EVAL_TIMEOUT_MS, "sway after");
    rec.sway = {
      before: swayBefore ? swayBefore.slice(0, 64) : null,
      moved: Boolean(swayBefore && swayAfter && swayBefore !== swayAfter),
    };

    // Banner in-frame proof from the approach view.
    rec.bannerInFrame = await page.evaluate(() => {
      const diag = window.__seerahWorldDiag;
      const three = diag?.getThreeScene?.();
      const camera = diag?.getCamera?.();
      const T = diag?.getTHREE?.();
      if (!three || !camera || !T) return null;
      let sampled = 0;
      let inFrame = 0;
      const matrix = new T.Matrix4();
      const world = new T.Vector3();
      three.traverse((object) => {
        if (!object.isInstancedMesh || !/-banner-poles$/.test(object.name)) return;
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix);
          world.setFromMatrixPosition(matrix);
          const ndc = world.clone().project(camera);
          sampled++;
          if (Math.abs(ndc.x) <= 1.2 && Math.abs(ndc.y) <= 1.2 && ndc.z > -1 && ndc.z < 1) inFrame++;
        }
      });
      return { sampled, inFrame };
    });

    if (!SKIP_SHOTS) {
      rec.approachShot = join(SHOTS, `makkah-fath-w2-${reportKey}-kaaba-approach.png`).replaceAll("\\", "/");
      await page.screenshot({ path: rec.approachShot, timeout: 60000 });
    }
    rec.budgetAfter = await withTimeout(readRendererBudget(page), EVAL_TIMEOUT_MS, "budget after");

    // GLB HTTP rollup (the scene's manifest props must still be 200).
    const byUrl = new Map();
    for (const r of rec.assetResponses) if (!byUrl.has(r.url)) byUrl.set(r.url, r);
    const glbs = [...byUrl.values()].filter((r) => r.url.endsWith(".glb"));
    rec.glb = { requested: glbs.length, ok: glbs.filter((g) => g.status === 200).length, failed: glbs.filter((g) => g.status >= 400).length };

    rec.consoleErrors = rec.consoleErrors.slice(0, 8);
    rec.pageErrors = rec.pageErrors.slice(0, 8);
    rec.failedRequests = rec.failedRequests.slice(0, 8);
    rec.consoleWarningCount = rec.consoleWarnings.length;
    report[reportKey] = rec;
    writeReport();
    await context.close();
  }

  // Native signals first (records the tier this machine actually resolves),
  // then the official desktop-class run (simulated 8c/8GB, full evidence).
  await runDesktopPhase("desktopNative", { simulateDesktopClass: false, fullEvidence: false });
  await runDesktopPhase("desktopDesktopClass", { simulateDesktopClass: true, fullEvidence: true });

  // ---- Phase 5: tablet + phone ---------------------------------------------
  for (const [key, viewport] of [
    ["tablet", { width: 820, height: 1180 }],
    ["phone", { width: 390, height: 844 }],
  ]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true, isMobile: key === "phone" });
    const page = await context.newPage();
    const rec = makeRec();
    attachListeners(page, rec);
    try {
      await openScene(page, "makkah-fath");
      await page.waitForFunction(
        () => {
          const host = document.querySelector("[data-world-living-props]");
          return host?.dataset.worldGrandCrowdId === "GRAND_FATH";
        },
        null,
        { timeout: 90000, polling: 300 },
      );
      rec.dataset = await readDataset(page);
      rec.budget = await withTimeout(readRendererBudget(page), EVAL_TIMEOUT_MS, `${key} budget`);
      if (!SKIP_SHOTS) {
        rec.shot = join(SHOTS, `makkah-fath-w2-${key}.png`).replaceAll("\\", "/");
        await page.screenshot({ path: rec.shot, timeout: 60000 });
      }
    } catch (error) {
      rec.error = String(error);
    }
    report[key] = rec;
    writeReport();
    await context.close();
  }

  // ---- Phase 6: control scene (no grand crowd) ------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const rec = makeRec();
    attachListeners(page, rec);
    try {
      await openScene(page, "desert-camp");
      rec.dataset = await readDataset(page);
      rec.graph = await withTimeout(readCrowdGraph(page), EVAL_TIMEOUT_MS, "control graph");
    } catch (error) {
      rec.error = String(error);
    }
    report.control = rec;
    writeReport();
    await context.close();
  }
} finally {
  await browser.close();
  writeFileSync(join(OUT, "grand-crowd-report.json"), JSON.stringify(report, null, 2));
  console.log(`report: ${join(OUT, "grand-crowd-report.json")}`);
}

// ---- console summary ---------------------------------------------------------
for (const key of ["desktopNative", "desktopDesktopClass"]) {
  const d = report[key];
  if (!d) continue;
  if (d.gateError) {
    console.log(`${key}: GATE FAIL tier=${d.graphicsTier} expected≥${d.expectedHumans} dataset=${JSON.stringify(d.datasetAtGate ?? d.datasetEarly ?? null)}`);
    console.log(`${key}: warnings=${JSON.stringify(d.consoleWarningSamples ?? [])}`);
    continue;
  }
  console.log(`${key}: tier=${d.graphicsTier} humans=${d.graph?.humans} (expected≥${d.expectedHumans}) horses=${d.graph?.horses} camels=${d.graph?.camels} banners=${d.graph?.bannerInstances} meshes=${d.graph?.meshCount}`);
  if (d.entryInFrame) {
    console.log(`  entry: inFrame=${d.entryInFrame.inFrame}/${d.entryInFrame.sampled} share=${d.entryInFrame.inFrameShare}`);
    console.log(`  approach: inFrame=${d.approachInFrame?.inFrame}/${d.approachInFrame?.sampled} share=${d.approachInFrame?.inFrameShare} swayMoved=${d.sway?.moved}`);
    console.log(`  banners inFrame: ${d.bannerInFrame?.inFrame}/${d.bannerInFrame?.sampled}`);
    console.log(`  budget: draws=${d.budgetAtEntry?.drawCalls} tris=${d.budgetAtEntry?.triangles} fps=${d.budgetAtEntry?.fps} frameMs=${d.budgetAtEntry?.frameTimeMs}`);
    console.log(`  glb: ${d.glb?.ok}/${d.glb?.requested} errors=${d.consoleErrors.length + d.pageErrors.length + d.failedRequests.length}`);
  }
}
for (const key of ["tablet", "phone", "control"]) {
  const r = report[key];
  if (!r) continue;
  if (r.error) console.log(`${key}: ERROR ${r.error}`);
  else console.log(`${key}: grandCrowdId=${r.dataset?.worldGrandCrowdId ?? "n/a"} humans=${r.dataset?.worldGrandCrowdHumans ?? "n/a"} animals=${r.dataset?.worldGrandCrowdAnimals ?? "n/a"} banners=${r.dataset?.worldGrandCrowdBanners ?? "n/a"}`);
}
