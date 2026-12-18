/**
 * Kaaba inspection — opens the original owner-supplied `3d-model.glb`
 * (GLB-005, K:/New folder (5)) in the existing Witness Eye GLB inspector
 * (scripts/witness-eye/asset-viewer.html, read-only) and writes real WebGL
 * captures + a technical inspection report to docs/evidence/witness-eye-20261218/kaaba.
 *
 * Usage: node scripts/witness-eye/kaaba-inspect.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const VIEWER = process.env.WITNESS_EYE_VIEWER_URL || "http://127.0.0.1:3199/";
const MODEL_PATH = process.env.WITNESS_EYE_KAABA_GLB || "/glb/3d-model.glb";
const OUT = join(process.cwd(), "docs", "evidence", "witness-eye-20261218", "kaaba");
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  ["front", 35, 14, 1],
  ["side", 140, 18, 1],
  ["back", 250, 12, 1],
  ["top", 20, 62, 1],
  ["close", 35, 8, 0.5],
  ["close-side", 120, 10, 0.5],
  ["opposite", 215, 10, 0.7],
  ["low", 45, -2, 0.75],
];

const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 1 });
const consoleLines = [];
const failedRequests = [];
page.on("console", (msg) => consoleLines.push(`[${msg.type()}] ${msg.text()}`));
page.on("requestfailed", (req) => failedRequests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText}`));
page.on("response", (res) => {
  if (res.status() >= 400) failedRequests.push(`HTTP ${res.status()} ${res.url()}`);
});

await page.goto(VIEWER, { waitUntil: "load" });
await page.waitForFunction(() => window.__viewerReady === true, null, { timeout: 30000 });
await page.evaluate(() => {
  const canvas = document.getElementById("c");
  document.getElementById("stage").style.width = "1000px";
  document.getElementById("stage").style.height = "720px";
  canvas.style.width = "1000px";
  canvas.style.height = "720px";
  window.setStageSize(1000, 720);
});

const info = await page.evaluate(
  async ({ modelPath }) => window.inspectModel(modelPath, modelPath),
  { modelPath: MODEL_PATH },
);

const detail = await page.evaluate(() => {
  const root = window.__inspectRoot;
  if (!root) return null;
  const nodes = [];
  let totalTris = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const count = g.index ? g.index.count : g.attributes?.position?.count ?? 0;
    const tris = Math.floor(count / 3);
    totalTris += tris;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    g.computeBoundingBox();
    const box = g.boundingBox ? g.boundingBox.clone() : null;
    let world = null;
    if (box) {
      // Transform the local box's 8 corners into world space.
      world = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      const m = o.matrixWorld.elements;
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
            const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
            const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
            world.min[0] = Math.min(world.min[0], wx);
            world.min[1] = Math.min(world.min[1], wy);
            world.min[2] = Math.min(world.min[2], wz);
            world.max[0] = Math.max(world.max[0], wx);
            world.max[1] = Math.max(world.max[1], wy);
            world.max[2] = Math.max(world.max[2], wz);
          }
        }
      }
    }
    nodes.push({
      node: o.name || "(unnamed)",
      parent: o.parent?.name || "",
      tris,
      material: mat?.name || "(none)",
      materialColor: mat?.color ? `#${mat.color.getHexString()}` : null,
      map: Boolean(mat?.map),
      worldBounds: world
        ? {
            min: world.min.map((n) => Number(n.toFixed(2))),
            max: world.max.map((n) => Number(n.toFixed(2))),
          }
        : null,
    });
  });
  // Approximate per-material triangle totals.
  const byMaterial = {};
  for (const n of nodes) {
    const row = (byMaterial[n.material] ||= { meshes: 0, tris: 0 });
    row.meshes += 1;
    row.tris += n.tris;
  }
  return {
    meshNodes: nodes.length,
    totalTris,
    byMaterial,
    nodes: nodes.sort((a, b) => b.tris - a.tris),
  };
});

const shots = [];
for (const [name, az, el, zoom] of VIEWS) {
  await page.evaluate(
    ({ az, el, zoom }) => window.setView(az, el, zoom),
    { az, el, zoom },
  );
  await page.waitForTimeout(120);
  const file = join(OUT, `kaaba-source-${name}.png`);
  await page.locator("#stage").screenshot({ path: file });
  shots.push({ name, az, el, zoom, file: file.replace(process.cwd(), "").replace(/\\/g, "/") });
}

const subsets = [
  { name: "bismillah", nodes: ["BİSMİLLAHİRRAHMA_001"], az: 90, el: 5, zoom: 0.8 },
  { name: "signature", nodes: ["Vasfi_Beyhan_Ece_001"], az: 90, el: 8, zoom: 0.8 },
  { name: "door", nodes: ["Group_006_1", "Group_006_2", "Group_006_3"], az: 90, el: 4, zoom: 1.0 },
  { name: "hateem", nodes: ["Group_063"], az: 180, el: 20, zoom: 1.0 },
];
const subsetShots = [];
for (const subset of subsets) {
  const res = await page.evaluate(
    ({ nodes, az, el, zoom }) => window.inspectSubset(nodes, az, el, zoom, true),
    subset,
  );
  await page.waitForTimeout(120);
  const file = join(OUT, `kaaba-source-detail-${subset.name}.png`);
  await page.locator("#stage").screenshot({ path: file });
  subsetShots.push({ name: subset.name, nodes: subset.nodes, res, file: file.replace(process.cwd(), "").replace(/\\/g, "/") });
}
await page.evaluate(() => {
  window.resetVisibility();
  window.setView(35, 14, 1);
});
await page.waitForTimeout(120);
await page.locator("#stage").screenshot({ path: join(OUT, "kaaba-source-restored.png") });

const report = {
  generatedAt: new Date().toISOString(),
  viewer: VIEWER,
  model: MODEL_PATH,
  info,
  detail,
  shots,
  subsetShots,
  consoleLines,
  failedRequests,
};
writeFileSync(join(OUT, "kaaba-source-inspection.json"), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify(
    {
      ok: info?.ok,
      meshes: info?.meshes,
      triangles: info?.triangles,
      materials: info?.materials,
      textures: info?.textures,
      bounds: info?.bounds,
      shots: shots.length,
      console: consoleLines.length,
      failedRequests: failedRequests.length,
      byMaterial: detail?.byMaterial,
    },
    null,
    2,
  ),
);
await browser.close();
