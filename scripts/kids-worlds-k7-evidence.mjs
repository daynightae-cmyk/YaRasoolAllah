/* global document, window, getComputedStyle */
/**
 * Kids Worlds K7 evidence harness - Creative («ورشة الزخرفة») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k7-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k7-evidence.mjs
 *
 * Splash disabled via pre-seeded session key (D09). Screenshots and
 * `k7-evidence.json` are written under `artifacts/kids/`.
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

async function enterWorkshop(page) {
  await waitForEnter(page);
  await page.getByRole("button", { name: /^ادخل$/ }).click();
  await page.waitForSelector('[data-kids-creative-star-table="true"]', { timeout: 15000 });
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
    /* ===== Context A — full workshop interaction ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/creative-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k7:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page.locator('[data-kids-creative-gate="true"]').innerText().catch(() => "");
      record("k7:gate-shows-basmala", gatePhrase.includes("بِسمِ"), gatePhrase.slice(0, 90));
      await page.screenshot({ path: path.join(OUT, "k7-creative-gate-desktop.png") });

      await enterWorkshop(page);

      const emptyGallery = await page.locator('[data-kids-creative-gallery-empty="true"]').count();
      record("k7:gallery-empty-from-ledger", emptyGallery === 1, { emptyGallery });
      const count0 = await page.locator('[data-kids-creative-gallery-count="true"]').innerText();
      record("k7:gallery-count-zero", count0.includes("٠"), count0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k7:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k7-creative-workshop-desktop.png") });

      /* ---- Signature: one tap mirrors four times ---- */
      await page.locator("[data-kids-creative-cell]").first().click();
      await page.waitForTimeout(200);
      const markedAfterOne = await page.locator('[data-kids-creative-cell][data-marked="true"]').count();
      const previewMarks = await page
        .locator('[data-kids-creative-preview="full"]')
        .getAttribute("data-kids-creative-marks");
      record(
        "k7:signature-tap-mirrors-four",
        markedAfterOne === 4 && previewMarks === "4",
        { markedAfterOne, previewMarks },
      );
      await page.screenshot({ path: path.join(OUT, "k7-creative-star-one-tap-desktop.png") });

      // Toggle off: tapping the same group clears it (honest, reversible).
      await page.locator("[data-kids-creative-cell]").first().click();
      await page.waitForTimeout(150);
      const markedAfterToggle = await page.locator('[data-kids-creative-cell][data-marked="true"]').count();
      record("k7:tap-toggles-group", markedAfterToggle === 0, { markedAfterToggle });

      // Six distributed taps complete the star.
      const taps = [0, 9, 18, 27, 36, 45];
      for (const index of taps) {
        await page.locator(`[data-kids-creative-cell="${index}"]`).click();
        await page.waitForTimeout(90);
      }
      const saveBtn = page.locator("[data-kids-creative-save]");
      const saveEnabled = !(await saveBtn.isDisabled());
      record("k7:star-completes-at-six-taps", saveEnabled, { taps });
      await page.screenshot({ path: path.join(OUT, "k7-creative-star-complete-desktop.png") });

      await saveBtn.click();
      await page.waitForTimeout(350);
      const savedStatus = await page.locator("[data-kids-creative-star-table] p[aria-live]").innerText();
      const frames = await page.locator("[data-kids-creative-frame]").count();
      const count1 = await page.locator('[data-kids-creative-gallery-count="true"]').innerText();
      record(
        "k7:star-saved-to-gallery",
        savedStatus.includes("أحسنت") && frames === 1 && count1.includes("١"),
        { savedStatus: savedStatus.slice(0, 60), frames, count1 },
      );

      const { ledger, events } = await readLedger(page);
      const saved = events.filter((e) => e.world === "creative" && e.kind === "creation.saved");
      const galleryCount = Array.isArray(ledger?.gallery) ? ledger.gallery.length : 0;
      record(
        "k7:reward-once-and-gallery-persisted",
        saved.length === 1 &&
          saved[0].ref === "pattern:star" &&
          ledger?.dates === 2 &&
          galleryCount === 1 &&
          ledger.gallery[0].kind === "pattern",
        { saved: saved.map((e) => e.ref), dates: ledger?.dates, galleryCount },
      );
      record("k7:no-golden-frame-before-third", (await page.locator('[data-kids-creative-frame][data-golden="true"]').count()) === 0, "one work");

      // A second save the same day must not duplicate the reward or the gallery.
      await page.locator("[data-kids-creative-save]").click();
      await page.waitForTimeout(250);
      const savedStatus2 = await page.locator("[data-kids-creative-star-table] p[aria-live]").innerText();
      const { ledger: ledger2 } = await readLedger(page);
      record(
        "k7:daily-award-idempotent",
        savedStatus2.includes("من قبل") &&
          (ledger2?.events ?? []).filter((e) => e.kind === "creation.saved").length === 1 &&
          ledger2?.gallery.length === 1,
        { savedStatus2: savedStatus2.slice(0, 60), gallery: ledger2?.gallery.length },
      );

      /* ---- Coloring table reuses the real studio ---- */
      await page.locator("[data-kids-creative-open-coloring]").click();
      const studioTitle = page.locator("#coloring-studio-title");
      await studioTitle.waitFor({ state: "visible", timeout: 10000 });
      const studioCanvas = await page.locator('[role="dialog"] svg').count();
      record("k7:coloring-studio-opens", studioCanvas >= 1, { studioCanvas });
      await page.screenshot({ path: path.join(OUT, "k7-creative-coloring-desktop.png") });

      record("k7:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context A2 — pre-seeded gallery of three works: golden frame on the third ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.addInitScript(() => {
        const pattern = JSON.stringify({ v: 1, taps: [0, 9, 18] });
        const now = Date.now();
        localStorage.setItem(
          "yra-kids-worlds-progress-v1",
          JSON.stringify({
            v: 1,
            dates: 6,
            events: [],
            counts: {},
            uniq: {},
            memorized: {},
            badges: [],
            gallery: [
              { id: "pattern:1", kind: "pattern", data: pattern, t: now - 3000 },
              { id: "pattern:2", kind: "pattern", data: pattern, t: now - 2000 },
              { id: "pattern:3", kind: "pattern", data: pattern, t: now - 1000 },
            ],
          }),
        );
      });
      await page.goto(`${BASE}/creative-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterWorkshop(page);
      const frames3 = await page.locator("[data-kids-creative-frame]").count();
      const golden = await page.locator('[data-kids-creative-frame][data-golden="true"]').count();
      const goldenId = await page
        .locator('[data-kids-creative-frame][data-golden="true"]')
        .getAttribute("data-kids-creative-frame");
      record(
        "k7:golden-frame-on-third-work",
        frames3 === 3 && golden === 1 && goldenId === "pattern:3",
        { frames3, golden, goldenId },
      );
      const miniRendered = await page
        .locator('[data-kids-creative-frame="pattern:3"] [data-kids-creative-preview="mini"]')
        .count();
      record("k7:gallery-renders-geometry", miniRendered === 1, { miniRendered });
      await page.screenshot({ path: path.join(OUT, "k7-creative-gallery-golden-desktop.png") });
      await context.close();
    }

    /* ===== Context B — perf (no screenshots) ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/creative-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterWorkshop(page);
      await page.waitForTimeout(600);
      await resetMetrics(page);

      for (const index of [0, 9, 18, 27, 36, 45]) {
        await page.locator(`[data-kids-creative-cell="${index}"]`).click();
        await page.waitForTimeout(70);
      }
      await page.locator("[data-kids-creative-save]").click();
      await page.waitForTimeout(300);

      const worldMetrics = await readMetrics(page);
      record("k7:world-cls-gate", worldMetrics.cls <= 0.02, { cls: worldMetrics.cls });
      record("k7:interaction-no-long-task", worldMetrics.longTasks.length === 0, worldMetrics.longTasks);
      await context.close();
    }

    /* ===== Context C — reduced motion ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/creative-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterWorkshop(page);
      const cellTransition = await page
        .locator("[data-kids-creative-cell]")
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration);
      const transitionMs = parseFloat(cellTransition);
      record("k7:reduced-motion-cell-static", !isNaN(transitionMs) && transitionMs < 0.001, { cellTransition });
      await page.locator("[data-kids-creative-cell]").first().click();
      await page.waitForTimeout(120);
      const marked = await page.locator('[data-kids-creative-cell][data-marked="true"]').count();
      record("k7:reduced-motion-table-works", marked === 4, { marked });
      await page.screenshot({ path: path.join(OUT, "k7-creative-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ locale: "ar", viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/creative-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k7-creative-gate-${vp.tag}.png`) });
      await enterWorkshop(page);
      await page.screenshot({ path: path.join(OUT, `k7-creative-workshop-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k7:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      const boardFits = await page
        .locator("[data-kids-creative-star-table]")
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k7:table-fits-${vp.tag}`, boardFits <= 1, { boardFits });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k7:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k7-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
