// One-off: confirm the sr-only h1 on /seerah/world and /seerah/universe.
import { chromium } from "playwright";

const browser = await chromium.launch();
for (const route of ["/seerah/world", "/seerah/universe"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
  await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3039" + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const out = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    return { h1: h1?.textContent?.trim() ?? null, w: h1 ? Math.round(h1.getBoundingClientRect().width) : null, h: h1 ? Math.round(h1.getBoundingClientRect().height) : null, ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  console.log(route, JSON.stringify(out));
  await ctx.close();
}
await browser.close();
