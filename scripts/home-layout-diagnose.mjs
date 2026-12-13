/* global document, getComputedStyle, window */
import { chromium } from "playwright";

const browser = await chromium.launch();
for (const [w, h] of [[1440, 900], [1920, 1080], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => {
    localStorage.setItem("yra-portal-seen-v1", "1");
    sessionStorage.setItem("yra-splash", "1");
  });
  await page.goto("http://127.0.0.1:3300/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const data = await page.evaluate(() => {
    const describe = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).replace(/_/g, "").slice(0, 60),
        top: Math.round(r.top + window.scrollY),
        height: Math.round(r.height),
        display: s.display,
        overflowY: s.overflowY,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      };
    };
    const main = document.querySelector("main");
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      docScrollH: document.documentElement.scrollHeight,
      bodyScrollH: document.body.scrollHeight,
      main: main ? describe(main) : null,
      pageRoot: (() => {
        const el = document.querySelector('[data-visual="home-page"]') ?? main?.firstElementChild;
        return el ? describe(el) : null;
      })(),
      children: main
        ? [...main.querySelectorAll(":scope > div > *, :scope > *")]
            .filter((el) => el.getBoundingClientRect().height > 40)
            .slice(0, 30)
            .map(describe)
        : [],
      homeSections: main
        ? [...main.querySelectorAll("section, header")].slice(0, 30).map((el) => ({ ...describe(el), visual: el.getAttribute("data-visual") }))
        : [],
    };
  });
  console.log("=== " + w + "x" + h + " ===");
  console.log(JSON.stringify(data, null, 1).slice(0, 12000));
  await page.close();
}
await browser.close();
