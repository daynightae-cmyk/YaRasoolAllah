/* global document, window, getComputedStyle */
/**
 * Kids Worlds K5 evidence harness - Prophets («خزانة الحكايات») against the live preview.
 *
 * Usage (dev server already running):
 *   node scripts/kids-worlds-k5-evidence.mjs
 *   KIDS_E2E_BASE=http://127.0.0.1:3205 node scripts/kids-worlds-k5-evidence.mjs
 *
 * Phase split follows D09: splash disabled via pre-seeded session key so the
 * world interaction, perf and screenshots are not masked by the ceremony.
 * Screenshots + `k5-evidence.json` are written under `artifacts/kids/`.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.KIDS_E2E_BASE || "http://127.0.0.1:3205";
const OUT = path.resolve(scriptDir, "..", "artifacts", "kids");
fs.mkdirSync(OUT, { recursive: true });

const WEEK_DRAWERS = ["adam", "nuh", "ibrahim", "musa", "isa", "yunus", "yusuf"];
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

function parseLedgerOf(raw) {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function readLedger(page) {
  const raw = await page.evaluate(() => localStorage.getItem("yra-kids-worlds-progress-v1"));
  const ledger = parseLedgerOf(raw);
  const events = Array.isArray(ledger?.events) ? ledger.events : [];
  return { ledger, events };
}

async function openDrawer(page, id) {
  await page.locator(`[data-kids-prophets-drawer="${id}"]`).click();
  const card = page.locator(`[data-kids-prophets-card="${id}"]`);
  await card.waitFor({ state: "visible", timeout: 10000 });
  return card;
}

async function closeCard(page, card) {
  await card.locator("[data-kids-prophets-card-close]").click();
  await card.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(220);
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
      await page.goto(`${BASE}/prophets-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });

      const noSplash = (await page.locator('[data-kids-splash="true"]').count()) === 0;
      record("k5:splash-disabled-skip", noSplash, "session key pre-seeded (D09)");

      await waitForEnter(page);
      const gatePhrase = await page
        .locator('[data-kids-prophets-gate="true"]')
        .innerText()
        .catch(() => "");
      record("k5:gate-shows-verse", gatePhrase.includes("لَقَد كانَ"), gatePhrase.slice(0, 90));
      await page.screenshot({ path: path.join(OUT, "k5-prophets-gate-desktop.png") });

      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-prophets-cabinet="true"]', { timeout: 15000 });
      await page.waitForTimeout(450);

      const weekCount = await page
        .locator('[data-kids-prophets-drawer]:not([data-kids-prophets-drawer="hidden"])')
        .count();
      record("k5:cabinet-seven-drawers", weekCount === 7, { weekCount });
      const hiddenBtn = page.locator('[data-kids-prophets-drawer="hidden"]');
      const hiddenLocked = await hiddenBtn.isDisabled();
      const hiddenUnlockedAttr = await hiddenBtn.getAttribute("data-unlocked");
      record(
        "k5:hidden-drawer-locked-initially",
        hiddenLocked && hiddenUnlockedAttr === "false",
        { hiddenLocked, hiddenUnlockedAttr },
      );
      const progress0 = await page.locator('[data-kids-prophets-progress="true"]').innerText();
      record("k5:progress-zero-from-ledger", progress0.includes("٠") && progress0.includes("٧"), progress0);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record("k5:no-horizontal-overflow", overflowX <= 0, { overflowX });
      await page.screenshot({ path: path.join(OUT, "k5-prophets-cabinet-desktop.png") });

      /* ---- Drawer Nuh: three-layer pull, verbatim verses, gentle quiz ---- */
      const card = await openDrawer(page, "nuh");
      await page.waitForFunction(
        () => document.querySelector('[data-kids-prophets-scene="true"]')?.getAttribute("data-pulled") === "true",
        undefined,
        { timeout: 5000 },
      );
      const pulled = await card.locator('[data-kids-prophets-scene="true"]').getAttribute("data-pulled");
      const layerFar = await card.locator('[data-kids-prophets-scene="true"] svg').count();
      record("k5:signature-drawer-pull-layers", pulled === "true" && layerFar >= 2, { pulled, layerFar });

      const verseNodes = card.locator("[data-kids-prophets-verse]");
      const verseCount = await verseNodes.count();
      const verseTexts = await verseNodes.allInnerTexts();
      const verbatimOk =
        verseCount === 3 &&
        verseTexts.join(" ").includes("إِنّا أَرسَلنا نوحًا") &&
        verseTexts.join(" ").includes("وَاصنَعِ الفُلكَ");
      record("k5:drawer-verses-verbatim-nuh", verbatimOk, { verseCount });
      const attribution = await card.locator('[data-kids-prophets-attribution="true"]').innerText();
      record("k5:attribution-governed", attribution.includes("تنزيل"), attribution.slice(0, 90));
      await page.screenshot({ path: path.join(OUT, "k5-prophets-card-nuh-desktop.png") });

      // Wrong tap: gentle reveal of the right name, options stay open, nothing awarded.
      const wrongId = (await card.locator("[data-kids-prophets-quiz-option]").evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-kids-prophets-quiz-option")),
      )).find((id) => id !== "nuh");
      await card.locator(`[data-kids-prophets-quiz-option="${wrongId}"]`).click();
      await page.waitForTimeout(220);
      const wrongFeedback = await card.locator('[data-kids-prophets-quiz-feedback="true"]').innerText();
      const wrongDisabled = await card.locator(`[data-kids-prophets-quiz-option="nuh"]`).isDisabled();
      const ledgerAfterWrong = await readLedger(page);
      const finishedAfterWrong = ledgerAfterWrong.events.filter(
        (e) => e.world === "prophets" && e.kind === "story.finished",
      );
      record(
        "k5:wrong-answer-gentle-and-retryable",
        wrongFeedback.includes("نوح") && !wrongDisabled && finishedAfterWrong.length === 0,
        { wrongFeedback: wrongFeedback.slice(0, 70), wrongDisabled, finishedAfterWrong: finishedAfterWrong.length },
      );
      await page.screenshot({ path: path.join(OUT, "k5-prophets-wrong-answer-desktop.png") });

      // Correct tap completes the drawer once with the published story.finished reward.
      // Clicking correct triggers the award; the page then replaces the quiz with a
      // calm done-note (done flips true). Wait for that replacement to confirm.
      await card.locator('[data-kids-prophets-quiz-option="nuh"]').click();
      await card.locator('[data-kids-prophets-done-note="true"]').waitFor({ state: "visible", timeout: 5000 });
      await page.waitForTimeout(300);
      const doneNote = await card.locator('[data-kids-prophets-done-note="true"]').count();
      const doneText = await card.locator('[data-kids-prophets-done-note="true"]').innerText();
      const optionsGone = (await card.locator("[data-kids-prophets-quiz-option]").count()) === 0;
      record(
        "k5:correct-answer-completes-drawer",
        doneNote === 1 && doneText.includes("هذا الدرج") && optionsGone,
        { doneText: doneText.slice(0, 80), optionsGone },
      );
      await page.screenshot({ path: path.join(OUT, "k5-prophets-solved-nuh-desktop.png") });
      await closeCard(page, card);

      const nuhDone = await page.locator('[data-kids-prophets-drawer="nuh"]').getAttribute("data-done");
      const progress1 = await page.locator('[data-kids-prophets-progress="true"]').innerText();
      record(
        "k5:cabinet-reflects-ledger-completion",
        nuhDone === "true" && progress1.includes("١"),
        { nuhDone, progress1 },
      );

      let { ledger, events } = await readLedger(page);
      const opened = events.filter((e) => e.world === "prophets" && e.kind === "drawer.opened");
      const finished = events.filter((e) => e.world === "prophets" && e.kind === "story.finished");
      record("k5:drawer-open-logged", opened.length === 1 && opened[0].ref === "nuh", opened.map((e) => e.ref));
      record(
        "k5:story-finished-awarded-once-with-dates",
        finished.length === 1 && finished[0].ref === "drawer:nuh" && ledger?.dates === 2,
        { finished: finished.map((e) => e.ref), dates: ledger?.dates },
      );
      const headerDates = await page.locator("[data-kw-dates='true']").textContent().catch(() => "");
      record("k5:header-shows-ledger", (headerDates || "").includes("2"), headerDates);

      // Reopening a completed drawer shows the calm note and never re-awards.
      const reopen = await openDrawer(page, "nuh");
      const reopenDone = await reopen.locator('[data-kids-prophets-done-note="true"]').count();
      const reopenOptions = await reopen.locator("[data-kids-prophets-quiz-option]").count();
      record("k5:reopen-completed-drawer-honest", reopenDone === 1 && reopenOptions === 0, {
        reopenDone,
        reopenOptions,
      });
      await closeCard(page, reopen);
      ({ ledger, events } = await readLedger(page));
      const finished2 = events.filter((e) => e.world === "prophets" && e.kind === "story.finished");
      record("k5:no-double-award-on-reopen", finished2.length === 1, finished2.length);

      /* ---- Complete the other six week drawers → hidden drawer unlocks ---- */
      for (const id of WEEK_DRAWERS.filter((d) => d !== "nuh")) {
        const c = await openDrawer(page, id);
        await c.locator(`[data-kids-prophets-quiz-option="${id}"]`).click();
        await c.locator('[data-kids-prophets-done-note="true"]').waitFor({ state: "visible", timeout: 5000 });
        await page.waitForTimeout(140);
        await closeCard(page, c);
      }
      const progressAll = await page.locator('[data-kids-prophets-progress="true"]').innerText();
      const hiddenNow = page.locator('[data-kids-prophets-drawer="hidden"]');
      const hiddenReady =
        (await hiddenNow.getAttribute("data-unlocked")) === "true" && !(await hiddenNow.isDisabled());
      record(
        "k5:hidden-drawer-unlocks-from-ledger",
        progressAll.includes("٧") && hiddenReady,
        { progressAll, hiddenReady },
      );
      await page.screenshot({ path: path.join(OUT, "k5-prophets-cabinet-full-desktop.png") });

      ({ ledger, events } = await readLedger(page));
      const mapDone = events.filter((e) => e.world === "prophets" && e.kind === "map.completed");
      const finishedAll = events.filter((e) => e.world === "prophets" && e.kind === "story.finished");
      record(
        "k5:map-completed-logged-once-hidden-drawer",
        mapDone.length === 1 && mapDone[0].ref === "hidden-drawer",
        mapDone.map((e) => e.ref),
      );
      record(
        "k5:dates-all-seven-drawers",
        finishedAll.length === 7 && ledger?.dates === 14,
        { finished: finishedAll.length, dates: ledger?.dates },
      );

      // The hidden drawer: real governed verse, no quiz, logs hidden.opened.
      const hiddenCard = await openDrawer(page, "hidden");
      const hiddenVerse = await hiddenCard.locator('[data-kids-prophets-verse="2:136"]').innerText();
      const hiddenFound = await hiddenCard.locator('[data-kids-prophets-hidden-found="true"]').count();
      const hiddenQuiz = await hiddenCard.locator("[data-kids-prophets-quiz-option]").count();
      record(
        "k5:hidden-drawer-verse-and-surprise",
        hiddenFound === 1 && hiddenQuiz === 0 && hiddenVerse.includes("قولوا ءامَنّا"),
        { hiddenFound, hiddenQuiz, sample: hiddenVerse.slice(0, 60) },
      );
      await page.screenshot({ path: path.join(OUT, "k5-prophets-hidden-card-desktop.png") });
      await closeCard(page, hiddenCard);
      ({ events } = await readLedger(page));
      const hiddenOpened = events.filter((e) => e.world === "prophets" && e.kind === "hidden.opened");
      record(
        "k5:hidden-opened-logged",
        hiddenOpened.length === 1 && hiddenOpened[0].ref === "hidden",
        hiddenOpened.map((e) => e.ref),
      );

      record("k5:console-clean-context-a", errors.length === 0, errors.slice(0, 6));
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
      await page.goto(`${BASE}/prophets-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-prophets-cabinet="true"]', { timeout: 15000 });
      await page.waitForTimeout(600);

      // Reset right before the measured interaction so only drawer open/answer/close counts.
      await resetMetrics(page);
      const mark = (name) => page.evaluate((n) => performance.mark(n), name);

      await mark("k5:open-start");
      const c = await openDrawer(page, "musa");
      await page.waitForFunction(
        () => document.querySelector('[data-kids-prophets-scene="true"]')?.getAttribute("data-pulled") === "true",
        undefined,
        { timeout: 5000 },
      );
      await mark("k5:pulled");
      await page.waitForTimeout(760); // let the pull transition finish inside the window
      await mark("k5:pull-settled");
      await c.locator('[data-kids-prophets-quiz-option="musa"]').click();
      await c.locator('[data-kids-prophets-done-note="true"]').waitFor({ state: "visible", timeout: 5000 });
      await mark("k5:answered");
      await page.waitForTimeout(300);
      await closeCard(page, c);
      await mark("k5:closed");

      const marks = await page.evaluate(() =>
        performance.getEntriesByType("mark").map((m) => ({ name: m.name, at: Math.round(m.startTime) })),
      );
      const worldMetrics = await readMetrics(page);
      const correlated = worldMetrics.longTasks.map((task) => {
        const before = [...marks].reverse().find((m) => m.at <= task.at);
        return { ...task, afterMark: before?.name ?? "none" };
      });
      record("k5:world-cls-gate", worldMetrics.cls <= 0.02, {
        cls: worldMetrics.cls,
        note: "splash disabled (D09), interaction window, no screenshots",
      });
      record("k5:interaction-no-long-task", worldMetrics.longTasks.length === 0, correlated);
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
      await page.goto(`${BASE}/prophets-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-prophets-cabinet="true"]', { timeout: 15000 });
      const c = await openDrawer(page, "isa");
      const pulledNow = await c.locator('[data-kids-prophets-scene="true"]').getAttribute("data-pulled");
      const farTransition = await c
        .locator('[data-kids-prophets-scene="true"] svg')
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el);
          return { duration: s.transitionDuration, property: s.transitionProperty };
        })
        .catch(() => "missing");
      const transitionMs = typeof farTransition === "object" ? parseFloat(farTransition.duration) : NaN;
      record(
        "k5:reduced-motion-static-pull",
        pulledNow === "true" && !isNaN(transitionMs) && transitionMs < 0.001,
        { pulledNow, farTransition },
      );
      await c.locator('[data-kids-prophets-quiz-option="isa"]').click();
      await c.locator('[data-kids-prophets-done-note="true"]').waitFor({ state: "visible", timeout: 5000 });
      await page.screenshot({ path: path.join(OUT, "k5-prophets-solved-reduced.png") });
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
      await page.goto(`${BASE}/prophets-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForEnter(page);
      await page.screenshot({ path: path.join(OUT, `k5-prophets-gate-${vp.tag}.png`) });
      await page.getByRole("button", { name: /^ادخل$/ }).click();
      await page.waitForSelector('[data-kids-prophets-cabinet="true"]', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `k5-prophets-cabinet-${vp.tag}.png`), fullPage: true });
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      record(`k5:no-overflow-${vp.tag}`, overflowX <= 0, { overflowX });
      const c = await openDrawer(page, "yusuf");
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(OUT, `k5-prophets-card-${vp.tag}.png`) });
      const cardOverflow = await c.evaluate((el) => el.scrollWidth - el.clientWidth);
      record(`k5:card-fits-${vp.tag}`, cardOverflow <= 1, { cardOverflow });
      const rtl = await page.evaluate(
        () => getComputedStyle(document.querySelector("h1")).direction === "rtl",
      );
      record(`k5:rtl-${vp.tag}`, rtl, rtl);
      await context.close();
    }

    record("console:errors-total", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String((err && err.stack) || err).slice(0, 800));
    if (errors.length) console.log("CAPTURED CONSOLE ERRORS:", JSON.stringify(errors.slice(0, 10)));
  } finally {
    fs.writeFileSync(
      path.join(OUT, "k5-evidence.json"),
      JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
    );
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
})();
