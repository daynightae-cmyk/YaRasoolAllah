import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3039";
const OUT = "D:/Temp/opencode/yra-audit/evidence4";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { at: new Date().toISOString(), home: null, a11y: [], sidebar: null, mobileNav: null, splash: [], kids: [], world: null };
const skipInit = () => {
  try {
    localStorage.setItem("yra-portal-seen-v1", "1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.setItem("yra-splash", "1");
  } catch {}
};

async function newCtx(viewport, skip = true) {
  const ctx = await browser.newContext({ viewport, locale: "ar-EG", serviceWorkers: "block" });
  if (skip) await ctx.addInitScript(skipInit);
  return ctx;
}

// 1) Home daily verse after warm load
{
  const ctx = await newCtx({ width: 1440, height: 900 });
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 200)));
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(7000);
  report.home = await p.evaluate(() => {
    const el = document.querySelector('[data-visual="home-daily-verse"]');
    return { exists: !!el, text: (el?.innerText || "").replace(/\s+/g, " ").slice(0, 300) };
  });
  report.home.errs = errs;
  await p.screenshot({ path: path.join(OUT, "home-daily-verse.png"), fullPage: false });
  console.log("HOME-DAILY:", report.home.text.slice(0, 200));
  await ctx.close();
}

// 2) A11y / density snapshot on key routes
{
  const ctx = await newCtx({ width: 1440, height: 900 });
  const routes = ["/", "/mihrab", "/mihrab/hifz", "/mihrab/hifz/river", "/daily", "/daily-verse", "/seerah", "/seerah/database", "/seerah/world", "/kids", "/kids/library", "/games-kids", "/quran"];
  for (const route of routes) {
    const p = await ctx.newPage();
    await p.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await p.waitForTimeout(route === "/quran" ? 8000 : 5000);
    const info = await p.evaluate(() => {
      const main = document.querySelector("main");
      const inMain = (el) => !!main && main.contains(el);
      const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
      const accName = (el) => (el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || el.textContent || "").trim();
      const imgs = [...document.querySelectorAll("img")];
      const buttons = [...document.querySelectorAll("button")];
      const links = [...document.querySelectorAll("a")];
      const selects = [...document.querySelectorAll("select")];
      const inputs = [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]), textarea")];
      const labelled = (el) => !!(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || el.closest("label") || (el.id && document.querySelector(`label[for="${el.id}"]`)));
      const texts = main ? [...main.querySelectorAll("*")].filter((el) => visible(el) && el.children.length === 0 && (el.textContent || "").trim().length > 0) : [];
      const sizes = texts.map((el) => parseFloat(getComputedStyle(el).fontSize));
      const tiny = sizes.filter((s) => s < 12).length;
      const ultra = sizes.filter((s) => s < 10).length;
      const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(visible).map((h) => h.tagName);
      return {
        url: location.pathname + location.search,
        mainTextLen: (main?.innerText || "").trim().length,
        h1: [...document.querySelectorAll("h1")].filter(visible).map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 70)),
        headingCounts: hs.reduce((a, t) => { a[t] = (a[t] || 0) + 1; return a; }, {}),
        imgs: imgs.length,
        imgsInMain: imgs.filter(inMain).length,
        imgsNoAltAttr: imgs.filter((i) => !i.hasAttribute("alt")).length,
        imgsEmptyAlt: imgs.filter((i) => i.getAttribute("alt") === "").length,
        imgsBroken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
        buttons: buttons.length,
        buttonsNoName: buttons.filter((b) => visible(b) && !accName(b)).length,
        linksNoName: links.filter((a) => visible(a) && !accName(a)).length,
        selects: selects.length,
        selectsUnlabelled: selects.filter((s) => visible(s) && !labelled(s)).length,
        inputs: inputs.length,
        inputsUnlabelled: inputs.filter((i) => visible(i) && !labelled(i)).length,
        leafTexts: texts.length,
        tiny,
        ultra,
        smallest: sizes.length ? Math.min(...sizes) : null,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      };
    });
    report.a11y.push({ route, ...info });
    console.log("A11Y", route, "main=", info.mainTextLen, "tiny=", info.tiny, "ultra=", info.ultra, "smallest=", info.smallest, "btns=", info.buttons, "noName=", info.buttonsNoName, "imgsNoAlt=", info.imgsNoAltAttr, "selUnlab=", info.selectsUnlabelled, "inputsUnlab=", info.inputsUnlabelled);
    await p.close();
  }
  await ctx.close();
}

