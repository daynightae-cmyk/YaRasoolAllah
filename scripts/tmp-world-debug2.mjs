// One-off: wait longer for the lazy 3D world chunk, then check for the sr-only h1.
import { chromium } from "playwright";

const browser = await chromium.launch();
for (const route of ["/seerah/world", "/seerah/universe"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
  await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3039" + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  for (let i = 0; i < 12; i += 1) {
    await page.waitForTimeout(1500);
    const has = await page.evaluate(() => !!document.querySelector("h1"));
    if (has) { console.log(route, "h1 after", (i + 1) * 1.5, "s"); break; }
    if (i === 11) console.log(route, "still no h1 after 18s");
  }
  const out = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    return { h1: h1?.textContent?.trim() ?? null, w: h1 ? Math.round(h1.getBoundingClientRect().width) : null };
  });
  console.log(route, JSON.stringify(out));
  await ctx.close();
}
await browser.close();
