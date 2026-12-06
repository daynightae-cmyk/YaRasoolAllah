/* global document, innerWidth */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3000";
const out = "artifacts/atlas-narrative-walk";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const results = {};

// Desktop: the walk must sit in the stage header and be reachable.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-EG" });
  await context.addInitScript(() => {
    localStorage.setItem("institution-welcome-seen", "true");
    localStorage.setItem("preferred-language", "ar");
    sessionStorage.setItem("yra-splash", "1");
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(`${BASE}/atlas?table=open`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-visual="atlas-narrative-walk"]', { timeout: 45000 });
  const before = await page.locator('[data-visual="atlas-narrative-position"]').innerText();
  await page.screenshot({ path: `${out}/atlas-narrative-walk-1440.jpg`, type: "jpeg", quality: 85, fullPage: false });
  await page.getByRole("button", { name: "المحطة التالية في الترتيب" }).click();
  const after = await page.locator('[data-visual="atlas-narrative-position"]').innerText();
  const url = page.url();
  const selectedPin = await page.locator('[data-marker][aria-pressed="true"]').getAttribute("data-marker");
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth,
    // Named for what it means: true = the document fits the viewport.
    fitsViewport: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  }));
  results.desktop = { before, after, url, selectedPin, ...layout, errors };
  if (!layout.fitsViewport) throw new Error(`Atlas has horizontal overflow at 1440: ${JSON.stringify(layout)}`);
  await page.screenshot({ path: `${out}/atlas-narrative-walk-1440-next.jpg`, type: "jpeg", quality: 85, fullPage: false });
  await context.close();
}

// Phone: the walk must be laid out without horizontal overflow.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ar-EG" });
  await context.addInitScript(() => {
    localStorage.setItem("institution-welcome-seen", "true");
    localStorage.setItem("preferred-language", "ar");
    sessionStorage.setItem("yra-splash", "1");
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/atlas?table=open`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-visual="atlas-narrative-walk"]', { timeout: 45000 });
  await page.locator('[data-visual="atlas-narrative-walk"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/atlas-narrative-walk-390.jpg`, type: "jpeg", quality: 85, fullPage: false });
  const phoneLayout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth,
    fitsViewport: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  }));
  results.phone = {
    position: await page.locator('[data-visual="atlas-narrative-position"]').innerText(),
    ...phoneLayout,
  };
  if (!phoneLayout.fitsViewport) throw new Error(`Atlas has horizontal overflow at 390: ${JSON.stringify(phoneLayout)}`);
  await context.close();
}

writeFileSync(`${out}/report.json`, `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify(results, null, 2));
await browser.close();