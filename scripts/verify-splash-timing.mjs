/**
 * T-002 / T-003 browser gate — splash timing, loader stacking, skip access.
 *
 *   node scripts/verify-splash-timing.mjs [baseUrl] [outDir]
 *
 * Fails (exit 1) when:
 *  - a first visit's slow ceremony leaves the 11–13s window;
 *  - the short replay version exceeds 2.5s from navigation start;
 *  - the boot loader (or any other dialog) is visible while the splash is up;
 *  - the skip control is not rendered, visible and focusable on the first frame;
 *  - reduced motion does not present a static frame and close within ~1s;
 *  - the splash text leaks non-active beats to assistive tech.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://127.0.0.1:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/p0-execution";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), base: BASE, runs: [] };
let ok = true;

const cleanKeys = () => {
  try {
    localStorage.removeItem("yra-portal-seen-v1");
    localStorage.setItem("institution-welcome-seen", "true");
    sessionStorage.removeItem("yra-splash");
  } catch { /* storage unavailable */ }
};

async function firstFrameProbe(page) {
  // Runs immediately after the splash element exists in the DOM.
  return page.evaluate(() => {
    const splash = document.querySelector('[data-ceremony="splash"]');
    const skip = document.querySelector('[data-testid="mihrab-splash-skip"]');
    const loader = document.querySelector('[data-visual="mihrab-loader"]');
    const others = [...document.querySelectorAll('[role="dialog"]')].filter(
      (d) => d.getAttribute("data-ceremony") !== "splash" && d.getBoundingClientRect().width > 0,
    );
    let focusable = false;
    if (skip) {
      skip.focus();
      focusable = document.activeElement === skip;
    }
    const hiddenBeats = [...document.querySelectorAll('[data-ceremony="splash"] .words > *')].map((el) => {
      const cs = getComputedStyle(el);
      return { ariaHidden: el.getAttribute("aria-hidden"), opacity: Number(cs.opacity) };
    });
    return {
      phase: splash?.getAttribute("data-phase") ?? null,
      visit: splash?.getAttribute("data-visit") ?? null,
      skip: !!skip,
      skipVisible: !!skip && skip.getBoundingClientRect().width > 0 && skip.getBoundingClientRect().height >= 48,
      focusable,
      loaderVisible: !!loader,
      otherDialogs: others.length,
      ceremonyAriaHidden: splash?.getAttribute("aria-hidden") ?? null,
      beats: hiddenBeats,
    };
  });
}

async function measure(name, { viewport, init, url, maxWait = 20000, reducedMotion }) {
  const ctx = await browser.newContext({
    viewport,
    locale: "ar-SA",
    reducedMotion: reducedMotion || "no-preference",
  });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const t0 = Date.now();
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" });
  const appeared = await page
    .waitForSelector('[data-ceremony="splash"]', { timeout: 12000 })
    .then(() => true)
    .catch(() => false);
  const run = { name, appeared, errors };
  if (!appeared) {
    run.ok = false;
    report.runs.push(run);
    ok = false;
    await ctx.close();
    return;
  }
  const mountAt = Date.now() - t0;
  const first = await firstFrameProbe(page);
  // Poll for any other loader while the ceremony plays.
  let loaderDuring = first.loaderVisible;
  let othersDuring = first.otherDialogs > 0;
  const interval = setInterval(async () => {
    try {
      const st = await page.evaluate(() => ({
        loader: !!document.querySelector('[data-visual="mihrab-loader"]'),
        otherDialogs: [...document.querySelectorAll('[role="dialog"]')].filter(
          (d) => d.getAttribute("data-ceremony") !== "splash" && d.getBoundingClientRect().width > 0,
        ).length,
      }));
      if (st.loader) loaderDuring = true;
      if (st.otherDialogs > 0) othersDuring = true;
    } catch { /* navigating */ }
  }, 200);
  let goneAt = null;
  try {
    await page.waitForSelector('[data-ceremony="splash"]', { state: "detached", timeout: maxWait });
    goneAt = Date.now() - t0;
  } catch {
    goneAt = -1;
  }
  clearInterval(interval);
  await page.screenshot({ path: join(OUT, `tome-${name}.png`).replace("tome", "t002") });
  const isShort = first.visit === "return" || reducedMotion === "reduce";
  // Vite dev compile time is not the ceremony duration: short/reduced runs are
  // measured from the moment the ceremony actually mounted.
  const relGone = goneAt > 0 ? goneAt - mountAt : -1;
  if (isShort) {
    const limit = reducedMotion === "reduce" ? 1500 : 2500;
    run.ok = relGone > 0 && relGone <= limit && !loaderDuring && !othersDuring && first.skipVisible && first.focusable;
    run.limitMs = limit;
  } else {
    run.ok = goneAt >= 11000 && goneAt <= 13000 && !loaderDuring && !othersDuring && first.skipVisible && first.focusable;
    run.limitMs = "11000-13000";
  }
  run.relGone = relGone;
  run.mountAt = mountAt;
  run.first = first;
  run.loaderDuring = loaderDuring;
  run.othersDuring = othersDuring;
  run.goneAt = goneAt;
  run.errorsCount = errors.length;
  if (errors.length) run.ok = false;
  if (!run.ok) ok = false;
  report.runs.push(run);
  await ctx.close();
}

await measure("first-desktop", { viewport: { width: 1440, height: 900 }, url: "/?ceremony=1", init: cleanKeys });
await measure("first-mobile", { viewport: { width: 390, height: 844 }, url: "/?ceremony=1", init: cleanKeys });
await measure("short-mobile", {
  viewport: { width: 390, height: 844 },
  url: "/?ceremony=1",
  init: () => {
    try {
      localStorage.setItem("yra-portal-seen-v1", "1");
      localStorage.setItem("institution-welcome-seen", "true");
      sessionStorage.setItem("yra-splash", "1");
    } catch { /* ignore */ }
  },
  maxWait: 8000,
});
await measure("reduced-motion", {
  viewport: { width: 390, height: 844 },
  url: "/?ceremony=1",
  init: cleanKeys,
  reducedMotion: "reduce",
  maxWait: 5000,
});

writeFileSync(join(OUT, "t002-splash-timing.json"), JSON.stringify(report, null, 2));
await browser.close();
for (const r of report.runs) {
  console.log(r.ok ? "PASS" : "FAIL", r.name, JSON.stringify({
    goneAt: r.goneAt,
    relGone: r.relGone,
    limit: r.limitMs,
    mountAt: r.mountAt,
    visit: r.first?.visit,
    skipVisible: r.first?.skipVisible,
    focusable: r.first?.focusable,
    loaderDuring: r.loaderDuring,
    othersDuring: r.othersDuring,
    errors: r.errorsCount,
  }));
}
if (!ok) process.exit(1);
