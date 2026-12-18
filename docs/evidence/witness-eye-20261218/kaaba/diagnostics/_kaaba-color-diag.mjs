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

const palette = await page.evaluate(() => {
  const root = window.__inspectRoot;
  root.updateMatrixWorld(true);
  // Material-name -> debug colour. Keeps mesh geometry, drops missing textures.
  const MAP = {
    "duvarkumas1": { color: 0x151515, roughness: 0.85 },      // kiswa cloth
    "kabah0001": { color: 0x181818, roughness: 0.85 },        // kabah shell
    "kabah0000": { color: 0x0b0b0b, roughness: 0.85 },        // kabah overlay
    "Pano01": { color: 0x6b5420, roughness: 0.45, metalness: 0.65 },
    "Stone_Vein_Gray": { color: 0xd9d4c8, roughness: 0.8 },
    "Stone_Brushed_Khaki": { color: 0xcbbf9f, roughness: 0.8 },
    "[Stone_Brushed_Khaki]1": { color: 0xd9c38a, roughness: 0.4, metalness: 0.7 },
    "Stone_Sandstone_Rectangle": { color: 0xcdbf9f, roughness: 0.85 },
    "Stone_Tile_Squares": { color: 0xe2ddd0, roughness: 0.8 },
    "<Concrete walk>": { color: 0xbdb6a5, roughness: 0.9 },
    "Fencing_Chain_Link": { color: 0x6a5a30, roughness: 0.4, metalness: 0.7 },
    "duvartugla": { color: 0xd7cfbd, roughness: 0.9 },
    "Color_002": { color: 0x1b1b1b, roughness: 0.8 },
    "Color_009": { color: 0x0e0e0e, roughness: 0.8 },
    "Material #47": { color: 0x262626, roughness: 0.8 },
    "Color_D10": { color: 0x6a4a2a, roughness: 0.7 },
    "Wood_Grain_Light": { color: 0x9a7a4a, roughness: 0.7 },
    "Stone_Brushed": { color: 0xcbbf9f, roughness: 0.8 },
    "sutundesen": { color: 0x8c7a5a, roughness: 0.5, metalness: 0.4 },
    "Metal_Panel": { color: 0xc7a447, roughness: 0.35, metalness: 0.8 },
    "Metal_Rough": { color: 0xc7a447, roughness: 0.35, metalness: 0.8 },
    "Metal_Seamed": { color: 0xc7a447, roughness: 0.35, metalness: 0.8 },
    "kapı1": { color: 0xc7a447, roughness: 0.35, metalness: 0.8 },
    "Hacerulesved2": { color: 0x6b7068, roughness: 0.5 },
    "Color_G01": { color: 0xc7a447, roughness: 0.4, metalness: 0.6 },
    "Color_D01": { color: 0xb1862f, roughness: 0.4, metalness: 0.6 },
    "hkashd": { color: 0xb1862f, roughness: 0.4, metalness: 0.6 },
    "skp_front_default": { color: 0x9c8f7a, roughness: 0.8 },
    "11103_PE088356_S4": { color: 0xc7a447, roughness: 0.4, metalness: 0.6 },
    "Color_002 ": { color: 0x1b1b1b, roughness: 0.8 },
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat) continue;
      const name = mat.name?.trim?.() ?? "";
      const spec = MAP[name] ?? { color: 0xff00ff, roughness: 0.8 };
      if (mat.map) { mat.map = null; }
      if (mat.color) mat.color.setHex(spec.color);
      mat.roughness = spec.roughness;
      mat.metalness = spec.metalness ?? 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.needsUpdate = true;
    }
    // Hide the embedded author signature mesh from visual diagnostics.
    o.visible = o.name !== "Vasfi_Beyhan_Ece_001" && o.parent?.name !== "Vasfi_Beyhan_Ece_001";
  });
  return Object.keys(MAP);
});
console.log("mapped", palette.length);

const shots = [];
for (const [name, az, el, zoom] of [
  ["front", 35, 14, 1],
  ["side", 140, 18, 1],
  ["back", 250, 12, 1],
  ["top", 20, 62, 1],
  ["opposite", 215, 10, 0.8],
  ["low", 45, -2, 0.75],
  ["close", 35, 8, 0.55],
  ["close-side", 120, 10, 0.55],
]) {
  await page.evaluate(({ az, el, zoom }) => window.setView(az, el, zoom), { az, el, zoom });
  await page.waitForTimeout(150);
  await page.locator("#stage").screenshot({ path: join(OUT, `kaaba-color-${name}.png`) });
  shots.push(name);
}
await browser.close();
console.log("done", shots.join(","));
