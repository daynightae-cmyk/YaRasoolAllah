// One-off: capture the single console error seen on /quran during the final review.
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
const page = await ctx.newPage();
const errs = [];
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
page.on("pageerror", (e) => errs.push("PAGEERR:" + String(e).slice(0, 300)));
await page.goto("http://127.0.0.1:3039/quran", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(2500);
console.log(JSON.stringify(errs, null, 1));
await browser.close();
