import { chromium } from "playwright";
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
await page.evaluate(() => {
  const canvas = document.getElementById("c");
  document.getElementById("stage").style.width = "1000px";
  document.getElementById("stage").style.height = "720px";
  canvas.style.width = "1000px";
  canvas.style.height = "720px";
  window.setStageSize(1000, 720);
});
await page.evaluate(async () => window.inspectModel("/glb/3d-model.glb", "kaaba"));
await page.evaluate(() => {
  const MAP = {
    "kabah0001": 0xff2020,
    "duvarkumas1": 0x20c040,
    "duvartugla": 0x20a0ff,
    "Stone_Brushed_Khaki": 0xffd020,
    "[Stone_Brushed_Khaki]1": 0xff8000,
    "Stone_Sandstone_Rectangle": 0x2040ff,
    "Stone_Vein_Gray": 0xf0f0f0,
    "Color_002": 0xff20ff,
    "Color_009": 0xff9020,
    "<Concrete walk>": 0x806040,
    "Wood_Grain_Light": 0xa06020,
    "Pano01": 0xffe040,
    "kabah0000": 0x000000,
    "skp_front_default": 0x909090,
    "Stone_Tile_Squares": 0x00ffff,
    "Fencing_Chain_Link": 0x606060,
  };
  const root = window.__inspectRoot;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat) continue;
      const name = mat.name?.trim?.() ?? "";
      const spec = MAP[name] ?? 0x222222;
      if (mat.map) mat.map = null;
      mat.color?.setHex(spec);
      mat.emissive?.setHex(0x000000);
      mat.roughness = 0.8;
      mat.metalness = 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.needsUpdate = true;
    }
    o.visible = !["BİSMİLLAHİRRAHMA_001", "Vasfi_Beyhan_Ece_001", "Group_063"].includes(o.name);
  });
});
for (const [name, az, el, zoom] of [
  ["map-front", 35, 14, 1],
  ["map-door", 78, 8, 0.62],
  ["map-back", 215, 18, 1],
  ["map-top", 25, 62, 1],
  ["map-side", 140, 18, 1],
]) {
  await page.evaluate(({ az, el, zoom }) => window.setView(az, el, zoom), { az, el, zoom });
  await page.waitForTimeout(160);
  await page.locator("#stage").screenshot({ path: join(OUT, `kaaba-${name}.png`) });
}
await browser.close();
console.log("done");
