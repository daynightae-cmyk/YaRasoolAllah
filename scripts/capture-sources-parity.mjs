/* global document, window */
/**
 * Sources REF-02 / REF-21 parity capture.
 *
 * Usage: node scripts/capture-sources-parity.mjs <tag> [baseUrl]
 * Writes screenshots + measured geometry into artifacts/reference-parity/sources/.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const tag = process.argv[2] ?? "capture";
const base = process.argv[3] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "sources");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const consoleErrors = [];
const metrics = {};

async function openPage(width, height, lang) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`${width}x${height}-${lang}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => consoleErrors.push(`${width}x${height}-${lang} pageerror: ${err.message}`));
  await page.addInitScript((l) => {
    localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: l }));
    sessionStorage.setItem("yra-splash", "1");
  }, lang);
  await page.goto(`${base}/sources?door=0`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-visual="sources-vault-hero"]', { timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return { context, page };
}

async function shot(name, width, height, lang, fullPage = false) {
  const { context, page } = await openPage(width, height, lang);
  await page.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage });
  metrics[name] = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const hero = document.querySelector('[data-visual="sources-vault-hero"]');
    return {
      lang: document.documentElement.lang,
      hero: pick('[data-visual="sources-vault-hero"]'),
      plate: hero ? pick('img', hero) : null,
      search: pick('[data-visual="sources-search-deck"]'),
      cabinets: pick('[data-visual="source-cabinets"]'),
      stats: pick('[data-visual="sources-stats"]'),
      rail: pick('[data-visual="sources-action-rail"]'),
      deck: pick('[data-visual="sources-browse-deck"]'),
      detailPanel: pick('[data-visual="sources-detail-panel"]'),
      governPanel: pick('[data-visual="sources-govern-panel"]'),
      sourceCount: document.querySelectorAll('[data-source-row]').length,
      heroImgOk: hero?.querySelector('img') ? (() => {
        const img = hero.querySelector('img');
        return img.complete && (img.naturalWidth ?? 0) > 0;
      })() : null,
      treasuryEnter: pick('[data-visual="sources-treasury-enter"]'),
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      viewportW: window.innerWidth,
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
