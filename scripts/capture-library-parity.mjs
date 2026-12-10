/* global document, window */
/**
 * Library REF-01 / REF-68 parity capture.
 *
 * Usage: node scripts/capture-library-parity.mjs <tag> [baseUrl]
 * Writes screenshots + measured geometry into artifacts/reference-parity/library/.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const tag = process.argv[2] ?? "capture";
const base = process.argv[3] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "library");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const consoleErrors = [];
const metrics = {};
const MANIFEST = process.env.YRA_MANUSCRIPT_MANIFEST ?? "";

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
  await page.goto(`${base}/library?door=0`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-visual="library-hub"]', { timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return { context, page };
}

async function hubShot(name, width, height, lang, fullPage = false) {
  const { context, page } = await openPage(width, height, lang);
  await page.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage });
  metrics[name] = await page.evaluate(() => {
    const pick = (sel, root = document) => {
      const el = root.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const hub = document.querySelector('[data-visual="library-hub"]');
    return {
      lang: document.documentElement.lang,
      hub: pick('[data-visual="library-hub"]'),
      plaque: hub ? pick('header', hub) : null,
      search: pick('[role="search"]'),
      portals: hub ? pick('[role="list"]', hub) : null,
      portalCount: hub?.querySelectorAll('[role="listitem"]').length ?? null,
      rail: hub ? pick('aside', hub) : null,
      actions: hub ? pick('nav', hub) : null,
      title: document.querySelector('[data-visual="library-hub"] h1')?.textContent?.trim().slice(0, 80) ?? null,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      viewportW: window.innerWidth,
    };
  });
  await context.close();
}

async function galleryShot(name, width, height, lang) {
  const { context, page } = await openPage(width, height, lang);
  const gallery = page.locator('[data-visual="manuscript-gallery"]');
  await gallery.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await gallery.screenshot({ path: `${out}/${tag}-${name}.png` });
  metrics[name] = {
    cards: await page.locator('[data-visual="manuscript-gallery"] article').count(),
    providers: await page.locator('[data-visual="manuscript-gallery"] article').evaluateAll((nodes) =>
      nodes.map((node) => ({
        provider: node.querySelector("span")?.textContent?.trim(),
        title: node.querySelector("h3")?.textContent?.trim(),
        state: node.querySelector("b")?.textContent?.trim(),
      })),
    ),
  };
  await context.close();
}

async function readerShot(name, width, height, lang) {
  const { context, page } = await openPage(width, height, lang);
  const gallery = page.locator('[data-visual="manuscript-gallery"]');
  await gallery.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const buttons = page.locator('[data-visual="manuscript-gallery"] article button');
  const count = await buttons.count();
  let opened = false;
  let info = {};
  if (count > 0) {
    await buttons.first().click({ force: true });
    const dialog = page.locator('dialog[aria-modal="true"]');
    // Wait for the reader to settle: either a page image loads or a
    // final availability status renders (honest "unavailable" included).
    await page.waitForFunction(() => {
      const d = document.querySelector('dialog[aria-modal="true"]');
      if (!d) return false;
      const img = d.querySelector("img");
      const status = d.querySelector('[role="status"], [role="alert"]');
      return Boolean(img && img.complete && img.naturalWidth > 0) || Boolean(status);
    }, { timeout: 45_000 }).catch(() => undefined);
    await page.waitForTimeout(600);
    opened = await dialog.isVisible().catch(() => false);
    info = await page.evaluate(() => {
      const reader = document.querySelector('dialog[aria-modal="true"]');
      if (!reader) return { opened: false };
      const img = reader.querySelector("img");
      return {
        opened: true,
        title: reader.querySelector("h2")?.textContent?.trim().slice(0, 120) ?? null,
        imageSrc: img?.getAttribute("src")?.slice(0, 240) ?? null,
        imageLoaded: img ? img.complete && img.naturalWidth > 0 : false,
        naturalWidth: img?.naturalWidth ?? null,
        pageLabel: reader.querySelector('[data-reader-page]')?.textContent?.trim() ?? null,
        status: reader.querySelector('[role="status"], [role="alert"]')?.textContent?.trim().slice(0, 300) ?? null,
      };
    });
    if (opened) await page.screenshot({ path: `${out}/${tag}-${name}.png` });
  }
  metrics[name] = { ...info, buttons: count, opened };
  await context.close();
}

await hubShot("ar-1672x941", 1672, 941, "ar");
await hubShot("en-1672x941", 1672, 941, "en");
await hubShot("ar-1440x1000", 1440, 1000, "ar");
await hubShot("ar-390x844", 390, 844, "ar");
await hubShot("en-390x844", 390, 844, "en");
await hubShot("ar-1672x941-full", 1672, 941, "ar", true);
await galleryShot("gallery-ar-1672x941", 1672, 941, "ar");
await readerShot("reader-ar-1672x941", 1672, 941, "ar");

writeFileSync(`${out}/${tag}-metrics.json`, JSON.stringify({ metrics, consoleErrors }, null, 2));
console.log(JSON.stringify({ metrics, consoleErrors }, null, 2));
await browser.close();
