import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "docs", "evidence", "witness-eye-20261218", "kaaba");
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:3199/", { waitUntil: "load" });
await page.waitForFunction(() => window.__viewerReady === true);
await page.evaluate(async () => window.inspectModel("/glb/3d-model.glb", "kaaba"));

const analysis = await page.evaluate(() => {
  const root = window.__inspectRoot;
  root.updateMatrixWorld(true);
  const per = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const pos = g.attributes.position;
    const idx = g.index;
    const m = o.matrixWorld.elements;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    const visit = (i) => {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      min[0] = Math.min(min[0], wx); max[0] = Math.max(max[0], wx);
      min[1] = Math.min(min[1], wy); max[1] = Math.max(max[1], wy);
      min[2] = Math.min(min[2], wz); max[2] = Math.max(max[2], wz);
    };
    if (idx) {
      const seen = new Set();
      for (let i = 0; i < idx.count; i += 1) {
        const v = idx.getX(i);
        if (seen.has(v)) continue;
        seen.add(v);
        visit(v);
      }
    } else {
      for (let i = 0; i < pos.count; i += 1) visit(i);
    }
    per.push({
      mesh: o.name,
      parent: o.parent?.name || "",
      material: mat?.name || "",
      tris: idx ? idx.count / 3 : pos.count / 3,
      min: min.map((v) => Number(v.toFixed(2))),
      max: max.map((v) => Number(v.toFixed(2))),
      size: max.map((v, i) => Number((v - min[i]).toFixed(2))),
    });
  });
  return per;
});
writeFileSync(join(OUT, "kaaba-primitive-bounds.json"), JSON.stringify(analysis, null, 2));
for (const p of analysis) {
  console.log(`${p.mesh.padEnd(18)} ${p.material.padEnd(28)} t=${String(p.tris).padEnd(6)} min=${JSON.stringify(p.min)} max=${JSON.stringify(p.max)} size=${JSON.stringify(p.size)}`);
}
await browser.close();
