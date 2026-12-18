/**
 * In-world visual + DOM/Three evidence for the sanitized Kaaba derivative
 * (`kaaba-sanctuary`, GLB-005) inside the running Living Seerah World.
 *
 * Opens the real built app (`dist/public` via `npm start`) at makkah-fath with
 * `?diag=1`, waits for the living props to settle (27/27, failed=0), then:
 *   - records the GLB network responses + host dataset
 *   - inspects the live Three.js scene for the GLB object
 *     (`kaaba-sanctuary-reconstruction` + its 4 procedural materials), its
 *     triangle count and world bounding box
 *   - captures the real entry frame on desktop / tablet / phone viewports
 *   - captures close court views (positioned through the diagnostic handle's
 *     `setPlayerPosition`, the same teleport the game exposes) so the model,
 *     door, gold band, plinth and Hateem wall are clearly visible
 *
 * Usage:
 *   node scripts/witness-eye/kaaba-in-world-evidence.mjs --base http://127.0.0.1:3205
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg(
  "out-dir",
  "docs/evidence/witness-eye-20261218/living-world-reconciliation/in-world",
);
const SUMMARY = getArg(
  "summary",
  "docs/evidence/witness-eye-20261218/living-world-reconciliation/kaaba-in-world-evidence.json",
);
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { id: "court-south", x: -14, z: -17, yaw: 0, label: "from the south court (+Z) looking north at the door side" },
  { id: "court-southeast", x: 1, z: -18, yaw: 0.62, label: "southeast diagonal across the open court" },
  { id: "court-east", x: 4, z: -34, yaw: Math.PI / 2, label: "east side looking west at the cube and plinth" },
  { id: "court-west", x: -32, z: -33, yaw: -Math.PI / 2 + 0.25, label: "west side looking east" },
  { id: "court-north-hateem", x: -19, z: -56, yaw: Math.PI, label: "north side behind the Hateem semicircular wall" },
  { id: "court-close-door", x: -2, z: -32, yaw: Math.PI / 2, label: "close to the door-side face from the east" },
];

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

async function openMakkahFath(viewport, label, shots = true) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const glbResponses = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (/fonts\.(googleapis|gstatic)\.com/.test(`${msg.text()} ${msg.location()?.url ?? ""}`)) return;
    consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) return;
    failedRequests.push(`${req.method()} ${req.url()} :: ${req.failure()?.errorText ?? ""}`);
  });
  page.on("response", (res) => {
    if (!res.url().includes("/assets/3d/living-world/")) return;
    if (!/kaaba|manifest\.json/.test(res.url())) return;
    glbResponses.push({
      url: res.url().replace(BASE, ""),
      status: res.status(),
      bytes: Number(res.headers()["content-length"] ?? 0) || null,
    });
  });

  await page.goto(`${BASE}/seerah/world?scene=makkah-fath&diag=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      const d = window.__seerahWorldDiag;
      return Boolean(d && d.getHandle?.() && d.getAmbientState?.() === "ready");
    },
    null,
    { timeout: 240000 },
  );
  await page.waitForFunction(
    () => {
      const host = document.querySelector("[data-world-living-props]");
      const m = /^(\d+)\/(\d+)$/.exec(host?.dataset.worldLivingProps || "");
      if (!m) return false;
      const failed = Number(host.dataset.worldLivingPropsFailed ?? "0");
      return Number(m[1]) + failed >= Number(m[2]);
    },
    null,
    { timeout: 180000 },
  );
  await page.waitForTimeout(1200);
  const dataset = await page.evaluate(() => {
    const host = document.querySelector("[data-world-living-props]");
    return host ? { ...host.dataset } : null;
  });
  const shotsTaken = [];
  if (shots && label === "desktop") {
    const entryPath = `${OUT}/makkah-fath-kaaba-entry-desktop.png`;
    await page.screenshot({ path: entryPath, timeout: 60000 });
    shotsTaken.push(entryPath);
  }
  return { context, page, consoleErrors, pageErrors, failedRequests, glbResponses, dataset, shotsTaken, label };
}

const started = Date.now();
const results = [];

// ---- Desktop: settle + live Three inspection + close court views ----
const desktop = await openMakkahFath({ width: 1280, height: 800 }, "desktop");
const threeInspection = await desktop.page.evaluate(() => {
  const d = window.__seerahWorldDiag;
  const THREE = d.getTHREE();
  const scene = d.getThreeScene();
  const materials = new Set(["KiswaCloth_Procedural", "GoldBand_Procedural", "MarbleBase_Procedural", "RoofStone_Procedural"]);
  let found = null;
  scene.traverse((obj) => {
    if (obj.name === "kaaba-sanctuary-reconstruction") found = obj;
  });
  if (!found) return { found: false };
  found.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(found);
  let materialsSeen = [];
  let primitives = 0;
  let triangles = 0;
  let vertices = 0;
  found.traverse((obj) => {
    if (!obj.isMesh) return;
    primitives += 1;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) if (m?.name) materialsSeen.push(m.name);
    const geo = obj.geometry;
    if (geo) {
      const pos = geo.getAttribute("position");
      if (pos) vertices += pos.count;
      if (geo.index) triangles += geo.index.count / 3;
      else if (pos) triangles += pos.count / 3;
    }
  });
  materialsSeen = [...new Set(materialsSeen)];
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);
  return {
    found: true,
    name: found.name,
    visible: found.visible,
    parentChain: (() => {
      const out = [];
      let p = found.parent;
      while (p) { out.push(p.name || p.type); p = p.parent; }
      return out;
    })(),
    materialsSeen,
    expectedMaterials: [...materials],
    materialsMatch: materialsSeen.length === 4 && materialsSeen.every((m) => materials.has(m)),
    primitives,
    triangles,
    vertices,
    bounds: {
      min: box.min.toArray().map((n) => Number(n.toFixed(3))),
      max: box.max.toArray().map((n) => Number(n.toFixed(3))),
    },
    size: size.toArray().map((n) => Number(n.toFixed(3))),
    center: center.toArray().map((n) => Number(n.toFixed(3))),
  };
});
results.push({
  label: "desktop",
  viewport: { width: 1280, height: 800 },
  dataset: desktop.dataset,
  glbResponses: desktop.glbResponses,
  threeInspection,
  consoleErrors: desktop.consoleErrors,
  pageErrors: desktop.pageErrors,
  failedRequests: desktop.failedRequests,
});
for (const view of VIEWS) {
  const state = await desktop.page.evaluate((v) => {
    const d = window.__seerahWorldDiag;
    const THREE = d.getTHREE();
    const handle = d.getHandle();
    handle.setPlayerPosition(new THREE.Vector3(v.x, 0, v.z), v.yaw);
    const st = handle.getPlayerState();
    return {
      x: Number(st.position.x.toFixed(2)),
      y: Number(st.position.y.toFixed(2)),
      z: Number(st.position.z.toFixed(2)),
      yaw: Number(st.yaw.toFixed(3)),
    };
  }, view);
  await desktop.page.waitForTimeout(900);
  const file = `${OUT}/makkah-fath-kaaba-${view.id}.png`;
  await desktop.page.screenshot({ path: file, timeout: 60000 });
  results.push({ label: `view:${view.id}`, labelAr: view.label, playerState: state, screenshot: file });
}
await desktop.context.close();

// ---- Tablet + phone: real entry frames with the same world ----
for (const [label, viewport] of [
  ["tablet", { width: 834, height: 1112 }],
  ["phone", { width: 390, height: 844 }],
]) {
  const run = await openMakkahFath(viewport, label, false);
  const file = `${OUT}/makkah-fath-kaaba-entry-${label}.png`;
  await run.page.screenshot({ path: file, timeout: 60000 });
  results.push({
    label,
    viewport,
    dataset: run.dataset,
    glbResponses: run.glbResponses,
    screenshot: file,
    consoleErrors: run.consoleErrors,
    pageErrors: run.pageErrors,
    failedRequests: run.failedRequests,
  });
  await run.context.close();
}

await browser.close();
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  sceneId: "makkah-fath",
  elapsedMs: Date.now() - started,
  results,
};
writeFileSync(SUMMARY, `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify({
  out: SUMMARY,
  summary,
}, null, 1).slice(0, 4500));
