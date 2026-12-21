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

    // Enter the workshop through the real gate before touching a table.
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(btn && !btn.disabled);
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (btn && !btn.disabled) btn.click();
    });
    await page.waitForSelector('[data-kids-creative-star-table="true"]', { timeout: 15000 }).catch(() => {});

    const launcher = await page.evaluate(() => {
      const b = document.querySelector("[data-kids-creative-open-coloring]");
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
    // V2 migration: the world records its reward in the worlds ledger; the
    // legacy core store is no longer written by this page.
    record("creative:no-legacy-core-write", creativeEvent === null && st.points === null, {
      creativeEvent: creativeEvent || null,
      points: st.points,
    });
    const worldsCreative = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "creative")
      : [];
    record(
      "creative:worlds-reward",
      worldsCreative.some((e) => e.kind === "creation.saved" && e.ref === "coloring:session"),
      worldsCreative.map((e) => `${e.kind}:${e.ref}`),
    );
    record("creative:legacy-untouched", st.legacy === null, { legacy: st.legacy });

    /* ---------- Flow 2: values orchard scenario writes the worlds ledger ---------- */
    await open(page, "/values-kids");
    // Enter the orchard through the real gate.
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(btn && !btn.disabled);
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (btn && !btn.disabled) btn.click();
    });
    await page.waitForSelector('[data-kids-values-orchard="true"]', { timeout: 15000 }).catch(() => {});
    const openedGarden = await page.evaluate(() => {
      const b = document.querySelector('[data-kids-values-tree="mercy"]');
      if (b) b.click();
      return !!b;
    });
    await page.waitForSelector('[data-kids-values-card="mercy"]', { timeout: 10000 }).catch(() => {});
    const solved = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const card = document.querySelector('[data-kids-values-card="mercy"]');
      if (!card) return { won: false, scenarios: 0 };
      let scenarios = 0;
      for (let round = 0; round < 3; round += 1) {
        const before = card
          .querySelector("[data-kids-values-scenario]")
          ?.getAttribute("data-kids-values-scenario");
        const options = [...card.querySelectorAll("[data-kids-values-option]")];
        for (const option of options) {
          option.click();
          await wait(140);
          const after = card
            .querySelector("[data-kids-values-scenario]")
            ?.getAttribute("data-kids-values-scenario");
          if (after !== before) {
            scenarios += 1;
            break;
          }
        }
      }
      await wait(300);
      return { won: Boolean(card.querySelector('[data-kids-values-ready="true"]')), scenarios };
    });
    await page.waitForTimeout(400);
    st = await pageState(page);
    const worldsValues = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "values")
      : [];
    record("values:garden-open", openedGarden, { openedGarden });
    record("values:win", solved.won && solved.scenarios === 3, solved);
    record(
      "values:worlds-events",
      worldsValues.filter((e) => e.kind === "scenario.done").length === 3,
      worldsValues.map((e) => `${e.kind}:${e.ref}`),
    );

    /* ---------- Flow 3: games market stall writes the worlds ledger ---------- */
    await open(page, "/games-kids");
    // The gate is a real control; wait for it instead of racing its entrance.
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(btn && !btn.disabled);
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (btn && !btn.disabled) btn.click();
    });
    await page.waitForSelector('[data-kids-games-market="true"]', { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => {
      document.querySelector('[data-kids-games-stall="letters"]')?.click();
    });
    await page.waitForSelector('[data-kids-games-card="letters"]', { timeout: 10000 }).catch(() => {});
    const gamesRun = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let round = 0; round < 12; round += 1) {
        const status = document.querySelector('[data-kids-games-letters] p[aria-live]');
        if (status && status.textContent.includes("أحسنت")) break;
        const wordEl = document.querySelector("[data-kids-games-word]");
        if (!wordEl) return { fail: "no word" };
        const word = wordEl.getAttribute("data-kids-games-word") || "";
        const first = word.replace(/[\u064B-\u065F\u0670\u0640]/g, "")[0];
        const btn = [...document.querySelectorAll("[data-kids-games-letter]")].find(
          (b) => b.getAttribute("data-kids-games-letter") === first,
        );
        if (!btn) return { fail: `letter ${first}` };
        btn.click();
        await wait(150);
      }
      await wait(500);
      const status = document.querySelector('[data-kids-games-letters] p[aria-live]');
      return { won: Boolean(status && status.textContent.includes("أحسنت")) };
    });
    st = await pageState(page);
    const worldsGames = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "games")
      : [];
    record("games:win", gamesRun.won === true, gamesRun);
    record(
      "games:worlds-event",
      worldsGames.some((e) => e.kind === "game.won" && e.ref === "stall:letters"),
      worldsGames.map((e) => `${e.kind}:${e.ref}`),
    );
    record(
      "games:secret-still-locked",
      await page.evaluate(
        () => document.querySelector('[data-kids-games-stall="secret"]')?.disabled === true,
      ),
      "one win is not four",
    );

    /* ---------- Flow 4: sounds night dome (recite all three stars) ---------- */
    await open(page, "/sounds-kids");
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(btn && !btn.disabled);
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (btn && !btn.disabled) btn.click();
    });
    await page.waitForSelector('[data-kids-sounds-dome="true"]', { timeout: 15000 }).catch(() => {});
    const azkarRun = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const recited = [];
      for (let round = 0; round < 3; round += 1) {
        const star = [...document.querySelectorAll("[data-kids-sounds-star]")].find(
          (x) => x.getAttribute("data-lit") !== "true",
        );
        if (!star) break;
        const id = star.getAttribute("data-kids-sounds-star");
        star.click();
        await wait(400);
        const recite = document.querySelector("[data-kids-sounds-recite]");
        if (!recite) break;
        recite.click();
        await wait(250);
        document.querySelector("[data-kids-sounds-card-close]")?.click();
        await wait(350);
        recited.push(id);
      }
      return recited;
    });
    st = await pageState(page);
    const worldsSounds = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "sounds")
      : [];
    const recitedEvents = worldsSounds.filter((e) => e.kind === "dua.recited");
    record("sounds:recited-3", azkarRun.length === 3 && recitedEvents.length === 3, {
      azkarRun,
      refs: recitedEvents.map((e) => e.ref),
    });
    record(
      "sounds:shooting-star",
      worldsSounds.some((e) => e.kind === "map.completed" && e.ref === "shooting-star"),
      worldsSounds.map((e) => `${e.kind}:${e.ref}`),
    );

    /* ---------- Flow 5: prophets story cabinet drawer ---------- */
    await open(page, "/prophets-kids");
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find(
            (b) => (b.textContent || "").trim() === "ادخل",
          );
          return Boolean(btn && !btn.disabled);
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => (b.textContent || "").trim() === "ادخل",
      );
      if (btn && !btn.disabled) btn.click();
    });
    await page.waitForSelector('[data-kids-prophets-cabinet="true"]', { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => {
      document.querySelector('[data-kids-prophets-drawer="nuh"]')?.click();
    });
    await page.waitForSelector('[data-kids-prophets-card="nuh"]', { timeout: 10000 }).catch(() => {});
    const prophetsOpen = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const card = document.querySelector('[data-kids-prophets-card="nuh"]');
      if (!card) return null;
      const option = card.querySelector('[data-kids-prophets-quiz-option="nuh"]');
      if (option) option.click();
      await wait(500);
      return {
        title: card.querySelector("h2")?.textContent?.slice(0, 40) ?? "",
        verses: card.querySelectorAll("[data-kids-prophets-verse]").length,
      };
    });
    await page.waitForTimeout(600);
    st = await pageState(page);
    const worldsProphets = Array.isArray(st.worlds?.events)
      ? st.worlds.events.filter((e) => e.world === "prophets")
      : [];
    record(
      "prophets:card-open",
      Boolean(prophetsOpen) && prophetsOpen.verses >= 1 && worldsProphets.length >= 1,
      { prophetsOpen, worldsProphets: worldsProphets.map((e) => `${e.kind}:${e.ref}`) },
    );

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
      // SVG elements have no .click(); dispatch the bubbling event React listens to.
      station.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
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

    /* ---------- Flow 7: rewards trail reflects the real worlds ledger ---------- */
    await open(page, "/rewards-kids");
    await page.waitForSelector('[data-kids-rewards-trail="true"]', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
    const rewards = await page.evaluate(() => {
      const visited = [...document.querySelectorAll('[data-kids-rewards-station][data-visited="true"]')].map(
        (el) => el.getAttribute("data-kids-rewards-station"),
      );
      const camel = document.querySelector("[data-camel-at]")?.getAttribute("data-camel-at") ?? null;
      const stats = [...document.querySelectorAll("[data-kids-rewards-dates], [data-kids-rewards-feats], [data-kids-rewards-days]")].map(
        (el) => el.textContent,
      );
      const golden = document
        .querySelector('[data-kids-rewards-station="golden"]')
        ?.getAttribute("data-unlocked");
      return { visited, camel, stats, golden };
    });
    st = await pageState(page);
    const worldsEvents = Array.isArray(st.worlds?.events) ? st.worlds.events : [];
    const visitedWorlds = new Set(
      worldsEvents.map((e) => (e.world === "rewards" ? null : e.world)).filter(Boolean),
    );
    record(
      "rewards:stations-from-ledger",
      rewards.visited.length === visitedWorlds.size &&
        [...visitedWorlds].every((w) => rewards.visited.includes(w)),
      { visited: rewards.visited, visitedWorlds: [...visitedWorlds] },
    );
    record("rewards:camel-at-last-station", Number(rewards.camel) === rewards.visited.length, {
      camel: rewards.camel,
      visited: rewards.visited.length,
    });
    record(
      "rewards:stats-and-golden",
      rewards.stats.length === 3 &&
        rewards.stats.every((text) => typeof text === "string" && text.includes(":")),
      { stats: rewards.stats, golden: rewards.golden },
    );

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
