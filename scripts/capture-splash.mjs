import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/splash";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const report = { capturedAt: new Date().toISOString(), runs: [] };

// Times in ms after navigation start (approx; goto waits domcontentloaded)
const frames = [300, 900, 1800, 3000, 4600, 5900, 7700, 9500, 12100, 13000, 14000];

async function run(name, { viewport, init, url, times }) {
  const ctx = await browser.newContext({ viewport, locale: "ar-EG", serviceWorkers: "block" });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const logs = [];
  page.on("console", (m) => { if (m.type() === "error") logs.push("CONSOLE_ERR: " + m.text().slice(0, 300)); });
  page.on("pageerror", (e) => logs.push("PAGEERR: " + String(e).slice(0, 300)));
  const t0 = Date.now();
  await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
  const navAt = Date.now() - t0;
  const shots = [];
  const states = [];
  for (const at of times) {
    const wait = at - (Date.now() - t0);
    if (wait > 0) await page.waitForTimeout(wait);
    const elapsed = Date.now() - t0;
    const state = await page.evaluate(() => {
      const splash = document.querySelector('[data-ceremony="splash"]');
      const loader = document.querySelector('[data-migration-loader], [class*="loader"]');
      const dialogs = [...document.querySelectorAll('[role="dialog"]')].map((d) => ({
        label: d.getAttribute("aria-label"),
        cls: String(d.className).slice(0, 80),
        visible: d.getBoundingClientRect().width > 0,
      }));
      const s = splash;
      const cs = s ? getComputedStyle(s) : null;
      return {
        url: location.pathname + location.search,
        splash: s ? {
          phase: s.getAttribute("data-phase"),
          visit: s.getAttribute("data-visit"),
          ready: s.getAttribute("data-ready"),
          rect: (() => { const r = s.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
          zIndex: cs.zIndex,
          display: cs.display,
          opacity: cs.opacity,
          clipPath: cs.clipPath.slice(0, 80),
          bodyText: (s.innerText || "").replace(/\s+/g, " ").slice(0, 180),
        } : null,
        dialogs,
        loaderLike: loader ? { cls: String(loader.className).slice(0, 80), text: (loader.innerText || "").replace(/\s+/g, " ").slice(0, 80) } : null,
        htmlOverflow: getComputedStyle(document.documentElement).overflow,
        bodyOverflow: getComputedStyle(document.body).overflow,
        activeEl: document.activeElement ? document.activeElement.tagName + ":" + (document.activeElement.textContent || "").trim().slice(0, 30) : null,
      };
    });
    const file = path.join(OUT, `${name}-${String(at).padStart(5, "0")}ms.png`);
    await page.screenshot({ path: file });
    shots.push({ at, elapsed, file: file.replace(/\\/g, "/") });
    states.push({ at, elapsed, ...state });
  }
  // measure how long splash stays visible max 18s
  let goneAt = null;
  try {
    await page.waitForFunction(() => !document.querySelector('[data-ceremony="splash"]'), { timeout: 18000 });
    goneAt = Date.now() - t0;
  } catch { goneAt = -1; }
  await page.screenshot({ path: path.join(OUT, `${name}-after.png`) });
  const finalState = await page.evaluate(() => ({
    url: location.pathname + location.search,
    bodyText: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 200),
    splash: !!document.querySelector('[data-ceremony="splash"]'),
    theme: document.documentElement.dataset.theme,
    dir: document.documentElement.dir,
    loaderVisible: !!document.querySelector('[data-migration-loader]'),
  }));
  report.runs.push({ name, navAt, shots, states, goneAt, logs, finalState });
  await ctx.close();
}

const timesDesktop = frames;
await run("desktop-first", { viewport: { width: 1440, height: 900 }, url: "/?ceremony=1", times: timesDesktop });
await run("mobile-first", { viewport: { width: 390, height: 844 }, url: "/?ceremony=1", times: timesDesktop });
// returning visitor within the same session: sessionStorage seen = 1, no local portal-seen
await run("desktop-returning", {
  viewport: { width: 1440, height: 900 },
  init: () => { try { sessionStorage.setItem("yra-splash", "1"); } catch {} },
  url: "/?ceremony=1",
  times: [300, 800, 1600, 2100, 2600, 3400, 4200],
});
// plain first visit without ceremony param from clean context, mobile
await run("mobile-clean-first", { viewport: { width: 390, height: 844 }, url: "/", times: [300, 1200, 3000, 6000, 9000, 12500, 14000] });

fs.writeFileSync(path.join(OUT, "splash-report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE", report.runs.map((r) => `${r.name}: navAt=${r.navAt} goneAt=${r.goneAt}`).join(" | "));
