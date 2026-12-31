import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/evidence5";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-EG", serviceWorkers: "block" });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("yra-portal-seen-v1", "1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.setItem("yra-splash", "1");
  } catch {}
});
const report = [];
for (const route of ["/noor", "/media-review", "/seerah/world"]) {
  for (let pass = 1; pass <= 2; pass++) {
    const p = await ctx.newPage();
    const errs = [];
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 240)); });
    p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 240)));
    const t0 = Date.now();
    await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 }).catch((e) => errs.push("NAV " + String(e).slice(0, 120)));
    let resolvedMs = null;
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(500);
      const len = await p.evaluate(() => {
        const main = document.querySelector("main");
        return main ? (main.innerText || "").trim().length : -1;
      });
      if (len > 20) { resolvedMs = Date.now() - t0; break; }
    }
    const info = await p.evaluate(() => {
      const main = document.querySelector("main");
      return {
        url: location.pathname + location.search,
        mainTextLen: main ? (main.innerText || "").replace(/\s+/g, " ").trim().length : -1,
        mainHead: main ? (main.innerText || "").replace(/\s+/g, " ").trim().slice(0, 220) : "",
        h1: [...document.querySelectorAll("h1")].map((h) => (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80)),
        buttons: [...document.querySelectorAll("main button")].filter((b) => b.getBoundingClientRect().width > 0).length,
        canvases: [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height}`),
        loadingFallback: !!document.querySelector(".vg-page-loading"),
      };
    });
    const name = route.replace(/^\//, "").replace(/\//g, "-");
    await p.screenshot({ path: path.join(OUT, `${name}-pass${pass}.png`), timeout: 12000 }).catch(() => {});
    report.push({ route, pass, elapsedMs: Date.now() - t0, resolvedMs, errs, ...info });
    console.log("CHECK", route, "pass", pass, "resolvedMs=", resolvedMs, "main=", info.mainTextLen, "canvas=", info.canvases.join("+"), "errs=", errs.length, "fallback=", info.loadingFallback);
    await p.close();
  }
}
fs.writeFileSync(path.join(OUT, "noorcheck.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE-NOORCHECK");
