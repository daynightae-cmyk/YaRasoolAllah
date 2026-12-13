/* global document, getComputedStyle, window */
import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem("yra-portal-seen-v1", "1");
  sessionStorage.setItem("yra-splash", "1");
});
await page.goto("http://127.0.0.1:3300/seerah", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
const data = await page.evaluate(() => {
  const sections = [...document.querySelectorAll("main section, main header, main nav, main article, main aside")].slice(0, 40).map((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      tag: el.tagName.toLowerCase(),
      cls: String(el.className).replace(/_/g, "").slice(0, 70),
      top: Math.round(r.top + window.scrollY),
      height: Math.round(r.height),
      overflow: style.overflow,
      position: style.position,
    };
  });
  const clipped = [];
  for (const el of document.querySelectorAll("main *")) {
    const style = getComputedStyle(el);
    if ((style.overflow === "hidden" || style.overflowY === "hidden") && el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 100) {
      clipped.push({
        cls: String(el.className).replace(/_/g, "").slice(0, 70),
        tag: el.tagName.toLowerCase(),
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        heightStyle: style.height,
      });
    }
  }
  return {
    scrollHeight: document.documentElement.scrollHeight,
    bodyHeight: document.body.getBoundingClientRect().height,
    innerHeight: window.innerHeight,
    sections,
    clipped: clipped.slice(0, 15),
  };
});
console.log(JSON.stringify(data, null, 2));
await page.screenshot({ path: "artifacts/wave-20261213/before/seerah-full.png", fullPage: true });
await browser.close();
