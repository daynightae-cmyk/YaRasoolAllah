/* global document, window */
/**
 * Quran REF-03 / REF-63 parity capture (corrected selectors).
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const tag = process.argv[2] ?? "capture";
const base = process.argv[3] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "quran");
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
  await page.goto(`${base}/quran?door=0`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('#quran-reader', { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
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
    const mushaf = document.querySelector('[data-visual="quran-sheet"]');
    return {
      lang: document.documentElement.lang,
      hero: pick('.heroBand'),
      mushaf: pick('[data-visual="quran-sheet"]'),
      sheetHead: pick('.sheetHead'),
      readerBar: pick('.readerBar'),
      sheetTitle: document.querySelector('h2')?.textContent?.trim().slice(0, 80) ?? null,
      player: pick('[data-visual="quran-player"]'),
      reciterStrip: pick('.reciterStrip'),
      tafsirPanel: pick('[data-visual="quran-tafsir-panel"]'),
      queue: pick('[data-visual="quran-queue"]'),
      surahNav: pick('#quran-surah-nav'),
      chapterCount: document.querySelectorAll('.chapterList li').length ?? null,
      mushafImgOk: mushaf?.querySelector('img') ? (() => {
        const img = mushaf.querySelector('img');
        return img.complete && (img.naturalWidth ?? 0) > 0;
      })() : null,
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
