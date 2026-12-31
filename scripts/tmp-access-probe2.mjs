// One-off: the non-SVG/HTML element causing the 19px main scrollWidth on /access at 390.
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
  const html = [...main.querySelectorAll("*")]
    .filter((el) => !(el instanceof SVGElement) && el.namespaceURI === "http://www.w3.org/1999/xhtml")
    .map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 44), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), pos: cs.position, ovf: Math.round(r.right - w) };
    })
    .filter((x) => x.ovf > 1)
    .sort((a, b) => b.ovf - a.ovf)
    .slice(0, 12);
  const sc = getComputedStyle(main);
  return { scrollW: main.scrollWidth, clientW: w, overflowX: sc.overflowX, html, mainCls: main.className, parentCls: main.parentElement?.className };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
