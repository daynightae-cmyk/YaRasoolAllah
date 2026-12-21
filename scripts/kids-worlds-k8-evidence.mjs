/* global document, window, getComputedStyle */
/**
 * Kids Worlds K8 evidence harness - Values («بستان الأخلاق») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k8-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k8-evidence.mjs
 *
 * Splash disabled via pre-seeded session key (D09). Screenshots and
 * `k8-evidence.json` are written under `artifacts/kids/`.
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

async function enterOrchard(page) {
  await waitForEnter(page);
  await page.getByRole("button", { name: /^ادخل$/ }).click();
  await page.waitForSelector('[data-kids-values-orchard="true"]', { timeout: 15000 });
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

/** Solve the ParentGate by reading its a × b prompt and typing the product. */
async function passParentGate(page) {
  const dialog = page.locator('[data-kw-parent-gate="true"]');
  await dialog.waitFor({ state: "visible", timeout: 10000 });
  const prompt = await dialog.locator("p").first().innerText();
  const numbers = (prompt.match(/\d+/g) || []).map(Number);
  if (numbers.length < 2) throw new Error(`cannot read parent question: ${prompt}`);
  const product = numbers[0] * numbers[1];
  await dialog.locator("input").fill(String(product));
  await dialog.locator("button").last().click();
  await dialog.waitFor({ state: "hidden", timeout: 5000 });
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ===== Context A — full orchard interaction ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/values-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k8:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page.locator('[data-kids-values-gate="true"]').innerText().catch(() => "");
      record(
        "k8:gate-shows-verbatim-99-7",
        gatePhrase.includes("فَمَن يَعمَل") && gatePhrase.includes("خَيرًا يَرَهُ"),
        gatePhrase.slice(0, 90),
      );
      await page.screenshot({ path: path.join(OUT, "k8-values-gate-desktop.png") });

      await enterOrchard(page);
      const treeCount = await page.locator("[data-kids-values-tree]").count();
      record("k8:orchard-seven-trees", treeCount === 7, { treeCount });
      const progress0 = await page.locator("[data-kids-values-progress]").innerText();
      record("k8:progress-zero-from-ledger", progress0.includes("٠") && progress0.includes("٧"), progress0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k8:no-horizontal-overflow", overflowX <= 0, { overflowX });
      const birds0 = await page.locator("[data-kw-tree-bird='true']").count();
      record("k8:no-bird-before-deed", birds0 === 0, { birds0 });
      await page.screenshot({ path: path.join(OUT, "k8-values-orchard-desktop.png") });

      /* ---- Tree «الرحمة»: gentle wrong choice, three leaves, parent confirm ---- */
      await page.locator('[data-kids-values-tree="mercy"]').click();
      const card = page.locator('[data-kids-values-card="mercy"]');
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(250);
      const titleColor = await card
        .locator("h2")
        .evaluate((el) => getComputedStyle(el).color);
      record("k8:card-title-visible-color", titleColor !== "rgb(254, 253, 248)", { titleColor });

      for (let round = 0; round < 3; round += 1) {
        // Wrong option first on the first round: gentle, no progress.
        if (round === 0) {
          const options = card.locator("[data-kids-values-option]");
          const wrongIndex = (await options.count()) - 1;
          await options.nth(wrongIndex).click();
          await page.waitForTimeout(160);
          const feedback = await card.locator("p[aria-live]").innerText();
          const stillScenario = await card.locator("[data-kids-values-scenario]").getAttribute("data-kids-values-scenario");
          const advanced = stillScenario !== "mercy-1";
          record(
            "k8:wrong-choice-gentle",
            advanced || feedback.includes("جرّب مرة أخرى"),
            { feedback: feedback.slice(0, 50), stillScenario, advanced },
          );
        }
        // Click each option until the scenario changes or the round is solved.
        const before = await card
          .locator("[data-kids-values-scenario]")
          .getAttribute("data-kids-values-scenario")
          .catch(() => null);
        const optionCount = await card.locator("[data-kids-values-option]").count();
        for (let i = 0; i < optionCount; i += 1) {
          await card.locator("[data-kids-values-option]").nth(i).click();
          await page.waitForTimeout(140);
          const after = await card
            .locator("[data-kids-values-scenario]")
            .getAttribute("data-kids-values-scenario")
            .catch(() => null);
          if (after !== before) break;
        }
      }
      const ready = await card.locator('[data-kids-values-ready="true"]').count();
      const leavesFinal = await card
        .locator("[data-kw-tree-leaves]")
        .getAttribute("data-kw-tree-leaves")
        .catch(() => "?");
      record("k8:three-leaves-and-ready", ready === 1 && leavesFinal === "3", { ready, leavesFinal });
      await page.screenshot({ path: path.join(OUT, "k8-values-tree-ready-desktop.png") });

      await card.locator("[data-kids-values-confirm]").click();
      await passParentGate(page);
      await page.waitForTimeout(300);
      const confirmedNote = await card.locator('[data-kids-values-confirmed="true"]').count();
      record("k8:parent-confirm-sets-fruit", confirmedNote === 1, { confirmedNote });
      await page.screenshot({ path: path.join(OUT, "k8-values-tree-confirmed-desktop.png") });
      await card.locator("[data-kids-values-card-close]").click();
      await page.waitForTimeout(300);

      const mercyDone = await page.locator('[data-kids-values-tree="mercy"]').getAttribute("data-done");
      const progress1 = await page.locator("[data-kids-values-progress]").innerText();
      const bird1 = await page.locator("[data-kw-tree-bird='true']").count();
      record(
        "k8:map-reflects-ledger",
        mercyDone === "true" && progress1.includes("١") && bird1 === 1,
        { mercyDone, progress1, bird1 },
      );

      const { ledger, events } = await readLedger(page);
      const confirmed = events.filter((e) => e.world === "values" && e.kind === "deed.confirmed");
      const scenarios = events.filter((e) => e.world === "values" && e.kind === "scenario.done");
      record(
        "k8:deed-awarded-once-with-dates",
        confirmed.length === 1 && confirmed[0].ref === "tree:mercy" && ledger?.dates === 3,
        { confirmed: confirmed.map((e) => e.ref), dates: ledger?.dates },
      );
      record("k8:three-scenarios-logged", scenarios.length === 3, scenarios.map((e) => e.ref));

      // Reopen: fruit is already confirmed, no second award possible.
      await page.locator('[data-kids-values-tree="mercy"]').click();
      const reopen = page.locator('[data-kids-values-card="mercy"]');
      await reopen.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(250);
      const reopenConfirmed = await reopen.locator('[data-kids-values-confirmed="true"]').count();
      const reopenConfirmBtn = await reopen.locator("[data-kids-values-confirm]").count();
      record(
        "k8:reopen-shows-confirmed-honestly",
        reopenConfirmed === 1 && reopenConfirmBtn === 0,
        { reopenConfirmed, reopenConfirmBtn },
      );
      await reopen.locator("[data-kids-values-card-close]").click();

      record("k8:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context B — perf (no screenshots) ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/values-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterOrchard(page);
      await page.waitForTimeout(600);
      await resetMetrics(page);

      await page.locator('[data-kids-values-tree="thanks"]').click();
      const card = page.locator('[data-kids-values-card="thanks"]');
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(250);
      for (let i = 0; i < 3; i += 1) {
        const before = await card
          .locator("[data-kids-values-scenario]")
          .getAttribute("data-kids-values-scenario")
          .catch(() => null);
        const n = await card.locator("[data-kids-values-option]").count();
        for (let o = 0; o < n; o += 1) {
          await card.locator("[data-kids-values-option]").nth(o).click();
          await page.waitForTimeout(90);
          const after = await card
            .locator("[data-kids-values-scenario]")
            .getAttribute("data-kids-values-scenario")
            .catch(() => null);
          if (after !== before) break;
        }
      }
      await card.locator("[data-kids-values-card-close]").click();
      await page.waitForTimeout(200);

      const worldMetrics = await readMetrics(page);
      record("k8:world-cls-gate", worldMetrics.cls <= 0.02, { cls: worldMetrics.cls });
      record("k8:interaction-no-long-task", worldMetrics.longTasks.length === 0, worldMetrics.longTasks);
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
      await page.goto(`${BASE}/values-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await enterOrchard(page);
      const sunAnimation = await page
        .locator("[data-kids-values-orchard]")
        .locator("..")
        .locator("svg")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName)
        .catch(() => "missing");
      const treeTransition = await page
        .locator("[data-kids-values-tree]")
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration);
      const transitionMs = parseFloat(treeTransition);
      record(
        "k8:reduced-motion-static",
        sunAnimation === "none" && !isNaN(transitionMs) && transitionMs < 0.001,
        { sunAnimation, treeTransition },
      );
      await page.screenshot({ path: path.join(OUT, "k8-values-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ locale: "ar", viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/values-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k8-values-gate-${vp.tag}.png`) });
      await enterOrchard(page);
      await page.screenshot({ path: path.join(OUT, `k8-values-orchard-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k8:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      await page.locator('[data-kids-values-tree="truth"]').click();
      const card = page.locator('[data-kids-values-card="truth"]');
      await card.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, `k8-values-card-${vp.tag}.png`) });
      const cardOverflow = await card.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k8:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k8:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k8-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
