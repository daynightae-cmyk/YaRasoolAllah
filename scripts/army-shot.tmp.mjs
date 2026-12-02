import { chromium } from "playwright";

// args: scene out shotWait [holdWSeconds]
const scene = process.argv[2] || "badr-valley";
const out = process.argv[3] || "D:/Temp/opencode/army-shot.png";
const wait = Number(process.argv[4] || 15000);
const holdW = Number(process.argv[5] || 0);

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(wait);

// Optionally walk by holding keys (e.g. "w", "wa" = forward+left) toward the army.
if (holdW > 0) {
  const keys = (process.argv[6] || "w").toLowerCase().split("");
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(holdW * 1000);
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(500);
}

const diag = await page.evaluate(() => {
  const h = document.querySelector('[data-visual="world-canvas"]');
  const d = h ? h.dataset : null;
  return { tier: d && d.threeGraphicsTier, details: d && d.worldDetailCount, scene: d && (d.scene || d.worldScene) };
});

await page.screenshot({ path: out, timeout: 120000 });
console.log("SHOT", out, "DIAG", JSON.stringify(diag), "ERR", JSON.stringify(errors.slice(0, 6)));
await browser.close();
