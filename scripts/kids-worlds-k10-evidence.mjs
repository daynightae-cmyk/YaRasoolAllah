/* global document, window, getComputedStyle */
/**
 * Kids Worlds K10 evidence harness - Rewards («درب الإنجاز») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k10-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k10-evidence.mjs
 *
 * Proves the trail reads the real ledger: after a real win in the games
 * world, the games station is lit and the camel advanced; a pre-seeded full
 * ledger unlocks the golden station exactly once. Screenshots and
 * `k10-evidence.json` are written under `artifacts/kids/`.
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

/** Win the games letters stall (fast, deterministic from the shown word). */
async function winGamesLetters(page) {
  await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitForEnter(page);
  await page.getByRole("button", { name: /^ادخل$/ }).click();
  await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 });
  await page.locator('[data-kids-games-stall="letters"]').click();
  const card = page.locator('[data-kids-games-card="letters"]');
  await card.waitFor({ state: "visible", timeout: 10000 });
  for (let round = 0; round < 12; round += 1) {
    const status = await card.locator("[data-kids-games-letters] p[aria-live]").innerText();
    if (status.includes("أحسنت")) return true;
    const word = await card.locator("[data-kids-games-word]").getAttribute("data-kids-games-word");
    const first = (word || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "")[0];
    await card.locator(`[data-kids-games-letter="${first}"]`).click();
    await page.waitForTimeout(140);
  }
  const final = await card.locator("[data-kids-games-letters] p[aria-live]").innerText();
  return final.includes("أحسنت");
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ===== Context A — fresh ledger, then a real win in another world ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });

      const stations = await page.locator("[data-kids-rewards-station]:not([data-kids-rewards-station='golden'])").count();
      record("k10:trail-seven-stations", stations === 7, { stations });
      const visited0 = await page.locator('[data-kids-rewards-station][data-visited="true"]').count();
      record("k10:no-station-before-visit", visited0 === 0, { visited0 });
      const golden0 = await page.locator('[data-kids-rewards-station="golden"]').getAttribute("data-unlocked");
      record("k10:golden-locked-initially", golden0 === "false", { golden0 });
      const camel0 = await page.locator("[data-camel-at]").getAttribute("data-camel-at");
      record("k10:camel-at-start", camel0 === "0", { camel0 });
      const dates0 = await page.locator("[data-kids-rewards-dates]").innerText();
      record("k10:stats-zero-from-ledger", dates0.includes("٠"), dates0);
      const badgesEmpty = await page.locator('[data-kids-rewards-badges-empty="true"]').count();
      record("k10:badges-empty-honest", badgesEmpty === 1, { badgesEmpty });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k10:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k10-rewards-fresh-desktop.png"), fullPage: true });

      /* ---- Real win in the games world ---- */
      const won = await winGamesLetters(page);
      record("k10:games-win-for-trail", won, { won });

      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      await page.waitForTimeout(300);
      const gamesStation = await page
        .locator('[data-kids-rewards-station="games"]')
        .getAttribute("data-visited");
      const camel1 = await page.locator("[data-camel-at]").getAttribute("data-camel-at");
      const dates1 = await page.locator("[data-kids-rewards-dates]").innerText();
      record(
        "k10:station-and-camel-follow-real-win",
        gamesStation === "true" && camel1 === "1" && dates1.includes("٣"),
        { gamesStation, camel1, dates1 },
      );
      const camelMark = await page.locator("[data-kw-camel-mark]").count();
      record("k10:camel-marker-on-station", camelMark === 1, { camelMark });
      await page.screenshot({ path: path.join(OUT, "k10-rewards-after-win-desktop.png"), fullPage: true });
      record("k10:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context A2 — pre-seeded full ledger unlocks the golden station once ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.addInitScript(() => {
        const worlds = ["quran", "prophets", "seerah", "games", "creative", "values", "sounds"];
        const events = worlds.map((world, i) => ({
          t: Date.now() - (worlds.length - i) * 86400000,
          world,
          kind: "map.completed",
          ref: `seeded-${world}`,
        }));
        localStorage.setItem(
          "yra-kids-worlds-progress-v1",
          JSON.stringify({
            v: 1,
            dates: 21,
            events,
            counts: { "map.completed": 7 },
            uniq: { "map.completed": worlds.map((w) => `seeded-${w}`) },
            memorized: {},
            badges: [],
            gallery: [],
          }),
        );
      });
      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      await page.waitForTimeout(400);
      const golden1 = await page.locator('[data-kids-rewards-station="golden"]').getAttribute("data-unlocked");
      const camelAll = await page.locator("[data-camel-at]").getAttribute("data-camel-at");
      record("k10:golden-unlocked-from-full-ledger", golden1 === "true" && camelAll === "7", {
        golden1,
        camelAll,
      });
      await page.screenshot({ path: path.join(OUT, "k10-rewards-golden-desktop.png"), fullPage: true });

      const { ledger, events } = await readLedger(page);
      const goldenEvents = events.filter(
        (e) => e.world === "rewards" && e.kind === "map.completed" && e.ref === "golden-station",
      );
      record(
        "k10:golden-logged-once",
        goldenEvents.length === 1 && (ledger?.uniq?.["map.completed"] ?? []).includes("golden-station"),
        { goldenEvents: goldenEvents.length },
      );

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      await page.waitForTimeout(300);
      const { events: events2 } = await readLedger(page);
      const goldenEvents2 = events2.filter(
        (e) => e.world === "rewards" && e.kind === "map.completed" && e.ref === "golden-station",
      );
      const goldenNote = await page.locator('[data-kids-rewards-station="golden"]').innerText();
      record(
        "k10:golden-not-logged-twice",
        goldenEvents2.length === 1 && goldenNote.includes("وجدت"),
        { goldenEvents2: goldenEvents2.length, goldenNote: goldenNote.slice(0, 60) },
      );
      await context.close();
    }

    /* ===== Context B — perf (no screenshots) ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      await page.waitForTimeout(700);
      // Measure only the real interaction window, not the app boot.
      await page.evaluate(() => {
        window.__cls = 0;
        window.__longTasks = [];
      });
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(300);
      await page.mouse.wheel(0, -900);
      await page.waitForTimeout(300);
      const metrics = await page.evaluate(() => ({ cls: window.__cls, longTasks: window.__longTasks }));
      record("k10:world-cls-gate", metrics.cls <= 0.02, { cls: metrics.cls });
      record("k10:no-long-task", metrics.longTasks.length === 0, metrics.longTasks);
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
      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      const camelAnimation = await page
        .locator("[data-kw-camel]")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName)
        .catch(() => "missing");
      record("k10:reduced-motion-camel-static", camelAnimation === "none", { camelAnimation });
      await page.screenshot({ path: path.join(OUT, "k10-rewards-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ locale: "ar", viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/rewards-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `k10-rewards-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k10:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k10:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k10-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
