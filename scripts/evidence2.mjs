import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/evidence2";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { at: new Date().toISOString(), probes: [], missingLinks: [], fullshots: [], console: [] };

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-EG", serviceWorkers: "block" });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("yra-portal-seen-v1", "1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.setItem("yra-splash", "1");
  } catch {}
});

const MISSING = [
  "/mihrab/hifz/castles", "/mihrab/hifz/atlas", "/mihrab/hifz/tajweed", "/mihrab/hifz/meaning",
  "/mihrab/hifz/khatma", "/mihrab/hifz/circle",
  "/mihrab/fortress/shield", "/mihrab/fortress/ruqyah", "/mihrab/fortress/night",
  "/mihrab/service/times", "/mihrab/service/prayer", "/mihrab/service/calendar", "/mihrab/service/zakat",
  "/mihrab/service/library", "/mihrab/service/accessibility", "/mihrab/service/begin", "/mihrab/service/cards",
];

const page = await ctx.newPage();
for (const p of MISSING) {
  await page.goto(BASE + p, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(1300);
  const info = await page.evaluate(() => ({
    url: location.pathname + location.search,
    h1: [...document.querySelectorAll("h1")].map((e) => (e.innerText || "").replace(/\s+/g, " ").slice(0, 80)).join(" | "),
    text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 160),
    hasMain: !!document.querySelector("main"),
  }));
  report.missingLinks.push({ path: p, ...info });
  console.log("PROBE", p, "=>", info.h1, "|", info.text.slice(0, 90));
}
await page.screenshot({ path: path.join(OUT, "hub-missing-link-notfound.png") });
await page.close();

// Fortress with long wait
{
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 200)));
  await p.goto(BASE + "/mihrab/fortress", { waitUntil: "domcontentloaded", timeout: 60000 });
  const t0 = Date.now();
  let loaded = false;
  for (let i = 0; i < 30; i++) {
    await p.waitForTimeout(500);
    const txt = await p.evaluate(() => (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim());
    if (txt.length > 100) { loaded = true; break; }
  }
  const elapsed = Date.now() - t0;
  const info = await p.evaluate(() => ({
    h1: [...document.querySelectorAll("h1")].map((e) => e.innerText).join(" | "),
    textLen: (document.querySelector("main")?.innerText || "").length,
    textHead: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").slice(0, 300),
    buttons: document.querySelectorAll("main button").length,
    links: [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")).filter(Boolean).slice(0, 15),
    scrollH: document.documentElement.scrollHeight,
  }));
  await p.screenshot({ path: path.join(OUT, "fortress-desktop-fullpage.png"), fullPage: true });
  report.probes.push({ test: "fortress-desktop", loaded, elapsed, ...info, errs });
  console.log("FORTRESS", { loaded, elapsed, textLen: info.textLen, h1: info.h1, scrollH: info.scrollH, errs });
  await p.close();
}

// Full page shots of key routes
const FULL = ["/", "/mihrab", "/mihrab/hifz", "/mihrab/hifz/river", "/daily", "/seerah", "/seerah/database",
  "/seerah/world", "/seerah/universe", "/seerah/terrain", "/kids", "/kids/library", "/quran-kids", "/prophets-kids",
  "/seerah-kids", "/games-kids", "/creative-kids", "/values-kids", "/sounds-kids", "/rewards-kids",
  "/quran", "/quran-audio", "/sunnah", "/library", "/atlas"];
for (const route of FULL) {
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 240)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 240)));
  await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3000);
  const info = await p.evaluate(() => ({
    url: location.pathname + location.search,
    h1: [...document.querySelectorAll("h1")].map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 70)).join(" | "),
    textLen: (document.querySelector("main")?.innerText || "").length,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    scrollH: document.documentElement.scrollHeight,
    sidebarScrollH: (() => { const el = document.querySelector("aside [class*='nav'], aside nav, aside"); return el ? { sh: el.scrollHeight, ch: el.clientHeight, overflowY: getComputedStyle(el).overflowY } : null; })(),
  }));
  const name = route === "/" ? "home" : route.replace(/^\//, "").replace(/\//g, "_");
  const file = path.join(OUT, `full-${name}.png`);
  try { await p.screenshot({ path: file, fullPage: true }); } catch (e) { errs.push("SHOT " + String(e).slice(0, 120)); }
  report.fullshots.push({ route, ...info, file: file.replace(/\\/g, "/"), errs });
  if (errs.length) report.console.push({ route, errs });
  console.log("FULL", route, "url=", info.url, "text=", info.textLen, "h=", info.scrollH, "errs=", errs.length);
  await p.close();
}

// Mobile: check horizontal overflow of children subnav and screenshots
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ar-EG", serviceWorkers: "block" });
await mctx.addInitScript(() => {
  try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {}
});
for (const route of ["/", "/mihrab", "/mihrab/hifz", "/mihrab/fortress", "/daily", "/kids", "/games-kids", "/seerah-kids"]) {
  const p = await mctx.newPage();
  await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  const info = await p.evaluate(() => {
    const clipped = [...document.querySelectorAll("*")].filter((el) => {
      const cs = getComputedStyle(el);
      return cs.overflowX === "hidden" || cs.overflowX === "clip";
    }).length;
    const smallTaps = [...document.querySelectorAll("button,a")].filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") return false;
      return r.width < 44 || r.height < 44;
    }).length;
    return {
      url: location.pathname + location.search,
      textLen: (document.querySelector("main")?.innerText || "").length,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      smallTapTargets: smallTaps,
    };
  });
  const name = route === "/" ? "home" : route.replace(/^\//, "").replace(/\//g, "_");
  await p.screenshot({ path: path.join(OUT, `m-${name}.png`), fullPage: true });
  report.probes.push({ test: "mobile", route, ...info });
  console.log("MOBILE", route, info);
  await p.close();
}

// Seerah default URL check
{
  const p = await ctx.newPage();
  await p.goto(BASE + "/seerah", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  const url = p.url();
  const h = await p.evaluate(() => [...document.querySelectorAll("h1,h2")].map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 70)).slice(0, 8));
  report.probes.push({ test: "seerah-default-url", url, headings: h });
  console.log("SEERAH-DEFAULT", url, h);
  await p.close();
}

fs.writeFileSync(path.join(OUT, "evidence2.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE");
