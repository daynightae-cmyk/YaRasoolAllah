import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/evidence5";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { at: new Date().toISOString(), routes: [], sidebar: {}, splashReplay: null };
const skipInit = () => {
  try {
    localStorage.setItem("yra-portal-seen-v1", "1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.setItem("yra-splash", "1");
  } catch {}
};
async function ctxFor(viewport, skip = true) {
  const ctx = await browser.newContext({ viewport, locale: "ar-EG", serviceWorkers: "block" });
  if (skip) await ctx.addInitScript(skipInit);
  return ctx;
}
// 1) Routes that looked empty/suspect in crawl-full, warm retry with longer wait
{
  const ctx = await ctxFor({ width: 1440, height: 900 });
  const routes = ["/noor", "/media-review", "/mihrab/fortress", "/seerah/world", "/seerah/universe", "/seerah/aws", "/seerah/database", "/calendar", "/digital-tasbih", "/qibla-compass", "/library", "/sunnah", "/atlas", "/kids/seerah-kids", "/seerah-kids", "/prophets-kids", "/creative-kids", "/rewards-kids"];
  for (const route of routes) {
    const p = await ctx.newPage();
    const errs = [];
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
    p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 200)));
    const t0 = Date.now();
    await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(4500);
    const info = await p.evaluate(() => {
      const main = document.querySelector("main");
      return {
        url: location.pathname + location.search,
        title: document.title,
        mainTextLen: main ? (main.innerText || "").replace(/\s+/g, " ").trim().length : -1,
        mainHead: main ? (main.innerText || "").replace(/\s+/g, " ").trim().slice(0, 140) : "",
        bodyTextLen: (document.body.innerText || "").replace(/\s+/g, " ").trim().length,
        h1: [...document.querySelectorAll("h1")].map((h) => (h.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70)),
        buttons: document.querySelectorAll("button").length,
        canvases: document.querySelectorAll("canvas").length,
        imgs: document.querySelectorAll("img").length,
        loading: !!document.querySelector("[data-visual$='loading'], [data-loading='true']"),
      };
    });
    report.routes.push({ route, elapsed: Date.now() - t0, errs, ...info });
    console.log("ROUTE", route, "->", info.url, "main=", info.mainTextLen, "body=", info.bodyTextLen, "canvas=", info.canvases, "imgs=", info.imgs, "errs=", errs.length, "|", info.mainHead.slice(0, 90));
    await p.close();
  }
  await ctx.close();
}
// 2) Sidebar clipping at 1366x768 and 1280x720
for (const vp of [{ width: 1366, height: 768 }, { width: 1280, height: 720 }]) {
  const ctx = await ctxFor(vp);
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(4000);
  const info = await p.evaluate(() => {
    const aside = document.querySelector("aside");
    if (!aside) return null;
    const ar = aside.getBoundingClientRect();
    const links = [...aside.querySelectorAll("a")].filter((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const last = links[links.length - 1];
    const lr = last?.getBoundingClientRect();
    const clipped = links.filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > window.innerHeight + 1; }).map((a) => ({ t: (a.innerText || "").replace(/\s+/g, " ").trim().slice(0, 36), bottom: Math.round(a.getBoundingClientRect().bottom) }));
    return {
      vp: [window.innerWidth, window.innerHeight],
      aside: { top: Math.round(ar.top), bottom: Math.round(ar.bottom), h: Math.round(ar.height), scrollH: aside.scrollHeight, clientH: aside.clientHeight, overflowY: getComputedStyle(aside).overflowY },
      linkCount: links.length,
      lastLink: last ? { text: (last.innerText || "").replace(/\s+/g, " ").trim().slice(0, 44), bottom: Math.round(lr.bottom), visible: lr.bottom <= ar.bottom } : null,
      clippedLinks: clipped,
    };
  });
  report.sidebar[`${vp.width}x${vp.height}`] = info;
  await p.screenshot({ path: path.join(OUT, `sidebar-${vp.width}x${vp.height}.png`) });
  console.log("SIDEBAR", vp.width + "x" + vp.height, JSON.stringify(info));
  await ctx.close();
}
// 3) Confirm adult->kids splash replay with storage values
{
  const ctx = await ctxFor({ width: 1440, height: 900 }, false);
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  // wait for portal seen key to be set (after splash ends) or 22s
  for (let i = 0; i < 44; i++) {
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => ({ portal: localStorage.getItem("yra-portal-seen-v1"), session: sessionStorage.getItem("yra-splash"), splash: !!document.querySelector('[data-ceremony="splash"]') }));
    if (st.portal === "1" && !st.splash) break;
  }
  const afterAdult = await p.evaluate(() => ({ portal: localStorage.getItem("yra-portal-seen-v1"), session: sessionStorage.getItem("yra-splash"), splash: !!document.querySelector('[data-ceremony="splash"]'), path: location.pathname }));
  // SPA navigate to kids
  const kidLink = await p.locator('aside a[href="/kids"]').first();
  await kidLink.click({ timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const afterKidsNav = await p.evaluate(() => ({
    path: location.pathname,
    kidsSplash: !!document.querySelector('[data-kids-splash="true"]'),
    kidsText: (document.querySelector('[data-kids-splash="true"]')?.innerText || "").replace(/\s+/g, " ").slice(0, 90),
    session: sessionStorage.getItem("yra-splash"),
    portal: localStorage.getItem("yra-portal-seen-v1"),
  }));
  await p.screenshot({ path: path.join(OUT, "spa-adult-to-kids.png") });
  // now kids splash skip, then SPA to home
  const kskip = p.locator(".kw-splash-skip");
  if (await kskip.count()) { await kskip.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(1200); }
  const skipBtn = p.locator('[data-testid="mihrab-splash-skip"]');
  // go to adult via sidebar
  await p.locator('aside a[href="/"]').first().click({ timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(1600);
  const backHome = await p.evaluate(() => ({ path: location.pathname, adultSplash: !!document.querySelector('[data-ceremony="splash"]'), kidsSplash: !!document.querySelector('[data-kids-splash="true"]'), session: sessionStorage.getItem("yra-splash"), portal: localStorage.getItem("yra-portal-seen-v1") }));
  report.splashReplay = { afterAdult, afterKidsNav, backHome };
  console.log("SPLASH-REPLAY", JSON.stringify(report.splashReplay));
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, "evidence5.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE5");
