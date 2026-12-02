import { chromium } from "playwright";
// Landscape handset shot: same touch layer, wider aspect — confirm the stick
// (left), actions (right) and the look hint all clear the dock and stay in the
// thumb-reach zone. iPhone 13 landscape = 844x390.
const scene = process.argv[2] || "badr-valley";
const out = process.argv[3] || "D:/Temp/opencode/mobile-badr-landscape.png";
const errors = [];
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({
  ...{ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1" },
});
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(14000);
const probe = await page.evaluate(() => {
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
  return {
    touchMounted: Boolean(document.querySelector('[data-visual="world-touch-controls"]')),
    stick: r('[data-visual="world-touch-stick"]'),
    sprint: r('[data-visual="world-touch-sprint"]'),
    dock: r('nav[aria-label="بيئات العالم الحي"]'),
    vp: { w: innerWidth, h: innerHeight },
  };
});
await page.screenshot({ path: out, timeout: 60000 });
console.log("LANDSCAPE", out);
console.log("PROBE", JSON.stringify(probe));
console.log("ERR", JSON.stringify(errors.slice(0, 6)));
await browser.close();