// 3) Sidebar overlap desktop
{
  const ctx = await newCtx({ width: 1440, height: 900 });
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(4000);
  report.sidebar = await p.evaluate(() => {
    const aside = document.querySelector("aside");
    if (!aside) return null;
    const links = [...aside.querySelectorAll("a")].filter((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const all = [...aside.querySelectorAll("*")];
    const journey = all.find((el) => (el.textContent || "").includes("رحلتك إلى النور") && el.children.length < 4 && el.getBoundingClientRect().height < 260);
    const jr = journey?.getBoundingClientRect();
    const overlap = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const clipped = links.filter((a) => { const r = a.getBoundingClientRect(); return jr && overlap(r, jr); }).map((a) => (a.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40));
    const ar = aside.getBoundingClientRect();
    const tiny = all.filter((el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.children.length === 0 && (el.textContent || "").trim() && parseFloat(cs.fontSize) < 10; });
    return {
      aside: { w: ar.width, h: ar.height, scrollH: aside.scrollHeight, clientH: aside.clientHeight },
      linkCount: links.length,
      linkLabels: links.map((a) => (a.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30)),
      lastLink: links.length ? { text: (links[links.length - 1].innerText || "").replace(/\s+/g, " ").slice(0, 40), bottom: Math.round(links[links.length - 1].getBoundingClientRect().bottom) } : null,
      journey: jr ? { top: Math.round(jr.top), bottom: Math.round(jr.bottom), h: Math.round(jr.height) } : null,
      linksOverlappingJourney: clipped,
      tinyUnder10: tiny.length,
      tinySamples: tiny.slice(0, 8).map((el) => `${getComputedStyle(el).fontSize}:${(el.textContent || "").trim().slice(0, 34)}`),
    };
  });
  await p.screenshot({ path: path.join(OUT, "sidebar-desktop.png"), fullPage: false });
  console.log("SIDEBAR", JSON.stringify(report.sidebar).slice(0, 600));
  await ctx.close();
}

// 4) Mobile nav layers + overlap with assistant
{
  const ctx = await newCtx({ width: 390, height: 844 });
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(4000);
  report.mobileNav = await p.evaluate(() => {
    const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const fixed = [...document.querySelectorAll("body *")].filter((el) => { const cs = getComputedStyle(el); return (cs.position === "fixed" || cs.position === "sticky") && visible(el); }).map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName, cls: String(el.className).slice(0, 50), text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 46), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], z: getComputedStyle(el).zIndex }; });
    const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const bottomNav = [...document.querySelectorAll("nav")].filter(visible).map((n) => ({ text: (n.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80), rect: n.getBoundingClientRect() }));
    const launcher = [...document.querySelectorAll("button")].filter((b) => visible(b) && (b.getAttribute("aria-label") || b.innerText || "").match(/أنيس|اسأل/)).map((b) => ({ label: (b.getAttribute("aria-label") || b.innerText || "").trim().slice(0, 30), rect: b.getBoundingClientRect() }))[0];
    return {
      fixed,
      visibleNavs: bottomNav.map((n) => n.text),
      launcher,
      launcherOverlapsNav: launcher ? bottomNav.filter((n) => overlap(launcher.rect, n.rect)).map((n) => n.text) : [],
    };
  });
  await p.screenshot({ path: path.join(OUT, "mobile-nav.png"), fullPage: false });
  console.log("MOBILE-NAV fixedCount=", report.mobileNav.fixed.length, "launcher=", JSON.stringify(report.mobileNav.launcher), "overlaps=", report.mobileNav.launcherOverlapsNav);
  await ctx.close();
}

