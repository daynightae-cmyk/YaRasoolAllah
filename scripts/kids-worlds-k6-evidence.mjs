/* global document, window, getComputedStyle */
/**
 * Kids Worlds K6 evidence harness - Games («سوق القافلة») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k6-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k6-evidence.mjs
 *
 * Splash disabled via pre-seeded session key (D09). Screenshots and
 * `k6-evidence.json` are written under `artifacts/kids/`.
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

async function readLedger(page) {
  const raw = await page.evaluate(() => localStorage.getItem("yra-kids-worlds-progress-v1"));
  let ledger = null;
  try {
    ledger = raw ? JSON.parse(raw) : null;
  } catch {
    ledger = null;
  }
  const events = Array.isArray(ledger?.events) ? ledger.events : [];
  return { ledger, events };
}

async function openStall(page, id) {
  await page.locator(`[data-kids-games-stall="${id}"]`).click();
  const card = page.locator(`[data-kids-games-card="${id}"]`);
  await card.waitFor({ state: "visible", timeout: 10000 });
  return card;
}

async function closeCard(page, card) {
  await card.locator("[data-kids-games-card-close]").click();
  await card.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(220);
}

/** memory: flip each motif's two cards using the test-hook data attribute. */
async function playMemory(card, page) {
  const indices = await card
    .locator("[data-kids-games-memory-card]")
    .evaluateAll((els) =>
      els.map((el) => ({
        index: Number(el.getAttribute("data-kids-games-memory-card")),
        motif: el.getAttribute("data-motif"),
      })),
    );
  const byMotif = new Map();
  for (const entry of indices) {
    const group = byMotif.get(entry.motif) ?? [];
    group.push(entry.index);
    byMotif.set(entry.motif, group);
  }
  for (const [, pair] of byMotif) {
    if (pair.length < 2) continue;
    await card.locator(`[data-kids-games-memory-card="${pair[0]}"]`).click();
    await card.locator(`[data-kids-games-memory-card="${pair[1]}"]`).click();
    await page.waitForTimeout(280);
  }
  await page.waitForTimeout(500);
}

