/* global document, location */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const out = join(process.cwd(), "artifacts", "reference-parity", "library");
mkdirSync(out, { recursive: true });
const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
await page.addInitScript(() => {
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
});
await page.goto(`${base}/library/work/${encodeURIComponent("openiti_work_0242IbnAslamTusi.Arbacoun")}?door=0`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/02-detail-before-ar-1672x941.png` });
const info = await page.evaluate(() => ({
  url: location.href,
  lang: document.documentElement.lang,
  title: document.querySelector("#catalog-work-title")?.textContent?.trim() ?? null,
  h1: document.querySelector("h1")?.textContent?.trim() ?? null,
  chamber: (() => { const el = document.querySelector('[data-visual="catalog-reading-chamber"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })(),
  bodyText: document.body.innerText.slice(0, 600),
  scrollH: document.documentElement.scrollHeight,
}));
console.log(JSON.stringify({ info, errors: errors.slice(0, 10) }, null, 2));
await context.close();
await browser.close();