// 5) Splash replay tests
{
  // Adult -> Kids in same SPA session
  const ctx = await newCtx({ width: 1440, height: 900 }, false);
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 160)); });
  const t0 = Date.now();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  let sawAdult = false;
  try { await p.waitForSelector('[data-ceremony="splash"]', { timeout: 8000 }); sawAdult = true; } catch {}
  await p.waitForTimeout(1500);
  let skipClicked = false;
  const skip = p.locator('[data-testid="mihrab-splash-skip"]');
  if (await skip.count()) { try { await skip.click({ timeout: 3000 }); skipClicked = true; } catch {} }
  let gone = false;
  try { await p.waitForSelector('[data-ceremony="splash"]', { state: "detached", timeout: 18000 }); gone = true; } catch {}
  const adultElapsed = Date.now() - t0;
  const storageAfterAdult = await p.evaluate(() => ({ session: sessionStorage.getItem("yra-splash"), portal: localStorage.getItem("yra-portal-seen-v1") }));
  await p.screenshot({ path: path.join(OUT, "splash-after-adult.png") });
  // SPA navigate to /kids
  const clickedKids = await p.evaluate(() => {
    const a = document.querySelector('aside a[href="/kids"]');
    if (a) { a.click(); return "aside-link"; }
    history.pushState({}, "", "/kids"); window.dispatchEvent(new PopStateEvent("popstate"));
    return "pushState";
  });
  await p.waitForTimeout(1400);
  const kidsSplashAfter = await p.evaluate(() => ({ hasKidsSplash: !!document.querySelector('[data-kids-splash="true"]'), path: location.pathname, text: (document.querySelector('[data-kids-splash="true"]')?.innerText || "").replace(/\s+/g, " ").slice(0, 80) }));
  if (kidsSplashAfter.hasKidsSplash) await p.screenshot({ path: path.join(OUT, "splash-replay-kids-after-adult.png") });
  report.splash.push({ test: "adult-then-kids", sawAdult, skipClicked, gone, adultElapsed, storageAfterAdult, clickedKids, kidsSplashAfter, errs });
  console.log("SPLASH adult-then-kids", JSON.stringify({ sawAdult, skipClicked, gone, adultElapsed, storageAfterAdult, clickedKids, kidsSplashAfter }));
  await ctx.close();
}
{
  // Kids -> Adult in same SPA session
  const ctx = await newCtx({ width: 390, height: 844 }, false);
  const p = await ctx.newPage();
  await p.goto(BASE + "/kids", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(900);
  const kidsSplashFirst = await p.evaluate(() => ({ hasKidsSplash: !!document.querySelector('[data-kids-splash="true"]'), session: sessionStorage.getItem("yra-splash") }));
  const kskip = p.locator(".kw-splash-skip");
  if (await kskip.count()) { try { await kskip.click({ timeout: 2000 }); } catch {} }
  await p.waitForTimeout(1300);
  const kidsSplashGone = await p.evaluate(() => !document.querySelector('[data-kids-splash="true"]'));
  const clickedHome = await p.evaluate(() => {
    const a = document.querySelector('aside a[href="/"]');
    if (a) { a.click(); return "aside-link"; }
    history.pushState({}, "", "/"); window.dispatchEvent(new PopStateEvent("popstate"));
    return "pushState";
  });
  await p.waitForTimeout(1800);
  const adultAfter = await p.evaluate(() => ({ hasAdultSplash: !!document.querySelector('[data-ceremony="splash"]'), path: location.pathname, session: sessionStorage.getItem("yra-splash") }));
  if (adultAfter.hasAdultSplash) await p.screenshot({ path: path.join(OUT, "splash-replay-adult-after-kids.png") });
  report.splash.push({ test: "kids-then-adult", kidsSplashFirst, kidsSplashGone, clickedHome, adultAfter });
  console.log("SPLASH kids-then-adult", JSON.stringify({ kidsSplashFirst, kidsSplashGone, clickedHome, adultAfter }));
  await ctx.close();
}

// 6) Kids real games walkthrough
{
  const ctx = await newCtx({ width: 1440, height: 900 });
  const p = await ctx.newPage();
  await p.goto(BASE + "/games-kids", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(4500);
  const snap = async (label) => p.evaluate((label) => ({
    label,
    textLen: (document.querySelector("main")?.innerText || "").trim().length,
    head: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 180),
    buttons: [...document.querySelectorAll("main button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((b) => (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30)).filter(Boolean).slice(0, 24),
    gameCards: [...document.querySelectorAll("[data-kids-games-card]")].map((c) => ({ id: c.getAttribute("data-kids-games-card"), text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 160), buttons: c.querySelectorAll("button").length })),
  }), label);
  const gate = await snap("gate");
  await p.screenshot({ path: path.join(OUT, "kids-games-gate.png") });
  const enter = p.locator("main button", { hasText: "ادخل" }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1800); }
  const market = await snap("market");
  await p.screenshot({ path: path.join(OUT, "kids-games-market.png") });
  // click a stall
  let stallClicked = "";
  for (const name of ["ذاكرة السوق", "ألغاز القافلة", "حروف السوق", "سلة التمر", "ذاكرة"]) {
    const b = p.locator("main button", { hasText: name }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); stallClicked = name; break; } catch {} }
  }
  await p.waitForTimeout(1000);
  const game = await snap("game-open");
  await p.screenshot({ path: path.join(OUT, "kids-games-game-open.png") });
  if (game.gameCards.length) {
    // try one interaction inside the game: click first enabled button inside card
    const inner = p.locator("[data-kids-games-card] button").first();
    if (await inner.count()) { try { await inner.click({ timeout: 2000 }); await p.waitForTimeout(500); } catch {} }
    await p.screenshot({ path: path.join(OUT, "kids-games-game-interact.png") });
  }
  report.kids.push({ route: "/games-kids", gate, market, stallClicked, game });
  console.log("KIDS-GAMES gate=", gate.textLen, "market=", market.textLen, "stallClicked=", stallClicked, "gameCards=", JSON.stringify(game.gameCards), "marketBtns=", market.buttons.slice(0, 10).join(","));
  await p.close();

  // other kids worlds after enter
  for (const route of ["/quran-kids", "/values-kids", "/sounds-kids", "/creative-kids", "/seerah-kids"]) {
    const q = await ctx.newPage();
    await q.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await q.waitForTimeout(4000);
    const b = q.locator("main button", { hasText: "ادخل" }).first();
    let clicked = false;
    if (await b.count()) { try { await b.click({ timeout: 2500 }); clicked = true; } catch {} await q.waitForTimeout(1600); }
    const after = await q.evaluate(() => ({
      textLen: (document.querySelector("main")?.innerText || "").trim().length,
      head: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 160),
      buttons: [...document.querySelectorAll("main button")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((x) => (x.innerText || x.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 26)).filter(Boolean).slice(0, 16),
      canvas: document.querySelectorAll("canvas").length,
    }));
    const name = route.replace(/^\//, "");
    await q.screenshot({ path: path.join(OUT, `kids-${name}-entered.png`) });
    report.kids.push({ route, clicked, after });
    console.log("KIDS-WORLD", route, "clicked=", clicked, "text=", after.textLen, "canvas=", after.canvas, "btns=", after.buttons.slice(0, 8).join(","));
    await q.close();
  }
  await ctx.close();
}

// 7) Seerah world console detail
{
  const ctx = await newCtx({ width: 1440, height: 900 });
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
  p.on("pageerror", (e) => errs.push("PAGEERR " + String(e).slice(0, 300)));
  await p.goto(BASE + "/seerah/world", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(6000);
  report.world = await p.evaluate(() => ({
    mainTextLen: (document.querySelector("main")?.innerText || "").trim().length,
    bodyTextLen: (document.body.innerText || "").trim().length,
    canvases: [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height}`),
    buttons: document.querySelectorAll("main button").length,
    links: [...document.querySelectorAll("main a")].slice(0, 10).map((a) => (a.getAttribute("href") || "") + " :: " + (a.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30)),
    scrollH: document.documentElement.scrollHeight,
  }));
  report.world.errs = errs;
  await p.screenshot({ path: path.join(OUT, "seerah-world.png"), timeout: 10000 }).catch(() => {});
  console.log("WORLD", JSON.stringify(report.world).slice(0, 700));
  await ctx.close();
}

fs.writeFileSync(path.join(OUT, "evidence4.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("DONE4");
