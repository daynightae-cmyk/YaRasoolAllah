// One-off: identify the /noor 404 request and the /calendar geolocation console error source.
import { chromium } from "playwright";

const browser = await chromium.launch();
for (const route of ["/noor", "/calendar"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
  await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
  const page = await ctx.newPage();
  const bad = [];
  const errs = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push({ status: r.status(), url: r.url().slice(0, 160) }); });
  page.on("console", (m) => { if (m.type() === "error") errs.push({ text: m.text().slice(0, 200), loc: m.location() }); });
  page.on("requestfailed", (r) => bad.push({ failed: r.failure()?.errorText, url: r.url().slice(0, 160) }));
  await page.goto("http://127.0.0.1:3039" + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
  console.log(route, JSON.stringify({ bad, errs }, null, 1));
  await ctx.close();
}
await browser.close();
