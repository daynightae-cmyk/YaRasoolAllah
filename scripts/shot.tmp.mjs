import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", e => errors.push(String(e)));

async function shot(url, path, wait = 9000) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(wait);
  await page.screenshot({ path });
  const diag = await page.evaluate(() => {
    const h = document.querySelector('[data-visual="world-canvas"]');
    return h ? { ...h.dataset } : null;
  });
  console.log("SHOT", path, "DIAG", JSON.stringify(diag && {
    tier: diag.threeGraphicsTier, ratio: diag.threePixelRatio,
    details: diag.worldDetailCount, frame: diag.threeFrameMs ?? diag.worldFrameMs,
    profile: diag.worldProfileTier, interval: diag.worldProfileFrameIntervalMs,
    scene: diag.scene ?? diag.worldScene,
  }));
}

// Madinah street — the scene the open task is about
await shot("http://127.0.0.1:3000/seerah/world?scene=madinah-walk&diag=1", "D:/Temp/opencode/state-madinah.png");
// A battle scene to check the army/street context too
await shot("http://127.0.0.1:3000/seerah/world?scene=badr-valley&diag=1", "D:/Temp/opencode/state-badr.png");
console.log("ERRORS", JSON.stringify(errors.slice(0, 8)));
await browser.close();
