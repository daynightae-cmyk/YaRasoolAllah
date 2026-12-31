// One-off: find the 19px overflow source on /access at 390.
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ar-SA" });
await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3039/access", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(2000);
const out = await page.evaluate(() => {
  const main = document.querySelector("main");
  const w = main.clientWidth;
  const offenders = [...main.querySelectorAll("*")].map((el) => {
    const r = el.getBoundingClientRect();
    return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 44), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), ovf: Math.round(r.right - w) };
  }).filter((x) => x.ovf > 1).sort((a, b) => b.ovf - a.ovf).slice(0, 10);
  return { mainScrollW: main.scrollWidth, mainClientW: main.clientWidth, offenders };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
