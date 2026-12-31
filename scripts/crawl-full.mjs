import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit";
const ROUTES = [
  ["home", "/"], ["mihrab", "/mihrab"], ["mihrab-hifz", "/mihrab/hifz"], ["mihrab-fortress", "/mihrab/fortress"],
  ["mihrab-river", "/mihrab/hifz/river"], ["mihrab-audio", "/mihrab/audio"], ["quran", "/quran"], ["tafsir", "/tafsir"],
  ["quran-audio", "/quran-audio"], ["audio", "/audio"], ["seerah", "/seerah"], ["seerah-database", "/seerah/database"],
  ["seerah-terrain", "/seerah/terrain"], ["seerah-universe", "/seerah/universe"], ["seerah-world", "/seerah/world"],
  ["seerah-aws", "/seerah/aws"], ["hadith", "/sunnah"], ["library", "/library"], ["atlas", "/atlas"], ["daily", "/daily"],
  ["daily-verse", "/daily-verse"], ["prayer-guide", "/prayer-guide"], ["islamic-knowledge", "/islamic-knowledge"],
  ["five-pillars", "/five-pillars"], ["women-in-islam", "/women-in-islam"], ["calendar", "/calendar"],
  ["digital-tasbih", "/digital-tasbih"], ["qibla-compass", "/qibla-compass"], ["prophetic-day", "/prophetic-day"],
  ["who-is-muhammad", "/who-is-muhammad"], ["relationships", "/relationships"], ["kids", "/kids"],
  ["kids-library", "/kids/library"], ["quran-kids", "/quran-kids"], ["prophets-kids", "/prophets-kids"],
  ["seerah-kids", "/seerah-kids"], ["games-kids", "/games-kids"], ["creative-kids", "/creative-kids"],
  ["values-kids", "/values-kids"], ["sounds-kids", "/sounds-kids"], ["rewards-kids", "/rewards-kids"],
  ["basirah", "/basirah"], ["sources", "/sources"], ["access", "/access"], ["about", "/about"],
  ["privacy", "/privacy"], ["terms", "/terms"], ["contact", "/contact"], ["noor", "/noor"], ["media-review", "/media-review"],
];
const VIEWPORTS = [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]];
const browser = await chromium.launch({ headless: true });
const results = [];

async function auditPage(context, key, route, vpName) {
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 360)); });
  page.on("pageerror", (err) => pageErrors.push(String(err).slice(0, 360)));
  const started = Date.now();
  let httpStatus = null;
  try {
    const resp = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    httpStatus = resp ? resp.status() : null;
  } catch (e) { pageErrors.push("NAV: " + String(e).slice(0, 200)); }
  await page.waitForTimeout(2600);
  const elapsed = Date.now() - started;
  const info = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.05; };
    const txt = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();
    const headings = [...document.querySelectorAll("h1,h2")].filter(vis).slice(0, 10).map((el) => `${el.tagName}:${txt(el).slice(0, 70)}`);
    const textEls = [...document.querySelectorAll("p,span,a,button,li,h1,h2,h3,h4,label,small,strong,em,div")].filter((el) => el.children.length === 0 && vis(el) && txt(el).length > 0);
    let tiny = 0; const tinySamples = [];
    for (const el of textEls) { const size = parseFloat(getComputedStyle(el).fontSize); if (size < 12) { tiny++; if (tinySamples.length < 5) tinySamples.push(`${size.toFixed(1)}px:${txt(el).slice(0, 30)}`); } }
    const imgs = [...document.querySelectorAll("img")];
    const main = document.querySelector("main");
    const links = [...document.querySelectorAll("a[href]")].filter(vis).map((a) => a.getAttribute("href"));
    const buttons = [...document.querySelectorAll("button")].filter(vis);
    return {
      url: location.pathname + location.search,
      title: document.title, lang: document.documentElement.lang, dir: document.documentElement.dir,
      h1: headings.filter((h) => h.startsWith("H1")), h2: headings.filter((h) => h.startsWith("H2")),
      textLen: (document.body.innerText || "").replace(/\s+/g, " ").trim().length,
      mainTextLen: main ? (main.innerText || "").replace(/\s+/g, " ").trim().length : 0,
      hasMain: !!main, hasSidebarNav: !!document.querySelector("aside"),
      scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      tinyCount: tiny, tinySamples, textElCount: textEls.length,
      imgCount: imgs.length, imgsNoAlt: imgs.filter((i) => !i.hasAttribute("alt")).length,
      brokenImgs: imgs.filter((im) => im.complete && im.naturalWidth === 0).length,
      linkCount: links.length, uniqueLinks: [...new Set(links)],
      buttonCount: buttons.length, canvasCount: document.querySelectorAll("canvas").length,
      hasViteErrorOverlay: !!document.querySelector("vite-error-overlay"),
    };
  });
  await page.close();
  return { key, route, viewport: vpName, httpStatus, elapsed, consoleErrors, pageErrors, ...info };
}

async function runPool(items, ctx, vpName, worker) {
  let idx = 0;
  const run = async () => {
    while (idx < items.length) {
      const my = idx++;
      const [key, route] = items[my];
      try {
        const r = await auditPage(ctx, key, route, vpName);
        results.push(r);
        console.log(`${vpName} ${route} -> ${r.httpStatus} url=${r.url} text=${r.textLen} main=${r.mainTextLen} tiny=${r.tinyCount} ovf=${r.scrollWidth - r.clientWidth} errs=${r.pageErrors.length + r.consoleErrors.length}`);
      } catch (e) {
        console.log(`FAIL ${vpName} ${route}: ${String(e).slice(0, 160)}`);
        results.push({ key, route, viewport: vpName, fatal: String(e).slice(0, 300) });
      }
    }
  };
  await Promise.all(Array.from({ length: worker }, run));
}

for (const [vpName, viewport] of VIEWPORTS) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: "ar-EG", serviceWorkers: "block" });
  await context.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
  await runPool(ROUTES, context, vpName, 2);
  await context.close();
}
await browser.close();
results.sort((a, b) => (a.viewport === b.viewport ? ROUTES.findIndex((r) => r[0] === a.key) - ROUTES.findIndex((r) => r[0] === b.key) : a.viewport === "desktop" ? -1 : 1));
fs.writeFileSync(path.join(OUT, "crawl-full.json"), JSON.stringify({ base: BASE, capturedAt: new Date().toISOString(), results }, null, 2));
console.log("DONE", results.length);
