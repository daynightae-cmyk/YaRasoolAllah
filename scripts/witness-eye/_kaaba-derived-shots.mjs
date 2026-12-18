import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "docs", "evidence", "witness-eye-20261218", "living-world-reconciliation", "kaaba-derivative");
mkdirSync(OUT, { recursive: true });
const URL = process.argv[2] ?? "http://127.0.0.1:3198/";
const MODEL = process.argv[3] ?? "/glb/kaaba-sanctuary.glb";
const PREFIX = process.argv[4] ?? "kaaba";

const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(URL, { waitUntil: "load" });
await page.waitForFunction(() => window.__viewerReady === true);
const info = await page.evaluate(async (model) => window.inspectModel(model, "kaaba"), MODEL);
console.log("inspect", JSON.stringify(info));
const views = [
  ["front", 35, 14, 1],
  ["door", 78, 8, 0.62],
  ["side", 140, 18, 1],
  ["hateem", 215, 16, 1],
  ["top", 25, 60, 1],
  ["close", 35, 10, 0.6],
];
for (const [name, az, el, zoom] of views) {
  await page.evaluate(({ az, el, zoom }) => window.setView(az, el, zoom), { az, el, zoom });
  await page.waitForTimeout(160);
  await page.locator("#stage").screenshot({ path: join(OUT, `${PREFIX}-${name}.png`) });
}
console.log("errors", errors.length, errors.slice(0, 5));
await browser.close();
