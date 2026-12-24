/**
 * T-001 browser gate — one arrival ceremony per session, no SPA replay.
 *
 *   node scripts/verify-arrival-spa.mjs [baseUrl] [outDir]
 *
 * Runs four transitions in a single SPA session each:
 *   adult -> kids, adult -> adult, kids -> adult, kids -> kids
 * and fails (exit 1) if `[data-ceremony="splash"]` or `[data-kids-splash]`
 * appears a second time inside the same page load, or if a returning visitor
 * sees any ceremony at all.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://127.0.0.1:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/p0-execution";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), base: BASE, cases: [] };

const state = (page) =>
  page.evaluate(() => ({
    path: location.pathname,
    adultSplash: !!document.querySelector('[data-ceremony="splash"]'),
    kidsSplash: !!document.querySelector('[data-kids-splash="true"]'),
    session: sessionStorage.getItem("yra-splash"),
    portal: localStorage.getItem("yra-portal-seen-v1"),
  }));

async function waitSettled(page, timeout = 22000) {
  const start = Date.now();
  try {
    await page.waitForFunction(
      () => !document.querySelector('[data-ceremony="splash"]') && !document.querySelector('[data-kids-splash="true"]'),
      { timeout },
    );
    return { settled: true, ms: Date.now() - start };
  } catch {
    return { settled: false, ms: Date.now() - start };
  }
}

async function spaNavigate(page, target) {
  // Real in-app anchors first (wouter Link); otherwise the same pushState +
  // popstate wouter's history listener uses. Never page.goto (full reload).
  await page.evaluate((href) => {
    const link = document.querySelector(`a[href="${href}"]`);
    if (link) link.click();
    else {
      history.pushState({}, "", href);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  }, target);
  await page.waitForTimeout(1500);
}

async function runTransitionCase(name, { viewport, landing, hops, expectSplash }) {
  const ctx = await browser.newContext({
    viewport,
    locale: "ar-SA",
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await page.addInitScript(() => {
    try {
      localStorage.removeItem("yra-portal-seen-v1");
      localStorage.setItem("institution-welcome-seen", "true");
      sessionStorage.removeItem("yra-splash");
    } catch { /* storage unavailable */ }
  });
  await page.goto(BASE + landing, { waitUntil: "domcontentloaded" });
  const splashSeen = await page
    .waitForSelector(expectSplash === "kids" ? '[data-kids-splash="true"]' : '[data-ceremony="splash"]', { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  const closed = await waitSettled(page, 22000);
  const afterFirst = await state(page);
  const steps = [];
  for (const target of hops) {
    await spaNavigate(page, target);
    const st = await state(page);
    steps.push({ target, ...st, repeated: st.adultSplash || st.kidsSplash });
  }
  const ok = splashSeen && closed.settled && steps.every((s) => !s.repeated) && steps.every((s) => s.path === s.target);
  report.cases.push({ name, ok, splashSeen, closed, afterFirst, steps, errors });
  await page.screenshot({ path: join(OUT, `t001-${name}.png`) });
  await ctx.close();
  return ok;
}

let ok = true;
ok = await runTransitionCase("adult-to-kids", {
  viewport: { width: 1440, height: 900 },
  landing: "/",
  expectSplash: "adult",
  hops: ["/kids", "/quran", "/mihrab", "/", "/kids"],
}) && ok;
ok = await runTransitionCase("kids-to-adult", {
  viewport: { width: 390, height: 844 },
  landing: "/kids",
  expectSplash: "kids",
  hops: ["/", "/quran", "/kids", "/mihrab"],
}) && ok;

// Returning visitor: both keys set -> no ceremony on any route.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem("yra-portal-seen-v1", "1");
      localStorage.setItem("institution-welcome-seen", "true");
      sessionStorage.setItem("yra-splash", "1");
    } catch { /* storage unavailable */ }
  });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const home = await state(page);
  await spaNavigate(page, "/kids");
  const kids = await state(page);
  const returningOk = !home.adultSplash && !home.kidsSplash && !kids.adultSplash && !kids.kidsSplash;
  report.cases.push({ name: "returning", ok: returningOk, home, kids });
  ok = ok && returningOk;
  await ctx.close();
}

writeFileSync(join(OUT, "t001-arrival.json"), JSON.stringify(report, null, 2));
await browser.close();
for (const c of report.cases) {
  console.log(c.ok ? "PASS" : "FAIL", c.name, JSON.stringify({ steps: c.steps?.map((s) => (s.repeated ? `REPLAY@${s.target}` : s.target)), errors: c.errors }));
}
if (!ok) process.exit(1);
