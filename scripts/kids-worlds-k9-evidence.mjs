/* global document, window, getComputedStyle */
/**
 * Kids Worlds K9 evidence harness - Sounds («سماء الأذكار») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k9-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k9-evidence.mjs
 *
 * Splash disabled via pre-seeded session key (D09). Screenshots and
 * `k9-evidence.json` are written under `artifacts/kids/`.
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

async function waitForEnter(page, timeout = 30000) {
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

async function enterDome(page) {
  await waitForEnter(page);
  await page.getByRole("button", { name: /^ادخل$/ }).click();
  await page.waitForSelector('[data-kids-sounds-dome="true"]', { timeout: 15000 });
  await page.waitForTimeout(350);
}

async function readLedger(page) {
  const raw = await page.evaluate(() => localStorage.getItem("yra-kids-worlds-progress-v1"));
  let ledger = null;
  try {
    ledger = raw ? JSON.parse(raw) : null;
  } catch {
    ledger = null;
  }
  return { ledger, events: Array.isArray(ledger?.events) ? ledger.events : [] };
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ===== Context A — full dome interaction ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/sounds-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k9:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page.locator('[data-kids-sounds-gate="true"]').innerText().catch(() => "");
      record("k9:gate-shows-verbatim-33-41", gatePhrase.includes("اذكُرُوا اللَّهَ"), gatePhrase.slice(0, 90));
      await page.screenshot({ path: path.join(OUT, "k9-sounds-gate-desktop.png") });

      await enterDome(page);
      const starIds = await page
        .locator("[data-kids-sounds-star]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-kids-sounds-star")));
      record("k9:dome-three-stars", starIds.length === 3, { starIds });
      const lit0 = await page.locator('[data-kids-sounds-star][data-lit="true"]').count();
      record("k9:no-star-lit-before-recite", lit0 === 0, { lit0 });
      const progress0 = await page.locator("[data-kids-sounds-progress]").innerText();
      record("k9:progress-zero-from-ledger", progress0.includes("٠") && progress0.includes("٣"), progress0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k9:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k9-sounds-dome-desktop.png") });

      /* ---- Recite the first star ---- */
      await page.locator(`[data-kids-sounds-star="${starIds[0]}"]`).click();
      const card = page.locator(`[data-kids-sounds-card="${starIds[0]}"]`);
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(250);
      const dhikr = await card.locator(`[data-kids-sounds-dhikr="${starIds[0]}"]`).innerText();
      const reference = await card.locator('[data-kids-sounds-reference="true"]').innerText().catch(() => "");
      record("k9:card-shows-governed-dhikr", dhikr.length > 0 && reference.includes(":"), {
        dhikr: dhikr.slice(0, 40),
        reference: reference.slice(0, 40),
      });
      await page.screenshot({ path: path.join(OUT, "k9-sounds-card-desktop.png") });
      await card.locator("[data-kids-sounds-recite]").click();
      await page.waitForTimeout(300);
      const litNote = await card.locator('[data-kids-sounds-lit-note="true"]').count();
      record("k9:recite-lights-star-in-card", litNote === 1, { litNote });
      await card.locator("[data-kids-sounds-card-close]").click();
      await page.waitForTimeout(250);

      const firstLit = await page
        .locator(`[data-kids-sounds-star="${starIds[0]}"]`)
        .getAttribute("data-lit");
      record("k9:star-lit-on-dome", firstLit === "true", { firstLit });

      let { ledger, events } = await readLedger(page);
      const recited = events.filter((e) => e.world === "sounds" && e.kind === "dua.recited");
      record(
        "k9:recite-awarded-once-with-date",
        recited.length === 1 && recited[0].ref === `azkar:${starIds[0]}` && ledger?.dates === 1,
        { recited: recited.map((e) => e.ref), dates: ledger?.dates },
      );

      // Reopening shows the lit note, never a second recite button.
      await page.locator(`[data-kids-sounds-star="${starIds[0]}"]`).click();
      const reopen = page.locator(`[data-kids-sounds-card="${starIds[0]}"]`);
      await reopen.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(250);
      const reopenNote = await reopen.locator('[data-kids-sounds-lit-note="true"]').count();
      const reopenRecite = await reopen.locator("[data-kids-sounds-recite]").count();
      record("k9:reopen-honest", reopenNote === 1 && reopenRecite === 0, { reopenNote, reopenRecite });
      await reopen.locator("[data-kids-sounds-card-close]").click();
      await page.waitForTimeout(200);

      /* ---- Recite the other two: the shooting star appears once ---- */
      for (const id of starIds.slice(1)) {
        await page.locator(`[data-kids-sounds-star="${id}"]`).click();
        const c = page.locator(`[data-kids-sounds-card="${id}"]`);
        await c.waitFor({ state: "visible", timeout: 10000 });
        await c.locator("[data-kids-sounds-recite]").click();
        await page.waitForTimeout(220);
        await c.locator("[data-kids-sounds-card-close]").click();
        await page.waitForTimeout(200);
      }
      const shooting = await page.locator('[data-kids-sounds-shooting-star="true"]').count();
      const progressAll = await page.locator("[data-kids-sounds-progress]").innerText();
      record(
        "k9:shooting-star-after-all-three",
        shooting === 1 && progressAll.includes("٣"),
        { shooting, progressAll },
      );
      await page.screenshot({ path: path.join(OUT, "k9-sounds-dome-complete-desktop.png") });

      ({ ledger, events } = await readLedger(page));
      const completed = events.filter((e) => e.world === "sounds" && e.kind === "map.completed");
      record(
        "k9:dome-completed-logged-once",
        completed.length === 1 && completed[0].ref === "shooting-star" && ledger?.dates === 3,
        { completed: completed.map((e) => e.ref), dates: ledger?.dates },
      );

      record("k9:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context B — perf (no screenshots) ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/sounds-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterDome(page);
      await page.waitForTimeout(600);
      await resetMetrics(page);
      const first = page.locator("[data-kids-sounds-star]").first();
      await first.click();
      await page.waitForSelector("[data-kids-sounds-card]", { timeout: 10000 });
      await page.locator("[data-kids-sounds-recite]").click();
      await page.waitForTimeout(250);
      await page.locator("[data-kids-sounds-card-close]").click();
      await page.waitForTimeout(200);
      const worldMetrics = await readMetrics(page);
      record("k9:world-cls-gate", worldMetrics.cls <= 0.02, { cls: worldMetrics.cls });
      record("k9:interaction-no-long-task", worldMetrics.longTasks.length === 0, worldMetrics.longTasks);
      await context.close();
    }

    /* ===== Context C — reduced motion (twinkle disabled) ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/sounds-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterDome(page);
      const twinkles = await page.locator('[data-kids-sounds-star][data-twinkle="true"]').count();
      const starAnimation = await page
        .locator("[data-kids-sounds-star] svg")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName)
        .catch(() => "missing");
      record(
        "k9:reduced-motion-no-twinkle",
        twinkles === 0 && starAnimation === "none",
        { twinkles, starAnimation },
      );
      await page.screenshot({ path: path.join(OUT, "k9-sounds-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ locale: "ar", viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/sounds-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k9-sounds-gate-${vp.tag}.png`) });
      await enterDome(page);
      await page.screenshot({ path: path.join(OUT, `k9-sounds-dome-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k9:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      await page.locator("[data-kids-sounds-star]").first().click();
      const card = page.locator("[data-kids-sounds-card]").first();
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, `k9-sounds-card-${vp.tag}.png`) });
      const cardOverflow = await card.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k9:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k9:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k9-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
