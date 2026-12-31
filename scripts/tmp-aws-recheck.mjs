// One-off: re-check /seerah/aws at 390 with a calm wait (it was mid lazy-load in the sweep).
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ar-SA" });
await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3039/seerah/aws", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(4500);
const out = await page.evaluate(() => ({
  h1: document.querySelector("h1")?.textContent?.trim() ?? null,
  ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  imgs: document.images.length,
  broken: [...document.images].filter((i) => (i.currentSrc || i.getAttribute("src")) && i.complete && i.naturalWidth === 0).length,
}));
console.log(JSON.stringify(out));
await browser.close();
