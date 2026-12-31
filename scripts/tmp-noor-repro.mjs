// One-off: reproduce the /noor 404 the way the sweep sees it (page reused across routes).
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
const page = await ctx.newPage();
const bad = [];
page.on("response", (r) => { if (r.status() >= 400) bad.push({ status: r.status(), url: r.url().slice(0, 180) }); });
page.on("console", (m) => { if (m.type() === "error") bad.push({ console: m.text().slice(0, 200), loc: m.location()?.url?.slice(0, 160) }); });
for (const route of ["/children-tv", "/noor", "/calendar"]) {
  await page.goto("http://127.0.0.1:3039" + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2200);
  console.log(route, "bad:", JSON.stringify(bad.splice(0)));
}
await browser.close();
