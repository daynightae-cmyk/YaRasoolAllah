/* global document, window, getComputedStyle */
/**
 * Kids Worlds K4 evidence harness - Quran («واحة الحروف») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k4-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k4-evidence.mjs
 *
 * Phase split follows D09: the splash is disabled (pre-seeded session key) so
 * world interaction, perf and screenshots are not masked by the ceremony.
 *
 * Screenshots + `k4-evidence.json` are written under `artifacts/kids/`.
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

const GATES = [112, 1, 103, 108, 113, 114];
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

async function solveCurrentCard(page, surah) {
  const card = page.locator(`[data-kids-quran-card="${surah}"]`);
  await card.waitFor({ state: "visible", timeout: 10000 });
  const ids = await card
    .locator("[data-kids-quran-bank-word]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-kids-quran-bank-word")));
  const maxPos = Math.max(...ids.map((id) => Number(id.split(":")[2])));
  for (let i = 0; i <= maxPos; i += 1) {
    await card.locator(`[data-kids-quran-bank-word="${surah}:1:${i}"]`).click();
    await page.waitForTimeout(120);
  }
  await card.locator('[data-kids-quran-solved="true"]').waitFor({ state: "visible", timeout: 5000 });
  return ids.length;
}

async function openGate(page, surah) {
  await page.locator(`[data-kids-quran-surah="${surah}"]`).click();
  const card = page.locator(`[data-kids-quran-card="${surah}"]`);
  await card.waitFor({ state: "visible", timeout: 10000 });
  return card;
}

async function closeCard(page, card) {
  await card.locator("[data-kids-quran-card-close]").click();
  await card.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(250);
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ===== Context A — full world interaction (splash DISABLED per D09) ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/quran-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k4:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page
        .locator('[data-kids-quran-gate="true"]')
        .innerText()
        .catch(() => "");
      record("k4:gate-shows-ayah", gatePhrase.includes("بِسمِ"), gatePhrase.slice(0, 80));
      await page.screenshot({ path: path.join(OUT, "k4-quran-gate-desktop.png") });

      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-quran-map="true"]', { timeout: 15000 });
      await page.waitForTimeout(500);

      const gateCount = await page.locator("[data-kids-quran-surah]").count();
      record("k4:map-six-gates", gateCount === 6, { gateCount });
      const progress0 = await page.locator("[data-kids-quran-progress]").innerText();
      record("k4:progress-zero-from-ledger", progress0.includes("٠") && progress0.includes("٦"), progress0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k4:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k4-quran-map-desktop.png") });

      /* ---- Gate 112: wrong tap (gentle), then correct order with leaf sprouts ---- */
      const card112 = await openGate(page, 112);
      const verseCount = await card112.locator("[data-kids-quran-verse]").count();
      record("k4:card-verses-match-chapter-count", verseCount === 4, { verseCount });
      const attribution = await card112.locator("[data-kids-quran-attribution]").innerText();
      record("k4:card-attribution-governed", attribution.includes("تنزيل"), attribution.slice(0, 80));
      await page.screenshot({ path: path.join(OUT, "k4-quran-card-112-desktop.png") });

      // Wrong word first (last position while first is expected) -> gentle message, no loss.
      const bankIds = await card112
        .locator("[data-kids-quran-bank-word]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-kids-quran-bank-word")));
      const wrongId = bankIds.find((id) => Number(id.split(":")[2]) === bankIds.length - 1);
      await card112.locator(`[data-kids-quran-bank-word="${wrongId}"]`).click();
      await page.waitForTimeout(250);
      const wrongFeedback = await card112.locator("[data-kids-quran-feedback]").innerText();
      const placedAfterWrong = await card112.locator("[data-kids-quran-placed-word]").count();
      record(
        "k4:wrong-tap-gentle-no-loss",
        wrongFeedback.includes("اقتربنا") && placedAfterWrong === 0,
        { wrongFeedback, placedAfterWrong },
      );
      await page.screenshot({ path: path.join(OUT, "k4-quran-wrong-tap-desktop.png") });

      // Correct order: every tap adds a placed word with a sprouted leaf.
      let sproutChecks = true;
      for (let i = 0; i < bankIds.length; i += 1) {
        await card112.locator(`[data-kids-quran-bank-word="112:1:${i}"]`).click();
        await page.waitForTimeout(160);
        const placed = await card112.locator("[data-kids-quran-placed-word]").count();
        const leaves = await card112.locator("[data-kids-quran-placed-word] svg").count();
        const lastHasLeaf = await card112
          .locator(`[data-kids-quran-placed-word="112:1:${i}"][data-sprouted="true"]`)
          .count();
        if (placed !== i + 1 || leaves !== i + 1 || lastHasLeaf < 1) {
          sproutChecks = false;
          record("k4:sprout-mismatch", false, { i, placed, leaves, lastHasLeaf });
          break;
        }
      }
      record("k4:correct-word-sprouts-leaf", sproutChecks, { words: bankIds.length });
      await card112.locator('[data-kids-quran-solved="true"]').waitFor({ state: "visible", timeout: 5000 });
      await page.waitForTimeout(400);
      const solvedFeedback = await card112.locator("[data-kids-quran-feedback]").innerText();
      const flower = await card112.locator('[data-kids-quran-solved="true"] svg').count();
      record(
        "k4:completion-praised-with-rare-flower",
        solvedFeedback.includes("أحسنت") && flower >= 1,
        { solvedFeedback: solvedFeedback.slice(0, 80), flower },
      );
      await page.screenshot({ path: path.join(OUT, "k4-quran-solved-desktop.png") });
      await closeCard(page, card112);

      /* ---- Ledger honesty after one surah ---- */
      const gate112Done = await page
        .locator('[data-kids-quran-surah="112"]')
        .getAttribute("data-done");
      const gate112Flower = await page.locator('[data-kids-quran-gate-flower="true"]').count();
      const progress1 = await page.locator("[data-kids-quran-progress]").innerText();
      record(
        "k4:map-reflects-ledger-completion",
        gate112Done === "true" && gate112Flower >= 1 && progress1.includes("١"),
        { gate112Done, gate112Flower, progress1 },
      );

      let ledger = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem("yra-kids-worlds-progress-v1") || "null");
        } catch {
          return null;
        }
      });
      let events = Array.isArray(ledger?.events) ? ledger.events : [];
      const opened = events.filter((e) => e.world === "quran" && e.kind === "surah.opened");
      const memorized = events.filter((e) => e.world === "quran" && e.kind === "ayah.memorized");
      record("k4:gate-open-logged", opened.length === 1 && opened[0].ref === "112", opened.map((e) => e.ref));
      record(
        "k4:memorized-awarded-once-with-dates",
        memorized.length === 1 && memorized[0].ref === "surah:112" && ledger?.dates === 3,
        { memorized: memorized.map((e) => e.ref), dates: ledger?.dates },
      );
      const headerDates = await page.locator("[data-kw-dates='true']").textContent().catch(() => "");
      record("k4:header-shows-ledger", (headerDates || "").includes("3"), headerDates);

      // Reopening a completed gate shows it complete and never re-awards.
      const reopen = await openGate(page, 112);
      const reopenSolved = await reopen.locator('[data-kids-quran-solved="true"]').count();
      const reopenFeedback = await reopen.locator("[data-kids-quran-feedback]").innerText();
      const reopenBank = await reopen.locator("[data-kids-quran-bank-word]").count();
      record(
        "k4:reopen-completed-gate-honest",
        reopenSolved === 1 && reopenFeedback.includes("من قبل") && reopenBank === 0,
        { reopenSolved, reopenFeedback: reopenFeedback.slice(0, 60), reopenBank },
      );
      await closeCard(page, reopen);
      ledger = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem("yra-kids-worlds-progress-v1") || "null");
        } catch {
          return null;
        }
      });
      events = Array.isArray(ledger?.events) ? ledger.events : [];
      const memorized2 = events.filter((e) => e.world === "quran" && e.kind === "ayah.memorized");
      record("k4:no-double-award-on-reopen", memorized2.length === 1, memorized2.length);

      /* ---- Complete the remaining five gates → full-garden bloom ---- */
      for (const surah of GATES.filter((s) => s !== 112)) {
        const card = await openGate(page, surah);
        await solveCurrentCard(page, surah);
        await page.waitForTimeout(200);
        await closeCard(page, card);
      }
      const progressAll = await page.locator("[data-kids-quran-progress]").innerText();
      const mapBloom = await page.locator('[data-kids-quran-map-bloom="true"]').count();
      record(
        "k4:full-garden-bloom-from-ledger",
        progressAll.includes("٦") && mapBloom >= 1,
        { progressAll, mapBloom },
      );
      ledger = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem("yra-kids-worlds-progress-v1") || "null");
        } catch {
          return null;
        }
      });
      events = Array.isArray(ledger?.events) ? ledger.events : [];
      const blooms = events.filter((e) => e.world === "quran" && e.kind === "map.completed");
      record(
        "k4:map-completed-logged-once",
        blooms.length === 1 && blooms[0].ref === "garden-bloom",
        blooms.map((e) => e.ref),
      );
      record("k4:dates-all-six-surahs", ledger?.dates === 18, { dates: ledger?.dates });
      await page.screenshot({ path: path.join(OUT, "k4-quran-map-bloomed-desktop.png") });
      record("k4:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context B — perf pass (NO screenshots; clean window) ===== */
    {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/quran-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-quran-map="true"]', { timeout: 15000 });
      // Let boot-phase observer callbacks flush before the clean window starts.
      await page.waitForTimeout(600);
      await resetMetrics(page);

      const card = await openGate(page, 108);
      await solveCurrentCard(page, 108);
      await page.waitForTimeout(300);
      await closeCard(page, card);

      const worldMetrics = await readMetrics(page);
      record(
        "k4:world-cls-gate",
        worldMetrics.cls <= 0.02,
        { cls: worldMetrics.cls, note: "splash disabled (D09), interaction window, no screenshots" },
      );
      record(
        "k4:interaction-no-long-task",
        worldMetrics.longTasks.length === 0,
        worldMetrics.longTasks,
      );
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
      await page.goto(`${BASE}/quran-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-quran-map="true"]', { timeout: 15000 });
      await openGate(page, 103);
      await solveCurrentCard(page, 103);
      await page.waitForTimeout(200);
      const flowerAnim = await page
        .locator('[data-kids-quran-solved="true"] svg')
        .first()
        .evaluate((el) => getComputedStyle(el).animationName)
        .catch(() => "missing");
      record("k4:reduced-motion-flower-static", flowerAnim === "none", { flowerAnim });
      await page.screenshot({ path: path.join(OUT, "k4-quran-solved-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone surfaces ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        locale: "ar",
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/quran-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k4-quran-gate-${vp.tag}.png`) });
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-quran-map="true"]', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `k4-quran-map-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k4:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      const card = await openGate(page, 113);
      await page.screenshot({ path: path.join(OUT, `k4-quran-card-${vp.tag}.png`) });
      const cardOverflow = await card.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k4:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(
        () => getComputedStyle(document.querySelector("h1")).direction === "rtl",
      );
      record(`k4:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k4-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
