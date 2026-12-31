import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/evidence3";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { at: new Date().toISOString(), routes: [], kids: [], console: [] };

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-EG", serviceWorkers: "block" });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("yra-portal-seen-v1", "1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.setItem("yra-splash", "1");
  } catch {}
});

const ROUTES = ["/quran", "/sunnah", "/library", "/atlas", "/values-kids", "/sounds-kids", "/quran-kids", "/prophets-kids", "/seerah-kids", "/games-kids", "/creative-kids", "/rewards-kids", "/kids", "/seerah/world", "/seerah/universe"];
for (const route of ROUTES) {
  const p = await ctx.newPage();
  const errs = [];
  const reqfail = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 220)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 220)));
  p.on("requestfailed", (r) => reqfail.push(r.url().slice(0, 140) + " :: " + (r.failure()?.errorText || "")));
  await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  // wait until main text stabilises or 10s
  let prev = -1;
  for (let i = 0; i < 20; i++) {
    await p.waitForTimeout(500);
    const len = await p.evaluate(() => (document.querySelector("main")?.innerText || "").trim().length);
    if (len > 200 && len === prev) break;
    prev = len;
  }
  const info = await p.evaluate(() => ({
    url: location.pathname + location.search,
    h1: [...document.querySelectorAll("h1")].map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 80)).join(" | "),
    textLen: (document.querySelector("main")?.innerText || "").trim().length,
    textHead: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").slice(0, 220),
    buttons: document.querySelectorAll("main button").length,
    links: document.querySelectorAll("main a").length,
    canvases: document.querySelectorAll("canvas").length,
    tiny: [...document.querySelectorAll("main *")].filter((el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && parseFloat(cs.fontSize) < 12 && (el.textContent || "").trim().length > 0; }).length,
    scrollH: document.documentElement.scrollHeight,
    hasLoaderText: /جارٍ فتح|جارٍ تحميل|جارٍ/.test((document.body.innerText || "").slice(0, 400)),
  }));
  // try fullPage screenshot with short timeout guard
  const name = route.replace(/^\//, "").replace(/\//g, "_");
  try {
    await p.screenshot({ path: path.join(OUT, `warm-${name}.png`), timeout: 12000 });
  } catch (e) { errs.push("SHOT " + String(e).slice(0, 100)); }
  report.routes.push({ route, ...info, errs, reqfail: reqfail.slice(0, 5) });
  if (errs.length || reqfail.length) report.console.push({ route, errs, reqfail: reqfail.slice(0, 5) });
  console.log("WARM", route, "=> url=", info.url, "text=", info.textLen, "h1=", info.h1.slice(0, 40), "btn=", info.buttons, "links=", info.links, "canvas=", info.canvases, "errs=", errs.length, "reqfail=", reqfail.length);
  await p.close();
}

// ---------- Kids: walk the games gate -> stalls -> actual game ----------
{
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 200)));
  await p.goto(BASE + "/games-kids", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  const snap = async (label) => p.evaluate((label) => {
    const main = document.querySelector("main");
    const txt = (document.body.innerText || "").replace(/\s+/g, " ").trim();
    const btns = [...document.querySelectorAll("button,a,[role=button]")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40)).filter(Boolean).slice(0, 40);
    return {
      label,
      textLen: (main?.innerText || "").length,
      textHead: txt.slice(0, 300),
      buttons: btns,
      canvas: document.querySelectorAll("canvas").length,
      svg: document.querySelectorAll("main svg").length,
      adultSidebar: !!document.querySelector("aside"),
      worldHeader: !!document.querySelector("[class*='worldHeader'],[class*='core_header']"),
    };
  }, label);
  const step1 = await snap("gate");
  await p.screenshot({ path: path.join(OUT, "kids-games-1-gate.png") });
  // click enter
  let clicked = "";
  const enter = p.locator("button", { hasText: /ادخل|ابدأ|هيا/ }).first();
  if (await enter.count()) { clicked = (await enter.innerText()).trim(); await enter.click(); await p.waitForTimeout(1800); }
  const step2 = await snap("after-enter");
  await p.screenshot({ path: path.join(OUT, "kids-games-2-after-enter.png") });
  // click first stall/card button inside main
  let clicked2 = "";
  const card = p.locator("main button").filter({ hasNotText: /رجوع|خروج|إعادة|صوت/ }).first();
  if (await card.count()) { clicked2 = (await card.innerText()).replace(/\s+/g, " ").slice(0, 60); await card.click(); await p.waitForTimeout(2000); }
  const step3 = await snap("after-stall");
  await p.screenshot({ path: path.join(OUT, "kids-games-3-stall.png") });
  const step4 = await snap("after-stall-2");
  report.kids.push({ route: "/games-kids", clicked, clicked2, steps: [step1, step2, step3, step4], errs });
  console.log("KIDS-GAMES clicked=", clicked, "| clicked2=", clicked2, "| steps=", [step1, step2, step3, step4].map((s) => `${s.label}:text=${s.textLen},canvas=${s.canvas},btn=${s.buttons.length}`).join(" -> "));
  console.log("KIDS-GAMES step3 head:", step3.textHead.slice(0, 200));
  await p.close();
}

// ---------- Kids: quran-kids gate and seerah-kids gate ----------
for (const route of ["/quran-kids", "/seerah-kids", "/values-kids", "/sounds-kids"]) {
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(4000);
  const before = await p.evaluate(() => ({
    textLen: (document.querySelector("main")?.innerText || "").length,
    text: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").slice(0, 200),
    btns: [...document.querySelectorAll("main button")].map((b) => b.innerText.replace(/\s+/g, " ").slice(0, 30)).filter(Boolean).slice(0, 10),
    canvas: document.querySelectorAll("canvas").length,
  }));
  let clicked = "";
  const enter = p.locator("main button", { hasText: /ادخل|ابدأ|هيا|افتح/ }).first();
  if (await enter.count()) { clicked = (await enter.innerText()).trim(); await enter.click(); await p.waitForTimeout(2500); }
  const after = await p.evaluate(() => ({
    textLen: (document.querySelector("main")?.innerText || "").length,
    text: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").slice(0, 260),
    btns: [...document.querySelectorAll("main button")].map((b) => b.innerText.replace(/\s+/g, " ").slice(0, 30)).filter(Boolean).slice(0, 15),
    canvas: document.querySelectorAll("canvas").length,
    links: [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")).slice(0, 12),
  }));
  const name = route.replace(/^\//, "");
  await p.screenshot({ path: path.join(OUT, `kids-${name}-after.png`) });
  report.kids.push({ route, before, clicked, after, errs });
  console.log("KIDS", route, "beforeText=", before.textLen, "btn=", before.btns.join(","), "| clicked=", clicked, "| afterText=", after.textLen, "canvas=", after.canvas, "afterBtns=", after.btns.slice(0, 6).join(","));
  await p.close();
}

fs.writeFileSync(path.join(OUT, "evidence3.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE3");
