/**
 * Kids REF-05 parity capture.
 *
 * Usage: node scripts/capture-kids-parity.mjs <tag> [baseUrl]
 * Writes 1672x941 desktop, 1440x1000 desktop, 390x844 mobile screenshots and a
 * measured-geometry JSON into artifacts/reference-parity/kids/.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const tag = process.argv[2] ?? "capture";
const base = process.argv[3] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "kids");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const consoleErrors = [];
const metrics = {};

async function shot(name, width, height, lang, fullPage = false) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`${name}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => consoleErrors.push(`${name} pageerror: ${err.message}`));
  await page.addInitScript((l) => {
    localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: l }));
    // The entrance ceremony is a once-per-session moment; captures start after it.
    sessionStorage.setItem("yra-splash", "1");
  }, lang);
  await page.goto(`${base}/kids`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage });
  metrics[name] = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      topbar: pick('[data-kids-reference] header'),
      sidebar: pick('[data-kids-reference] aside'),
      journey: pick('[data-kids-slot="journey"]'),
      arcade: pick('[aria-label="بوابات التعلم"], [aria-label="Learning portals"]'),
      bottom: pick('[data-kids-card="adventure"]'),
      weekly: pick('[data-kids-card="weekly"]'),
      dock: pick('[data-kids-dock="start"]'),
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
    };
  });
  await context.close();
}

await shot("ar-1672x941", 1672, 941, "ar");
await shot("en-1672x941", 1672, 941, "en");
await shot("ar-1440x1000", 1440, 1000, "ar");
await shot("ar-390x844", 390, 844, "ar");
await shot("en-390x844", 390, 844, "en");
await shot("ar-1672x941-full", 1672, 941, "ar", true);

writeFileSync(`${out}/${tag}-metrics.json`, JSON.stringify({ metrics, consoleErrors }, null, 2));
console.log(JSON.stringify({ metrics, consoleErrors }, null, 2));
await browser.close();
