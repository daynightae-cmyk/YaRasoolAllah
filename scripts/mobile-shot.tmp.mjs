import { chromium, devices } from "playwright";

const scene = process.argv[2] || "badr-valley";
const out = process.argv[3] || "D:/Temp/opencode/mobile-shot.png";

// A real handset profile: coarse pointer + touch, so the touch controls mount.
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(14000);

// Report whether the touch layer mounted and where the stick sits.
const probe = await page.evaluate(() => {
  const stick = document.querySelector('[data-visual="world-touch-stick"]');
  const actions = document.querySelector('[data-visual="world-touch-controls"] .actions, [data-visual="world-touch-sprint"]')?.closest('.actions');
  const dock = document.querySelector('nav[aria-label="بيئات العالم الحي"]');
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
  return {
    touchLayerMounted: Boolean(document.querySelector('[data-visual="world-touch-controls"]')),
    stickVisible: stick ? getComputedStyle(stick).display !== "none" : false,
    stick: r(stick),
    actions: r(actions),
    dock: r(dock),
    viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
  };
});

await page.screenshot({ path: out });
console.log("MOBILE SHOT", out);
console.log("PROBE", JSON.stringify(probe));
console.log("ERR", JSON.stringify(errors.slice(0, 6)));
await browser.close();
