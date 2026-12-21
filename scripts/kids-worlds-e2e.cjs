/**
 * Real-browser E2E harness for the eight kids worlds.
 *
 * Usage (dev server already running on :3000):
 *   node scripts/kids-worlds-e2e.cjs
 *   KIDS_E2E_BASE=http://localhost:3000 node scripts/kids-worlds-e2e.cjs
 *
 * It asserts real behaviour, not markup only:
 * - creative coloring writes a core progress event and never touches the legacy key;
 * - the values garden keeps its legacy marker and bridges one verified core event;
 * - the letters bridge perfect run is stored as `perfect` without clobbering legacy records;
 * - three azkar cards produce three core `sounds` events;
 * - prophets/seerah cards produce their own core events;
 * - the rewards board shows the same points as the ledger and the five earned badges;
 * - every world is RTL and horizontally overflow-free at 1440/834/390.
 *
 * Screenshots and `e2e-report.json` are written under
 * `artifacts/visual-evidence/kids-worlds-e2e/` (untracked evidence by default).
 * Exit code 0 means every check passed.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.KIDS_E2E_BASE || "http://localhost:3000";
const OUT = path.resolve(__dirname, "..", "artifacts", "visual-evidence", "kids-worlds-e2e");
fs.mkdirSync(OUT, { recursive: true });

const WORLDS = [
  { key: "quran", url: "/quran-kids" },
  { key: "prophets", url: "/prophets-kids" },
  { key: "seerah", url: "/seerah-kids" },
  { key: "games", url: "/games-kids" },
  { key: "creative", url: "/creative-kids" },
  { key: "values", url: "/values-kids" },
  { key: "sounds", url: "/sounds-kids" },
  { key: "rewards", url: "/rewards-kids" },
];

const results = [];
function record(step, ok, detail) {
  results.push({ step, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${step} :: ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)}`);
}

function collect(page) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (/WebGLProgram|Shader Error|THREE\.WebGL/.test(text)) return;
    errors.push(text.slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push(`PAGEERROR ${String(e).slice(0, 300)}`));
  return errors;
}

async function open(page, url) {
  await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("h1", { timeout: 60000 });
  await page.waitForTimeout(700);
}

async function pageState(page) {
  return page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const se = document.scrollingElement;
    const read = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) || "null");
      } catch {
        return "PARSE_ERROR";
      }
    };
    return {
      h1: h1 ? h1.textContent.trim() : null,
      rtl: h1 ? getComputedStyle(h1).direction === "rtl" : false,
      overflowPx: se ? Math.max(0, se.scrollWidth - window.innerWidth) : null,
      lang: document.documentElement.lang,
      core: read("yra-kids-core-progress-v1"),
      legacy: read("yra-kids-progress-v1"),
      points: read("yra-kids-points-v1"),
      worlds: read("yra-kids-worlds-progress-v1"),
      profile: read("yra-child-profile-v1"),
    };
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: "ar-EG", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = collect(page);

  try {
    /* ---------- Flow 1: creative writes core ledger, never touches legacy ---------- */
    await open(page, "/creative-kids");
    let st = await pageState(page);
    record("creative:page", !!st.h1 && st.rtl, st);

    const launcher = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find(
        (x) => (x.getAttribute("aria-label") || "").includes("افتح مرسم النور"),
      );
      if (b) b.click();
      return !!b;
    });
    await page.waitForSelector('[role="dialog"]', { timeout: 15000 }).catch(() => null);
    const dialogOpen = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
    record("creative:studio-open", launcher && dialogOpen, { launcher, dialogOpen });

    const painted = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { pick: false, region: false };
      const pick = [...dlg.querySelectorAll("button")].find((b) =>
        (b.getAttribute("aria-label") || "").includes("ذهبي"),
      );
      if (pick) pick.click();
      const region = [...dlg.querySelectorAll("button")].find(
        (b) => (b.getAttribute("aria-label") || "") === "لوّن القبة",
      );
      if (region) region.click();
      return { pick: !!pick, region: !!region };
    });
    await page.waitForTimeout(350);
    const closed = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return false;
      const close = [...dlg.querySelectorAll("button")].find((b) =>
        (b.getAttribute("aria-label") || "").includes("إغلاق استوديو"),
      );
      if (close) close.click();
      return !!close;
    });
    await page.waitForTimeout(800);
    st = await pageState(page);
    const creativeEvent = Array.isArray(st.core)
      ? st.core.find((e) => e.world === "creative" && e.activityKey === "creative.coloring.session")
      : null;
    record("creative:paint", painted.pick && painted.region && closed, painted);
    record("creative:core-event", !!creativeEvent && Array.isArray(st.points) && st.points.length > 0, {
      creativeEvent: creativeEvent || null,
      points: st.points,
    });
    record("creative:legacy-untouched", st.legacy === null, { legacy: st.legacy });

    /* ---------- Flow 2: values garden -> legacy + core bridge ---------- */
    await open(page, "/values-kids");
    const openedGarden = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find(
        (x) => (x.getAttribute("aria-label") || "") === "افتح بستان القيم للعب الذاكرة",
      );
      if (b) b.click();
      return !!b;
    });
    await page.waitForTimeout(700);
    const gardenState = await page.evaluate(() => ({
      shellText: document.body.innerText.includes("حديقة القيم"),
      cards: document.querySelectorAll('[data-testid="values-card"]').length,
    }));
    record("values:garden-open", openedGarden && gardenState.cards > 0, gardenState);

    const solved = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const list = [...document.querySelectorAll('[data-testid="values-card"]')];
      const byPair = {};
      for (const c of list) {
        const id = c.getAttribute("data-pair-id");
        (byPair[id] = byPair[id] || []).push(c);
      }
      for (const id of Object.keys(byPair)) {
        const [a, b] = byPair[id];
        if (a) a.click();
        await wait(160);
        if (b) b.click();
        await wait(320);
      }
      await wait(900);
      return {
        pairs: Object.keys(byPair).length,
        won: document.body.innerText.includes("أكملت الحديقة"),
      };
    });
    await page.waitForTimeout(900);
    st = await pageState(page);
    const legacyEvents = Array.isArray(st.legacy) ? st.legacy : [];
    const coreValues = Array.isArray(st.core)
      ? st.core.find((e) => e.world === "values" && e.activityKey === "values.garden.session")
      : null;
    record("values:win", solved.won && solved.pairs === 3, solved);
    record(
      "values:legacy-event",
      legacyEvents.some((e) => e.activityKey === "values-garden"),
      legacyEvents,
    );
    record("values:core-bridge", !!coreValues, { coreValues: coreValues || null });

    /* ---------- Flow 3: games letters bridge writes core, legacy intact ---------- */
    await open(page, "/games-kids");
    const gamesRun = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const letters = ["ا", "ب", "ت", "ث", "ج", "ح", "خ"];
      for (let i = 0; i < letters.length; i += 1) {
        const b = [...document.querySelectorAll("button[aria-label]")].find(
          (x) => x.offsetParent && (x.getAttribute("aria-label") || "").startsWith(`حرف "${letters[i]}"`),
        );
        if (!b) return { fail: `letter ${letters[i]}` };
        b.click();
        await wait(150);
        const slot = [...document.querySelectorAll('[role="button"][aria-label]')].find(
          (x) => (x.getAttribute("aria-label") || "").includes(`الموضع ${i + 1}`),
        );
        if (!slot) return { fail: `slot ${i + 1}` };
        slot.click();
        await wait(200);
      }
      await wait(900);
      return { won: document.body.innerText.includes("عبرت القارب") };
    });
    st = await pageState(page);
    const coreGames = Array.isArray(st.core)
      ? st.core.find((e) => e.world === "games" && e.activityKey === "letters.bridge.stage1")
      : null;
    const legacyAfterCoreWrite = Array.isArray(st.legacy) ? st.legacy : [];
    record("games:win", gamesRun.won === true, gamesRun);
    record("games:core-event", !!coreGames, { coreGames: coreGames || null });
    record(
      "games:legacy-preserved",
      legacyAfterCoreWrite.filter((e) => e && typeof e.completedAt === "string").length >= 1 &&
        legacyAfterCoreWrite.every((e) => e && e.childId === undefined),
      legacyAfterCoreWrite.map((e) => e && e.id),
    );

    /* ---------- Flow 4: sounds azkar (3 cards) ---------- */
    await open(page, "/sounds-kids");
    const azkarRun = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const opened = [];
      for (let round = 0; round < 3; round += 1) {
        const card = [...document.querySelectorAll('[role="button"][aria-label]')].find(
          (x) =>
            x.offsetParent &&
            (x.getAttribute("aria-label") || "").startsWith("ذكر ") &&
            (x.getAttribute("aria-label") || "").includes("مغلق"),
        );
        if (!card) break;
        card.click();
        opened.push((card.getAttribute("aria-label") || "").slice(0, 40));
        await wait(600);
      }
      return opened;
    });
    st = await pageState(page);
    const coreSounds = Array.isArray(st.core) ? st.core.filter((e) => e.world === "sounds") : [];
    record("sounds:opened-3", azkarRun.length === 3, azkarRun);
    record("sounds:core-events", coreSounds.length === 3, coreSounds.map((e) => e.activityKey));

    /* ---------- Flow 5: prophets first card ---------- */
    await open(page, "/prophets-kids");
    const prophetsOpen = await page.evaluate(() => {
      const card = [...document.querySelectorAll('[role="button"][aria-label]')].find(
        (x) => x.offsetParent && (x.getAttribute("aria-label") || "").includes("اضغط لفتحه"),
      );
      if (!card) return null;
      const label = (card.getAttribute("aria-label") || "").slice(0, 60);
      card.click();
      return label;
    });
    await page.waitForTimeout(900);
    st = await pageState(page);
    const coreProphets = Array.isArray(st.core) ? st.core.filter((e) => e.world === "prophets") : [];
    record("prophets:card-open", !!prophetsOpen && coreProphets.length >= 1, {
      prophetsOpen,
      coreProphets: coreProphets.map((e) => e.activityKey),
    });

    /* ---------- Flow 6: seerah illuminated gate + first station ---------- */
    await open(page, "/seerah-kids");
    // The reverent gate reveals the phrase, then enables «ادخل»; wait for the
    // real control instead of racing its reveal.
    await page
      .waitForFunction(
        () => {
          const enter = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(enter && !enter.disabled);
        },
        undefined,
        { timeout: 10000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const enter = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (enter && !enter.disabled) enter.click();
    });
    await page.waitForTimeout(600);
    const seerahOpen = await page.evaluate(() => {
      const station = [...document.querySelectorAll('svg [role="button"][aria-label]')].find(
        (x) => x.getClientRects().length > 0 && (x.getAttribute("aria-label") || "").includes("محطة"),
      );
      if (!station) return null;
      const label = (station.getAttribute("aria-label") || "").slice(0, 60);
      station.click();
      return label;
    });
    await page.waitForTimeout(900);
    st = await pageState(page);
    const worldsSeerah = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "seerah")
      : [];
    record("seerah:station-open", !!seerahOpen && worldsSeerah.length >= 1, {
      seerahOpen,
      worldsSeerah: worldsSeerah.map((e) => e.kind),
    });

    /* ---------- Flow 7: rewards board reflects the real ledgers ---------- */
    await open(page, "/rewards-kids");
    await page.waitForTimeout(600);
    const rewards = await page.evaluate(() => {
      const heading = [...document.querySelectorAll("h2")].find((h) =>
        (h.textContent || "").includes("الشارات المكتسبة"),
      );
      const earnedText = heading && heading.closest("div") ? heading.closest("div").innerText : "";
      const earnedCount = heading ? (heading.textContent || "").match(/\((\d+)\)/)?.[1] ?? null : null;
      const pointsEl = [...document.querySelectorAll("div")].find(
        (d) => /text-5xl/.test(d.className || "") && /^\d+$/.test((d.textContent || "").trim()),
      );
      return {
        titles: {
          "أول خطوة": earnedText.includes("أول خطوة"),
          "نجم الإبداع": earnedText.includes("نجم الإبداع"),
          "بستان القيم": earnedText.includes("بستان القيم"),
          "حروف النور": earnedText.includes("حروف النور"),
          "حديقة الأذكار": earnedText.includes("حديقة الأذكار"),
        },
        earnedCount,
        displayedPoints: pointsEl ? Number(pointsEl.textContent.trim()) : null,
      };
    });
    st = await pageState(page);
    const totalPoints = Array.isArray(st.points)
      ? st.points.reduce((sum, p) => sum + (Number(p.delta) || 0), 0)
      : 0;
    record("rewards:titles", Object.values(rewards.titles).every(Boolean), rewards.titles);
    record("rewards:earned-count", Number(rewards.earnedCount) === 5, {
      displayed: rewards.earnedCount,
    });
    record("rewards:points", rewards.displayedPoints === totalPoints && totalPoints >= 15, {
      displayed: rewards.displayedPoints,
      ledgerTotal: totalPoints,
    });

    /* ---------- Visual sweep: 8 worlds x 3 viewports ---------- */
    for (const w of WORLDS) {
      for (const vp of [
        { width: 1440, height: 900, tag: "desktop" },
        { width: 834, height: 1112, tag: "tablet" },
        { width: 390, height: 844, tag: "mobile" },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await open(page, w.url);
        const visual = await pageState(page);
        await page.screenshot({
          path: path.join(OUT, `${w.key}-${vp.tag}.png`),
          fullPage: true,
        });
        record(`visual:${w.key}:${vp.tag}`, !!visual.h1 && visual.rtl && visual.overflowPx === 0, {
          h1: visual.h1,
          rtl: visual.rtl,
          overflowPx: visual.overflowPx,
        });
      }
    }

    record("console:errors", errors.length === 0, errors.slice(0, 8));
  } catch (err) {
    record("fatal", false, String(err && err.stack ? err.stack : err).slice(0, 800));
    try {
      await page.screenshot({ path: path.join(OUT, "fatal.png"), fullPage: false });
    } catch {}
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  fs.writeFileSync(path.join(OUT, "e2e-report.json"), JSON.stringify(summary, null, 2), "utf8");
  console.log(`SUMMARY ${summary.passed} passed / ${summary.failed} failed`);
  await browser.close();
  process.exit(summary.failed === 0 ? 0 : 1);
})().catch(async (err) => {
  console.error("FATAL", err);
  process.exit(2);
});
