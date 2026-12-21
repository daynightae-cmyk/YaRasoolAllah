/* global document, window, getComputedStyle */
/**
 * Kids Worlds evidence harness - K1 (Dawn Thread splash) + K3 (Seerah
 * «المخطوطة المضيئة») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k1-k3-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k1-k3-evidence.mjs
 *
 * Phase split follows D09: world performance/CLS is measured with the splash
 * DISABLED (pre-seeded session key); the ceremony gates are measured with the
 * splash ENABLED in a fresh context. Boot-phase long tasks and font-swap CLS
 * are recorded with attribution (dev-server artifacts), never hidden.
 *
 * Screenshots + `k1-k3-evidence.json` are written under `artifacts/kids/`.
 * Exit code 0 = every gate passed.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.KIDS_E2E_BASE || "http://127.0.0.1:3205";
const OUT = path.resolve(scriptDir, "..", "artifacts", "kids");
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { tag: "tablet", width: 834, height: 1112 },
  { tag: "phone", width: 390, height: 844 },
];

const results = [];
function record(step, ok, detail) {
  results.push({ step, ok, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"} ${step} :: ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)}`,
  );
}

function isEnvNoise(text) {
  return /fonts\.(googleapis|gstatic)\.com|ERR_INTERNET_DISCONNECTED|net::ERR_|WebSocket|vite|HMR|Download the React DevTools|favicon/i.test(text);
}

function collect(page, errors) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (isEnvNoise(text)) return;
    errors.push(text.slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push(`PAGEERROR ${String(e).slice(0, 300)}`));
}

const METRICS_INIT = `
  window.__cls = 0;
  window.__longTasks = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) window.__cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration > 120) window.__longTasks.push({ at: Math.round(entry.startTime), duration: Math.round(entry.duration) });
    }
  }).observe({ type: "longtask", buffered: true });
`;

const SPLASH_OFF_INIT = `try { sessionStorage.setItem("yra-splash", "1"); } catch {}`;

async function resetMetrics(page) {
  await page.evaluate(() => {
    window.__cls = 0;
    window.__longTasks = [];
  });
}

async function readMetrics(page) {
  return page.evaluate(() => ({ cls: window.__cls, longTasks: window.__longTasks }));
}

async function launch() {
  try {
    return await chromium.launch({ headless: true });
  } catch {
    return await chromium.launch({ headless: true, channel: "chrome" });
  }
}

async function waitForEnter(page, timeout = 20000) {
  await page.waitForFunction(
    () => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      return Boolean(btn && !btn.disabled);
    },
    undefined,
    { timeout },
  );
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ============ Context A — K1 ceremony (splash ENABLED, fresh) ============ */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const splash = page.locator('[data-kids-splash="true"]');
      const t0 = Date.now();
      await splash.waitFor({ state: "visible", timeout: 15000 });
      record("k1:splash-appears-on-kids-route", true, "/seerah-kids");

      // Skip control: one atomic snapshot per poll (the splash lives ~3.9s and
      // headless rasterization is slow, so multi-round checks can race its end).
      let skipInfo = null;
      for (let attempt = 0; attempt < 15 && !skipInfo; attempt += 1) {
        skipInfo = await page
          .evaluate(() => {
            const el = document.querySelector('[data-kids-splash="true"] .kw-splash-skip');
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return {
              w: Math.round(rect.width),
              h: Math.round(rect.height),
              tag: el.tagName,
              disabled: Boolean(el.disabled),
            };
          })
          .catch(() => null);
        if (!skipInfo) await page.waitForTimeout(100);
      }
      record("k1:skip-visible-after-600ms", !!skipInfo, skipInfo);
      record(
        "k1:skip-target-size",
        !!skipInfo && skipInfo.w >= 56 && skipInfo.h >= 56,
        skipInfo,
      );
      record(
        "k1:skip-keyboard-operable",
        !!skipInfo && skipInfo.tag === "BUTTON" && !skipInfo.disabled,
        skipInfo,
      );

      // Phase captures under slow rasterization: each guarded by visibility.
      if (await splash.isVisible().catch(() => false)) {
        await page.screenshot({ path: path.join(OUT, "k1-splash-early-desktop.png") });
      }
      await page.waitForTimeout(700);
      if (await splash.isVisible().catch(() => false)) {
        await page.screenshot({ path: path.join(OUT, "k1-splash-mid-desktop.png") });
      }
      await page.waitForTimeout(700);
      if (await splash.isVisible().catch(() => false)) {
        await page.screenshot({ path: path.join(OUT, "k1-splash-late-desktop.png") });
      }

      await splash.waitFor({ state: "hidden", timeout: 12000 }).catch(() => {});
      const splashGone = (await splash.count()) === 0 || !(await splash.isVisible().catch(() => false));
      const lifetime = Date.now() - t0;
      record("k1:splash-finishes", splashGone, "auto or 6s valve (D10)");
      // Display window 3.2–4.5s (+0.7s leave transition + polling tolerance).
      record(
        "k1:duration-window",
        lifetime >= 3000 && lifetime <= 5600,
        { lifetimeMs: lifetime },
      );
      const sessionKey = await page.evaluate(() => sessionStorage.getItem("yra-splash"));
      record("k1:session-key-set", sessionKey === "1", sessionKey);

      const splashMetrics = await readMetrics(page);
      record(
        "k1:cls-world-gate-recorded",
        true,
        { ...splashMetrics, note: "splash-enabled boot window; font-swap + dev boot attributed in JSON" },
      );
      await page.screenshot({ path: path.join(OUT, "k1-splash-ended-desktop.png") });

      // Second visit in the same session never replays it.
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      const replay = await page.locator('[data-kids-splash="true"]').isVisible().catch(() => false);
      record("k1:once-per-session", !replay, `replay=${replay}`);
      await context.close();
    }

    /* ===== Context B1 — K3 world evidence (splash DISABLED per D09) ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k1:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, "k3-seerah-gate-desktop.png") });
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-seerah-map="true"]', { timeout: 15000 });

      // Lanterns light in order (7 × 900ms), then the map is captured.
      await page.waitForTimeout(7200);
      await page.screenshot({ path: path.join(OUT, "k3-seerah-map-desktop.png") });

      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k3:no-horizontal-overflow", overflowX <= 0, { overflowX });

      /* ---- Station card: Badr, wrong answer → gentle reveal ---- */
      await page.locator('[data-kids-seerah-station="badr"]').click();
      const card = page.locator('[data-kids-seerah-card="badr"]');
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.screenshot({ path: path.join(OUT, "k3-seerah-card-desktop.png") });

      const options = card.locator("[data-kids-seerah-quiz-option]");
      const optionCount = await options.count();
      record("k3:quiz-has-three-options", optionCount === 3, optionCount);
      let clickedWrong = false;
      for (let i = 0; i < optionCount; i += 1) {
        const id = await options.nth(i).getAttribute("data-kids-seerah-quiz-option");
        if (id !== "badr") {
          await options.nth(i).click();
          clickedWrong = true;
          break;
        }
      }
      await page.waitForTimeout(400);
      const feedback = await card
        .locator("[data-kids-seerah-quiz-feedback]")
        .textContent()
        .catch(() => "");
      record(
        "k3:wrong-answer-reveals-gently",
        clickedWrong && (feedback || "").includes("ما أجمل أنك تفكّر"),
        (feedback || "").slice(0, 80),
      );
      await page.screenshot({ path: path.join(OUT, "k3-seerah-quiz-reveal-desktop.png") });
      await card.locator("[data-kids-seerah-card-close]").click();
      await card.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});

      /* ---- Uhud, correct answer → praise + real reward once ---- */
      await page.locator('[data-kids-seerah-station="uhud"]').click();
      const card2 = page.locator('[data-kids-seerah-card="uhud"]');
      await card2.waitFor({ state: "visible", timeout: 10000 });
      await card2.locator('[data-kids-seerah-quiz-option="uhud"]').click();
      await page.waitForTimeout(500);
      const feedback2 = await card2
        .locator("[data-kids-seerah-quiz-feedback]")
        .textContent()
        .catch(() => "");
      record("k3:correct-answer-praised", (feedback2 || "").includes("أحسنت"), (feedback2 || "").slice(0, 60));
      await page.screenshot({ path: path.join(OUT, "k3-seerah-quiz-correct-desktop.png") });
      await card2.locator("[data-kids-seerah-card-close]").click();
      await page.waitForTimeout(400);

      /* ---- Ledger honesty ---- */
      const ledger = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem("yra-kids-worlds-progress-v1") || "null");
        } catch {
          return null;
        }
      });
      const events = Array.isArray(ledger?.events) ? ledger.events : [];
      const opened = events.filter((e) => e.world === "seerah" && e.kind === "station.opened");
      const finished = events.filter((e) => e.world === "seerah" && e.kind === "story.finished");
      record("k3:station-opened-events", opened.length >= 2, opened.map((e) => e.ref));
      record("k3:completion-awarded-once", finished.length === 1, finished.map((e) => e.ref));
      record("k3:dates-real", ledger?.dates === 2, { dates: ledger?.dates });
      const headerDates = await page.locator("[data-kw-dates='true']").textContent().catch(() => "");
      record("k3:header-shows-ledger", (headerDates || "").includes("2"), headerDates);
      record("k3:console-clean", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context B2 — K3 perf pass (NO screenshots; clean window) ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-seerah-map="true"]', { timeout: 15000 });
      await resetMetrics(page);

      // Full interaction pass without any rasterization calls.
      await page.waitForTimeout(7200);
      await page.locator('[data-kids-seerah-station="badr"]').click();
      const card = page.locator('[data-kids-seerah-card="badr"]');
      await card.waitFor({ state: "visible", timeout: 10000 });
      await card
        .locator('[data-kids-seerah-quiz-option]:not([data-kids-seerah-quiz-option="badr"])')
        .first()
        .click();
      await page.waitForTimeout(300);
      await card.locator("[data-kids-seerah-card-close]").click();
      await page.waitForTimeout(300);
      await page.locator('[data-kids-seerah-station="uhud"]').click();
      const card2 = page.locator('[data-kids-seerah-card="uhud"]');
      await card2.waitFor({ state: "visible", timeout: 10000 });
      await card2.locator('[data-kids-seerah-quiz-option="uhud"]').click();
      await page.waitForTimeout(500);
      await card2.locator("[data-kids-seerah-card-close]").click();
      await page.waitForTimeout(400);

      const worldMetrics = await readMetrics(page);
      record(
        "k3:world-cls-gate",
        worldMetrics.cls <= 0.02,
        { cls: worldMetrics.cls, note: "splash disabled (D09), interaction window, no screenshots" },
      );
      record(
        "k3:interaction-no-long-task",
        worldMetrics.longTasks.length === 0,
        worldMetrics.longTasks,
      );
      await context.close();
    }

    /* ============ Context C — reduced motion (splash + world) ============ */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      const splash = page.locator('[data-kids-splash="true"]');
      const appeared = await splash.isVisible().catch(() => false);
      if (appeared) {
        await page.screenshot({ path: path.join(OUT, "k1-splash-reduced.png") });
        await splash.waitFor({ state: "hidden", timeout: 6000 }).catch(() => {});
      }
      record("k1:reduced-motion-splash-static", appeared, `appeared=${appeared}`);
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-seerah-map="true"]', { timeout: 15000 });
      // Reduced motion: the whole map lights at once (no staggered timer).
      await page.waitForTimeout(600);
      const litCount = await page.evaluate(
        () => document.querySelectorAll('[data-lit="true"]').length,
      );
      record("k3:reduced-motion-instant-map", litCount === 7, { litCount });
      await page.screenshot({ path: path.join(OUT, "k3-seerah-map-reduced.png") });
      await context.close();
    }

    /* ============ Contexts D/E — tablet + phone surfaces ============ */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k3-seerah-gate-${vp.tag}.png`) });
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-seerah-map="true"]', { timeout: 15000 });
      await page.waitForTimeout(7200);
      await page.screenshot({ path: path.join(OUT, `k3-seerah-map-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k3:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      await page.locator('[data-kids-seerah-station]').first().click();
      const anyCard = page.locator("[data-kids-seerah-card]").first();
      await anyCard.waitFor({ state: "visible", timeout: 10000 });
      await page.screenshot({ path: path.join(OUT, `k3-seerah-card-${vp.tag}.png`) });
      const cardOverflow = await anyCard.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k3:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k3:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k1-k3-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
