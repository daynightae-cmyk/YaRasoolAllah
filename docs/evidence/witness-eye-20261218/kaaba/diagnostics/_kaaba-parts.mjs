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
await page.evaluate(() => {
  const canvas = document.getElementById("c");
  document.getElementById("stage").style.width = "1000px";
  document.getElementById("stage").style.height = "720px";
  canvas.style.width = "1000px";
  canvas.style.height = "720px";
  window.setStageSize(1000, 720);
});
await page.evaluate(async () => window.inspectModel("/glb/3d-model.glb", "kaaba"));

const subsets = [
  ["g003-3", ["Group_003_3"], 215, 18, 1],
  ["g003-3-top", ["Group_003_3"], 20, 62, 1],
  ["g003-1", ["Group_003_1"], 215, 18, 1],
  ["g003-1-top", ["Group_003_1"], 20, 62, 1],
  ["g003-10", ["Group_003_10"], 35, 16, 1],
  ["g003-10-back", ["Group_003_10"], 215, 18, 1],
  ["g003-5", ["Group_003_5"], 35, 16, 1],
  ["g003-4", ["Group_003_4"], 35, 16, 1],
  ["g061", ["Group_061"], 35, 16, 1],
  ["g061-back", ["Group_061"], 215, 18, 1],
  ["g001", ["Group_001"], 35, 16, 1],
  ["g006", ["Group_006"], 90, 6, 0.8],
];
for (const [key, names, az, el, zoom] of subsets) {
  const res = await page.evaluate(
    ({ names, az, el, zoom }) => window.inspectSubset(names, az, el, zoom, true),
    { names, az, el, zoom },
  );
  await page.waitForTimeout(140);
  await page.locator("#stage").screenshot({ path: join(OUT, `kaaba-part-${key}.png`) });
  console.log(key, JSON.stringify(res));
}
await browser.close();