(async () => {
  const browser = await launch();
  const errors = [];

  try {
    /* ===== Context A — full market interaction ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k6:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page.locator('[data-kids-games-gate="true"]').innerText().catch(() => "");
      record("k6:gate-shows-basmala", gatePhrase.includes("بِسمِ"), gatePhrase.slice(0, 90));
      await page.screenshot({ path: path.join(OUT, "k6-games-gate-desktop.png") });

      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 });
      await page.waitForTimeout(450);

      const stallCount = await page.locator("[data-kids-games-stall]:not([data-kids-games-stall=\"secret\"])").count();
      record("k6:market-four-stalls", stallCount === 4, { stallCount });
      const secret = page.locator('[data-kids-games-stall="secret"]');
      record(
        "k6:secret-stall-locked-initially",
        (await secret.isDisabled()) && (await secret.getAttribute("data-unlocked")) === "false",
        "locked before four wins",
      );
      const progress0 = await page.locator("[data-kids-games-progress]").innerText();
      record("k6:progress-zero-from-ledger", progress0.includes("٠") && progress0.includes("٤"), progress0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k6:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k6-games-market-desktop.png") });

      /* ---- Memory stall ---- */
      const memoryCard = await openStall(page, "memory");
      const memoryCards = await memoryCard.locator("[data-kids-games-memory-card]").count();
      record("k6:memory-twelve-cards", memoryCards === 12, { memoryCards });
      await playMemory(memoryCard, page);
      await page.waitForTimeout(600);
      const memoryStatus = await memoryCard.locator("[data-kids-games-memory] p[aria-live]").innerText();
      record("k6:memory-won", memoryStatus.includes("أحسنت"), memoryStatus.slice(0, 80));
      await page.screenshot({ path: path.join(OUT, "k6-games-memory-won-desktop.png") });
      await closeCard(page, memoryCard);

      let { ledger, events } = await readLedger(page);
      let wins = events.filter((e) => e.world === "games" && e.kind === "game.won");
      record(
        "k6:memory-reward-once",
        wins.length === 1 && wins[0].ref === "stall:memory" && ledger?.dates === 3,
        { wins: wins.map((e) => e.ref), dates: ledger?.dates },
      );
      const memoryDone = await page.locator('[data-kids-games-stall="memory"]').getAttribute("data-done");
      record("k6:stall-reflects-ledger", memoryDone === "true", memoryDone);
      record(
        "k6:secret-needs-four-wins",
        await secret.isDisabled(),
        { afterWins: 1, locked: await secret.isDisabled() },
      );

      /* ---- Letters stall ---- */
      const letterCard = await openStall(page, "letters");
      const word = await letterCard.locator("[data-kids-games-word]").getAttribute("data-kids-games-word");
      record("k6:letter-word-from-corpus", (word || "").length > 0, (word || "").slice(0, 20));
      // Wrong tap first: a letter that is not the first letter of the shown word.
      const options = await letterCard
        .locator("[data-kids-games-letter]")
        .evaluateAll((els) => els.map((el) => el.getAttribute("data-kids-games-letter")));
      const correct = (word || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "")[0];
      const wrongLetter = options.find((o) => o !== correct);
      await letterCard.locator(`[data-kids-games-letter="${wrongLetter}"]`).click();
      await page.waitForTimeout(150);
      const wrongMarked = await letterCard
        .locator(`[data-kids-games-letter="${wrongLetter}"]`)
        .getAttribute("data-wrong");
      record("k6:wrong-letter-gentle", wrongMarked === "true", { wrongLetter, wrongMarked });
      // Solve all rounds by reading each shown word's first letter.
      for (let round = 0; round < 12; round += 1) {
        const solved = await letterCard.locator("[data-kids-games-letters] p[aria-live]").innerText();
        if (solved.includes("أحسنت")) break;
        const currentWord = await letterCard.locator("[data-kids-games-word]").getAttribute("data-kids-games-word");
        const first = (currentWord || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "")[0];
        await letterCard.locator(`[data-kids-games-letter="${first}"]`).click();
        await page.waitForTimeout(120);
      }
      const letterStatus = await letterCard.locator("[data-kids-games-letters] p[aria-live]").innerText();
      record("k6:letters-won", letterStatus.includes("أحسنت"), letterStatus.slice(0, 80));
      await closeCard(page, letterCard);

      /* ---- Riddles stall: solve 3 governed questions by trying options ---- */
      const riddleCard = await openStall(page, "riddles");
      const solveRiddles = async (card) => {
        for (let guard = 0; guard < 40; guard += 1) {
          const status = await card.locator("[data-kids-games-riddles] p[aria-live]").innerText();
          if (status.includes("أحسنت")) return true;
          const question = card.locator("[data-kids-games-question]");
          if ((await question.count()) === 0) return true;
          const qid = await question.getAttribute("data-kids-games-question");
          const optionEls = card.locator("[data-kids-games-option]");
          const optionCount = await optionEls.count();
          let advanced = false;
          for (let opt = 0; opt < optionCount; opt += 1) {
            await optionEls.nth(opt).click();
            await page.waitForTimeout(140);
            const newStatus = await card.locator("[data-kids-games-riddles] p[aria-live]").innerText();
            if (newStatus.includes("أحسنت")) return true;
            const newQid = await question.getAttribute("data-kids-games-question").catch(() => null);
            if (newQid !== qid) {
              advanced = true;
              break;
            }
          }
          if (!advanced) return false;
        }
        return false;
      };
      // First tap on question 0: if it was wrong it must be marked amber and the
      // question must stay (never punished); if it was right the question advances.
      const qidBefore = await riddleCard
        .locator("[data-kids-games-question]")
        .getAttribute("data-kids-games-question");
      const firstOptions = riddleCard.locator("[data-kids-games-option]");
      await firstOptions.nth(0).click();
      await page.waitForTimeout(140);
      const qidAfter = await riddleCard
        .locator("[data-kids-games-question]")
        .getAttribute("data-kids-games-question")
        .catch(() => null);
      const riddleWrongMarked = await firstOptions.nth(0).getAttribute("data-wrong");
      const gentle = qidAfter !== qidBefore || riddleWrongMarked === "true";
      record("k6:wrong-riddle-gentle", gentle, { riddleWrongMarked, advanced: qidAfter !== qidBefore });
      const riddlesWon = await solveRiddles(riddleCard);
      const riddleStatus = await riddleCard.locator("[data-kids-games-riddles] p[aria-live]").innerText();
      record("k6:riddles-won", riddlesWon && riddleStatus.includes("أحسنت"), riddleStatus.slice(0, 60));
      await closeCard(page, riddleCard);

      /* ---- Dates stall ---- */
      const datesCard = await openStall(page, "dates");
      const seeds = await datesCard.locator("[data-kids-games-date]").count();
      for (let i = 0; i < seeds; i += 1) {
        await datesCard.locator(`[data-kids-games-date="${i}"]`).click();
        await page.waitForTimeout(80);
      }
      await datesCard
        .locator("[data-kids-games-dates] p[aria-live]")
        .filter({ hasText: "أحسنت" })
        .waitFor({ timeout: 4000 })
        .catch(() => {});
      const datesStatus = await datesCard.locator("[data-kids-games-dates] p[aria-live]").innerText();
      record(
        "k6:dates-won-with-real-count",
        datesStatus.includes("أحسنت") && datesStatus.includes("آية"),
        { seeds, datesStatus: datesStatus.slice(0, 90) },
      );
      await closeCard(page, datesCard);

      ({ ledger, events } = await readLedger(page));
      wins = events.filter((e) => e.world === "games" && e.kind === "game.won");
      const uniqStalls = [...new Set(wins.map((e) => e.ref))];
      record(
        "k6:three-stalls-won-in-ledger",
        uniqStalls.length >= 3 && ledger?.dates === uniqStalls.length * 3,
        { uniqStalls, dates: ledger?.dates },
      );

      /* ---- Secret stall: unlocked only after four different wins ---- */
      const secretUnlocked = (await secret.getAttribute("data-unlocked")) === "true" && !(await secret.isDisabled());
      record("k6:secret-unlocked-from-ledger", secretUnlocked, { secretUnlocked });
      await page.screenshot({ path: path.join(OUT, "k6-games-market-unlocked-desktop.png") });

      const secretCard = await openStall(page, "secret");
      const secretFound = await secretCard.locator('[data-kids-games-secret-found="true"]').count();
      record("k6:secret-stall-surprise", secretFound === 1, { secretFound });
      await page.screenshot({ path: path.join(OUT, "k6-games-secret-desktop.png") });
      await closeCard(page, secretCard);

      ({ events } = await readLedger(page));
      const secretLogged = events.filter((e) => e.world === "games" && e.kind === "map.completed");
      record(
        "k6:secret-discovery-logged-once",
        secretLogged.length === 1 && secretLogged[0].ref === "secret-stall",
        secretLogged.map((e) => e.ref),
      );

      record("k6:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
      await context.close();
    }

    /* ===== Context B — perf (no screenshots) ===== */
    {
      const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(METRICS_INIT);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 });
      await page.waitForTimeout(600);
      await resetMetrics(page);

      const c = await openStall(page, "letters");
      await page.waitForTimeout(300);
      const currentWord = await c.locator("[data-kids-games-word]").getAttribute("data-kids-games-word");
      const first = (currentWord || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "")[0];
      await c.locator(`[data-kids-games-letter="${first}"]`).click();
      await page.waitForTimeout(300);
      await closeCard(page, c);

      const worldMetrics = await readMetrics(page);
      record("k6:world-cls-gate", worldMetrics.cls <= 0.02, { cls: worldMetrics.cls });
      record("k6:interaction-no-long-task", worldMetrics.longTasks.length === 0, worldMetrics.longTasks);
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
      await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 });
      const caravanTransition = await page
        .locator("[data-caravan='true']")
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration);
      const transitionMs = parseFloat(caravanTransition);
      record(
        "k6:reduced-motion-caravan-static",
        !isNaN(transitionMs) && transitionMs < 0.001,
        { caravanTransition },
      );
      const c = await openStall(page, "memory");
      await c.locator("[data-kids-games-memory-card]").first().click();
      await page.waitForTimeout(150);
      const shown = await c.locator("[data-kids-games-memory-card]").first().getAttribute("data-shown");
      record("k6:reduced-motion-memory-works", shown === "true", { shown });
      await page.screenshot({ path: path.join(OUT, "k6-games-memory-reduced.png") });
      await context.close();
    }

    /* ===== Contexts D/E — tablet + phone ===== */
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ locale: "ar", viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      collect(page, errors);
      await page.addInitScript(SPLASH_OFF_INIT);
      await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k6-games-gate-${vp.tag}.png`) });
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `k6-games-market-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k6:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      const c = await openStall(page, "dates");
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `k6-games-card-${vp.tag}.png`) });
      const cardOverflow = await c.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k6:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(() => getComputedStyle(document.querySelector("h1")).direction === "rtl");
      record(`k6:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k6-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
