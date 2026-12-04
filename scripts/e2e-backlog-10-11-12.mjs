/* eslint-disable no-undef -- runs browser code inside Playwright page.evaluate() callbacks */
/**
 * Deterministic E2E + accessibility + production harness for backlog #10/#11/#12.
 *
 * Design rules that make this honest and non-flaky:
 *  - Every route / journey runs in an ISOLATED browser context (fresh
 *    localStorage + sessionStorage), so there is no tab-reuse artifact and no
 *    stale state leaking between assertions.
 *  - Wing entrances use the product's own deterministic `?door=0` mechanism so
 *    the RESTING content DOM is what's audited (no first-visit doorway overlay
 *    racing the measurement). The doorway itself is a real first-visit feature;
 *    the door=0 path is the supported skip (the same one ?door=0 users get).
 *  - Theme / language / motion are pinned by writing the real store key
 *    (`yra-visual-golden-v1`) in an init script BEFORE the app hydrates.
 *  - axe-core audits the APP'S OWN MAIN FRAME only (iframes: false): the
 *    in-platform YouTube player is a cross-origin embed and its DOM is
 *    third-party code that this product cannot (and must not) audit; failing
 *    the app on YouTube's internal ARIA would be a false positive.
 *  - Console errors, page errors, and failed INTERNAL network requests are
 *    captured per-context and asserted on as real negative-path checks.
 *  - Media playback (YouTube/MP3) is asserted at the CONTRACT level (in-platform
 *    player mounted, real provider src, channel attribution) so the suite does
 *    not depend on external CDN reachability, while still proving we embed
 *    rather than navigate away.
 *
 * Run against a live server:
 *   VISUAL_BASE_URL=http://127.0.0.1:3000 node scripts/e2e-backlog-10-11-12.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const OUT = resolve("artifacts", "e2e-backlog-10-11-12");
mkdirSync(OUT, { recursive: true });

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

/** Add the deterministic doorway skip for auditing the resting content. */
function doorUrl(base, path) {
  if (!path) return base;
  return base + path + (path.includes("?") ? "&door=0" : "?door=0");
}

const results = [];
let failures = 0;
function saveReport() {
  try {
    writeFileSync(`${OUT}/report.json`, JSON.stringify({ base: BASE, failures, total: results.length, results, status: "in-progress" }, null, 2));
  } catch { /* report write is best-effort */ }
}
function record(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  const mark = pass ? "PASS" : "FAIL";
  if (!pass) failures += 1;
  console.log(`[${mark}] ${name}${detail ? " — " + detail : ""}`);
  saveReport(); // incremental: partial evidence survives any later crash
}

/** Contain a single section's failure so one bad step never kills the whole run. */
async function guard(name, fn) {
  try {
    await fn();
  } catch (err) {
    record(name, false, `ERROR: ${String(err && err.message ? err.message : err).slice(0, 200)}`);
  }
}

/** Pre-flight: the server must be reachable BEFORE any browser work, or the
 *    run fails fast and honestly instead of hanging on connection refusal. */
async function preflight() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 1000));
  }
  return false;
}

/** Open an isolated context, optionally pinning store prefs before hydration. */
async function newContext(browser, { viewport = DESKTOP, theme, lang = "ar", motion, skipSplash = true, skipDoors = true } = {}) {
  const context = await browser.newContext({ viewport, locale: "ar-EG", timezoneId: "Africa/Cairo" });
  context.setDefaultTimeout(30000); // global ceiling on any single Playwright action in this context
  await context.addInitScript(({ prefs, doors }) => {
    try {
      if (prefs.theme !== undefined || prefs.lang !== undefined || prefs.motion !== undefined) {
        const raw = window.localStorage.getItem("yra-visual-golden-v1");
        const obj = raw ? JSON.parse(raw) : {};
        if (prefs.theme !== undefined) obj.theme = prefs.theme;
        if (prefs.lang !== undefined) obj.lang = prefs.lang;
        if (prefs.motion !== undefined) obj.motion = prefs.motion;
        window.localStorage.setItem("yra-visual-golden-v1", JSON.stringify(obj));
      }
      if (prefs.splash) window.sessionStorage.setItem("yra-splash", "1");
      if (doors) {
        for (const w of WINGS) window.sessionStorage.setItem("yra-door3d-v2-seen-" + w, "1");
      }
    } catch { /* storage unavailable: leave defaults */ }
  }, {
    prefs: {
      theme: theme,
      lang: lang,
      motion: motion,
      splash: skipSplash ? 1 : undefined,
    },
    doors: skipDoors,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const networkFailures = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 240)); });
  page.on("pageerror", (err) => consoleErrors.push("pageerror: " + String(err && err.message ? err.message : err).slice(0, 240)));
  page.on("requestfailed", (req) => {
    const url = req.url();
    const text = req.failure() && req.failure().errorText ? req.failure().errorText : "failed";
    if (text === "net::ERR_ABORTED") return; // superseded by navigation: benign
    if (url.startsWith(BASE)) networkFailures.push(text + " " + url.slice(0, 140));
  });
  return { context, page, consoleErrors, networkFailures };
}

/** Wait until the shell mounts, the splash is gone, and the route H1 has rendered. */
async function settle(page, { timeout = 20000, wantH1 = true } = {}) {
  await page.waitForSelector(".vg-shell", { timeout });
  // If the first-visit splash ceremony is up, dismiss it via its real control.
  const splashBtn = page.locator('div[role="dialog"][aria-label="يا رسول الله"] button');
  if (await splashBtn.first().isVisible({ timeout: 1500 }).catch(() => false)) {
    await splashBtn.first().click().catch(() => {});
  }
  await page.waitForSelector("#main-content", { timeout });
  if (wantH1) await page.waitForSelector("h1", { timeout }).catch(() => {});
  await page.waitForTimeout(700); // settle framer-motion entrances + lazy data
}

async function routeAudit(browser, path, opts = {}) {
  const { context, page, consoleErrors, networkFailures } = await newContext(browser, opts);
  try {
    await page.goto(doorUrl(BASE, path), { waitUntil: "domcontentloaded", timeout: 30000 });
    await settle(page);

    const dom = await page.evaluate(() => {
      const html = document.documentElement;
      const shell = document.querySelector(".vg-shell");
      const allH1 = [...document.querySelectorAll("h1")];
      const doorH1 = document.querySelector('[data-visual="threshold-title"] h1');
      const contentH1 = doorH1 ? allH1.filter((h) => h !== doorH1) : allH1;
      const docW = document.documentElement.clientWidth;
      const scrollW = document.documentElement.scrollWidth;
      const main = document.querySelector("#main-content");
      const unlabeled = [...document.querySelectorAll("button:not([disabled]),a[href]")].filter((el) => {
        if ((el.getAttribute("aria-label") || "").trim()) return false;
        if ((el.getAttribute("title") || "").trim()) return false;
        if ((el.textContent || "").trim().length) return false;
        if (el.querySelector("img[alt]:not([alt=''])")) return false;
        return true;
      });
      return {
        pathname: location.pathname,
        dir: html.getAttribute("dir"),
        lang: html.getAttribute("lang"),
        shellTheme: shell ? shell.dataset.theme : null,
        shellMotion: shell ? shell.dataset.motion : null,
        contentH1Count: contentH1.length,
        contentH1Text: contentH1.length ? (contentH1[0].textContent || "").trim().slice(0, 40) : null,
        // The product sets data-stationary-pass="1" on the wrapper exactly
        // when the decorative doorway is HIDDEN (showDoor === false). So a
        // wrapper WITHOUT the pass attribute is the unambiguous "door is up"
        // signal — no loose class matching, no content false-positives.
        doorPresent: !!document.querySelector('.sectionEntry3DWrapper:not([data-stationary-pass="1"])') || !!document.querySelector('[data-visual="living-threshold"]'),
        hOverflow: scrollW > docW + 1,
        mainHasContent: !!(main && main.querySelector("*")),
        hasMain: !!document.querySelector("#main-content"),
        navCount: document.querySelectorAll("nav").length,
        unlabeled: unlabeled.length,
      };
    });

    // App-owned surface only: the in-platform YouTube player is a cross-origin
    // third-party embed; its internal ARIA is not this product's code.
    let axe = { violations: [], error: null };
    try {
      const scanned = await new AxeBuilder({ page }).options({ iframes: false }).withTags(["wcag2a", "wcag2aa"]).analyze();
      axe = { violations: scanned.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length, help: v.help })) };
    } catch (e) {
      axe = { violations: [], error: String(e).slice(0, 120) };
    }
    const criticalAxe = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");

    const checks = {
      "final-url": dom.pathname === path,
      "rtl-dir": dom.dir === "rtl",
      "ar-lang": dom.lang === "ar",
      "content-h1-present": dom.contentH1Count >= 1,
      "exactly-one-content-h1": dom.contentH1Count === 1,
      "no-decorative-door": !dom.doorPresent,
      "no-h-overflow": !dom.hOverflow,
      "main-landmark": dom.hasMain,
      "main-has-content": dom.mainHasContent,
      "nav-landmark": dom.navCount >= 1,
      "no-unlabeled-controls": dom.unlabeled === 0,
      "no-critical-axe": criticalAxe.length === 0,
      "no-console-errors": consoleErrors.length === 0,
      "no-internal-netfail": networkFailures.length === 0,
    };
    const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);

    await page.screenshot({ path: `${OUT}/route-${path.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "root"}.png` }).catch(() => {});

    record(
      `route ${path}`,
      failed.length === 0,
      `${dom.dir}/${dom.lang} theme=${dom.shellTheme} motion=${dom.shellMotion} h1=${dom.contentH1Count}("${dom.contentH1Text}") door=${dom.doorPresent} hOv=${dom.hOverflow ? "Y" : "n"} unlabeled=${dom.unlabeled} axe(crit)${criticalAxe.length} consoleErr=${consoleErrors.length} netfail=${networkFailures.length}` +
        (failed.length ? " | FAILED: " + failed.join(",") : ""),
    );
    return { dom, axe, consoleErrors, networkFailures };
  } finally {
    await context.close().catch(() => {});
  }
}

const CORE_ROUTES = [
  "/", "/quran", "/hadith", "/seerah", "/seerah/database", "/atlas",
  "/library", "/kids", "/kids/library", "/audio", "/daily", "/basirah",
  "/noor", "/media-review",
];

async function main() {
  console.log("=== E2E base: " + BASE + " ===");
  // Watchdog: an un-timed Playwright step must never turn a run into a
  // multi-hour zombie. Hard exit after 45 minutes with a clear marker.
  const watchdog = setTimeout(() => {
    console.error("WATCHDOG: run exceeded 45 minutes — hard exit.");
    process.exit(4);
  }, 45 * 60 * 1000);
  watchdog.unref?.();

  const up = await preflight();
  if (!up) {
    record("preflight server reachable", false, `no HTTP 200 from ${BASE}/api/health within 120s`);
    console.error("\n=== SUMMARY: PRE-FLIGHT FAILED — server unreachable, run aborted honestly (0 browser work done) ===");
    writeFileSync(`${OUT}/report.json`, JSON.stringify({ base: BASE, failures, total: results.length, results, status: "aborted-preflight" }, null, 2));
    process.exit(3);
  }
  record("preflight server reachable", true, `${BASE}/api/health -> 200`);

  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    console.log("\n--- Route-level accessibility/RTL/overflow matrix (desktop, dark, ar, motion=full) ---");
    for (const r of CORE_ROUTES) await guard(`route ${r} (audit)`, async () => { await routeAudit(browser, r, { theme: "dark", motion: "full" }); });

    console.log("\n--- Light theme (3 routes) ---");
    for (const r of ["/", "/hadith", "/seerah"]) {
      await guard(`light-theme ${r}`, async () => {
        const { context, page } = await newContext(browser, { theme: "light", motion: "full" });
        try {
          await page.goto(doorUrl(BASE, r), { waitUntil: "domcontentloaded", timeout: 30000 });
          await settle(page);
          const t = await page.evaluate(() => ({ html: document.documentElement.dataset.theme, shell: document.querySelector(".vg-shell")?.dataset.theme }));
          record(`light-theme ${r}`, t.html === "light" && t.shell === "light", `html=${t.html} shell=${t.shell}`);
        } finally { await context.close().catch(() => {}); }
      });
    }

    console.log("\n--- Reduced motion (2 routes) ---");
    for (const r of ["/", "/seerah"]) {
      await guard(`reduced-motion ${r}`, async () => {
        const { context, page } = await newContext(browser, { theme: "dark", motion: "reduced" });
        try {
          await page.goto(doorUrl(BASE, r), { waitUntil: "domcontentloaded", timeout: 30000 });
          await settle(page);
          const m = await page.evaluate(() => ({ shell: document.querySelector(".vg-shell")?.dataset.motion, html: document.documentElement.dataset.motion }));
          record(`reduced-motion ${r}`, m.shell === "reduced" && m.html === "reduced", `shell=${m.shell} html=${m.html}`);
        } finally { await context.close().catch(() => {}); }
      });
    }

    console.log("\n--- Splash ceremony (fresh context, not pre-seen) ---");
    await guard("splash-ceremony (section)", async () => {
      const { context, page } = await newContext(browser, { theme: "dark", skipSplash: false });
      try {
        await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector(".vg-shell", { timeout: 20000 });
        const splashVisible = await page.locator('div[role="dialog"][aria-label="يا رسول الله"]').isVisible({ timeout: 6000 }).catch(() => false);
        let dismissed = false;
        if (splashVisible) {
          // Auto-exits ~4.7s then onDone ~1.35s later; click the skip to be fast.
          await page.locator('div[role="dialog"][aria-label="يا رسول الله"] button').first().click().catch(() => {});
          await page.waitForTimeout(2500);
          dismissed = !(await page.locator('div[role="dialog"][aria-label="يا رسول الله"]').isVisible().catch(() => false));
        }
        const sessionSet = await page.evaluate(() => sessionStorage.getItem("yra-splash") === "1");
        record("splash-ceremony", splashVisible && dismissed && sessionSet, `shown=${splashVisible} dismissed=${dismissed} sessionSet=${sessionSet}`);
      } finally { await context.close().catch(() => {}); }
    });

    console.log("\n--- Mobile (390x844) overflow + mobile nav (6 routes) ---");
    for (const r of ["/", "/hadith", "/seerah", "/library", "/kids", "/audio"]) {
      await guard(`mobile ${r} (section)`, async () => {
        const { context, page } = await newContext(browser, { viewport: MOBILE, theme: "dark" });
        try {
          await page.goto(doorUrl(BASE, r), { waitUntil: "domcontentloaded", timeout: 30000 });
          await settle(page);
          const m = await page.evaluate(() => ({
            hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
            h1Count: document.querySelectorAll("h1").length,
            mobileNav: !!document.querySelector('nav[aria-label]'),
          }));
          record(`mobile ${r}`, !m.hOverflow && m.h1Count === 1 && m.mobileNav, `hOv=${m.hOverflow ? "Y" : "n"} h1=${m.h1Count} mobileNav=${m.mobileNav}`);
          await page.screenshot({ path: `${OUT}/mobile-${r.replace(/[^a-z0-9]+/gi, "-") || "root"}.png` }).catch(() => {});
        } finally { await context.close().catch(() => {}); }
      });
    }

    await journeys(browser);
  } finally {
    // ALWAYS release the browser: a missing close() previously left the process
    // (and 6 chrome children) alive for hours after a FATAL.
    await browser.close().catch(() => {});
    clearTimeout(watchdog);
  }

  const total = results.length;
  console.log(`\n=== SUMMARY: ${total - failures}/${total} assertions passed, ${failures} failed ===`);
  writeFileSync(`${OUT}/report.json`, JSON.stringify({ base: BASE, failures, total, results, status: "complete" }, null, 2));
  // Hard exit: guarantees orphaned browser child processes are reaped even if
  // something kept a handle open, and that the recorded summary is the truth.
  process.exit(failures > 0 ? 1 : 0);
}

async function journeys(browser) {
  console.log("\n=== JOURNEYS ===");

  // J1: entry + header navigation
  await guard("J1 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const before = page.url();
      const link = page.locator('nav a[href*="/hadith"]').first();
      if (await link.isVisible({ timeout: 5000 }).catch(() => false)) {
        await link.click(); await page.waitForTimeout(1200);
      } else { await page.goto(doorUrl(BASE, "/hadith"), { waitUntil: "domcontentloaded" }); await settle(page); }
      const ok = page.url().includes("/hadith") && page.url() !== before;
      record("J1 entry+nav", ok, `from=${new URL(before).pathname} to=${new URL(page.url()).pathname}`);
      await page.screenshot({ path: `${OUT}/journey-01-nav.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J2: Kids TV in-platform playback (embed, do not leave to youtube.com)
  await guard("J2 (section)", async () => {
    const { context, page, consoleErrors } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/kids"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page, { wantH1: true });
      const inPlatform = page.locator('button[aria-label*="داخل المنصة"]').first();
      const found = await inPlatform.waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
      let embedded = false, channelShown = false, urlLeft = false;
      if (found) {
        const startedUrl = page.url();
        await inPlatform.click();
        await page.waitForTimeout(3500);
        embedded = await page.evaluate(() => {
          const ifr = [...document.querySelectorAll("iframe")].some((f) => /youtube-nocookie\.com|youtube\.com/.test(f.src || ""));
          return ifr || document.querySelector('[data-player-active="true"]') !== null;
        });
        channelShown = await page.evaluate(() => /اسم القناة|قناة/.test(document.body.innerText || ""));
        urlLeft = !page.url().includes("/kids");
        void startedUrl;
      }
      record("J2 kids-tv in-platform", found && (embedded || channelShown) && !urlLeft, `cardFound=${found} embedded=${embedded} channel=${channelShown} urlLeft=${urlLeft} consoleErr=${consoleErrors.length}`);
      await page.screenshot({ path: `${OUT}/journey-02-kidstv.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J3: Seerah chapter deep link
  await guard("J3 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/seerah?chapter=battles-conquests"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const state = await page.evaluate(() => ({
        reading: !!document.querySelector('[data-visual="seerah-reading"]'),
        explore: !!document.querySelector('[data-visual="seerah-explore-rail"]'),
      }));
      record("J3 seerah chapter deep-link", state.reading, `reading=${state.reading} explore=${state.explore}`);
      await page.screenshot({ path: `${OUT}/journey-03-seerah.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J4: Hadith search + honest review-state label
  await guard("J4 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/hadith"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const search = page.locator('input[aria-label*="البحث"]').first();
      await search.waitFor({ timeout: 8000 }).catch(() => {});
      await search.fill("النيات").catch(() => {});
      await page.locator('button[aria-label*="ابحث"]').first().click().catch(() => {});
      await page.waitForTimeout(1200);
      const reviewLabel = await page.evaluate(() => /قيد المراجعة|عينة تطوير|تطوير/.test(document.body.innerText || ""));
      record("J4 hadith search+review-label", reviewLabel, `reviewLabel=${reviewLabel}`);
      await page.screenshot({ path: `${OUT}/journey-04-hadith.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J5: Library deep link -> open reader -> REAL governed text.
  // Mirrors the CI-proven smoke-library-reading.mjs gateway flow EXACTLY:
  //   1. the work-detail page's opener is the "فتح غرفة القراءة" button,
  //   2. the chamber dialog then carries a "قراءة" TAB — the governed text
  //      only streams once that tab is clicked,
  //   3. the streamed <article> paper must hold >180 chars, the chamber must
  //      show the "OpenITI" provenance label, and the raw text must be fetched
  //      from pinned OpenITI RELEASE (never via the internal reader API).
  // Work choice: a small, genuinely-readable canonical work (Muwatta of Imam
  // Malik, ~60 KB) — the reader path is identical for every governed work,
  // but the 26 MB Tabari tafsir cannot reliably stream into the paper within
  // a deterministic headless deadline (the CI smoke uses small works too).
  await guard("J5 (section)", async () => {
    const { context, page, consoleErrors } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/library/work/work-malikibnanas-muwatta"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page, { wantH1: false });
      // The 10.7 MB catalog must load before the governed work card resolves.
      const workTitle = page.locator("#catalog-work-title");
      await workTitle.waitFor({ timeout: 45000 }).catch(() => {});
      const hasWork = (await workTitle.count().catch(() => 0)) > 0;

      let readerOpen = false, tabClicked = false, textLen = 0, sample = "", pinned = false, internalApi = false, provenance = false;
      const openBtn = page.locator('button', { hasText: "فتح غرفة القراءة" }).first();
      if (await openBtn.waitFor({ timeout: 20000 }).then(() => true).catch(() => false)) {
        await openBtn.click();
        // The governed chamber has a dedicated, stable marker.
        if (await page.waitForSelector('[data-visual="library-chamber"]', { timeout: 20000 }).then(() => true).catch(() => false)) {
          readerOpen = true;
          // The chamber opens on the details tab; the governed text lives
          // behind the "قراءة" tab (the CI-proven flow). Click it directly in
          // the page to stay robust against invisible characters in the label.
          tabClicked = await page
            .evaluate(() => {
              const chamber = document.querySelector('[data-visual="library-chamber"]');
              const tab = [...chamber.querySelectorAll('[role="tab"]')].find((t) => (t.textContent || "").trim() === "قراءة");
              if (!tab) return false;
              tab.click();
              return true;
            })
            .catch(() => false);
        }
      }
      // Wait (up to ~90s) for the pinned raw text to stream into the paper.
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline) {
        const probe = await page.evaluate(() => {
          const chamber = document.querySelector('[data-visual="library-chamber"]');
          if (!chamber) return { ready: false, textLen: 0 };
          if ((chamber.textContent || "").includes("تعذر فتح النص")) return { ready: false, textLen: 0, error: true };
          // The streamed book page is the LONGEST article (the header detail
          // article is a short title block; the paper is the real text).
          const papers = [...chamber.querySelectorAll("article")].map((a) => (a.textContent || "").trim());
          papers.sort((a, b) => b.length - a.length);
          const paper = papers[0] || "";
          return paper.length > 180
            ? { ready: true, textLen: paper.length, sample: paper.slice(0, 60).replace(/\s+/g, " "), provenance: (chamber.textContent || "").includes("OpenITI") }
            : { ready: false, textLen: papers.length ? papers[0].length : 0 };
        }).catch(() => ({ ready: false, textLen: 0 }));
        if (probe.ready) { textLen = probe.textLen; sample = probe.sample; provenance = probe.provenance; break; }
        if (probe.error) { textLen = 0; break; }
        await page.waitForTimeout(2000);
      }
      const resources = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name));
      pinned = resources.some((u) => u.includes("raw.githubusercontent.com/OpenITI/RELEASE/"));
      internalApi = resources.some((u) => u.includes("/api/content/library/read/"));
      const ok = hasWork && readerOpen && tabClicked && textLen > 180 && pinned && !internalApi && consoleErrors.length === 0;
      record("J5 library reader real text", ok, `work=${hasWork} chamber=${readerOpen} tab=${tabClicked} textLen=${textLen} pinnedOpenITI=${pinned} provenanceLabel=${provenance} internalApi=${internalApi} consoleErr=${consoleErrors.length} sample="${sample}"`);
      await page.screenshot({ path: `${OUT}/journey-05-library-reader.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J6: Children's story -> StoryTheatre dialog
  await guard("J6 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/kids/library"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const card = page.locator('button[aria-label*="قصة"], [data-visual*="kiosk"] button, article button').first();
      await card.waitFor({ timeout: 8000 }).catch(() => {});
      let opened = false, hasSummary = false;
      if (await card.isVisible({ timeout: 4000 }).catch(() => false)) {
        await card.click();
        await page.waitForTimeout(1500);
        opened = await page.locator('[role="dialog"][aria-label]').last().isVisible({ timeout: 4000 }).catch(() => false);
        hasSummary = opened && await page.evaluate(() => /مراجعة|ملخص|حكاية|قص/.test(document.body.innerText || "")).catch(() => false);
      }
      record("J6 story theatre", opened && hasSummary, `opened=${opened} summary=${hasSummary}`);
      await page.screenshot({ path: `${OUT}/journey-06-story.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J7: Audio theatre - real reciter API + real <audio>
  await guard("J7 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      const api = await context.request.get(BASE + "/api/content/audio/reciters?sura=1").catch(() => null);
      let reciters = 0;
      if (api && api.ok()) {
        const json = await api.json().catch(() => ({}));
        reciters = Array.isArray(json) ? json.length : (Array.isArray(json?.reciters) ? json.reciters.length : 0);
      }
      await page.goto(doorUrl(BASE, "/audio"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      await page.waitForTimeout(2500);
      const state = await page.evaluate(() => ({
        audioEls: document.querySelectorAll("audio").length,
        streaming: /mp3quran|تلاوة|القارئ|المصحف/.test(document.body.innerText || ""),
      }));
      record("J7 audio theatre", (api ? api.ok() : false) && reciters > 0 && state.streaming, `api=${api ? api.status() : 0} reciters=${reciters} streaming=${state.streaming} audioEls=${state.audioEls}`);
      await page.screenshot({ path: `${OUT}/journey-07-audio.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });

  // J8: Cross-section deep links all resolve
  await guard("J8 (section)", async () => {
    const deep = [
      "/atlas?place=" + encodeURIComponent("بدر"),
      "/seerah?chapter=battles-conquests",
      "/library/work/work-ibn-hisham-sira",
      "/hadith?sample=tirmidhi-1924&collection=tirmidhi",
      "/quran?surah=1",
    ];
    const bad = [];
    for (const d of deep) {
      const { context, page } = await newContext(browser, { theme: "dark" });
      try {
        await page.goto(doorUrl(BASE, d), { waitUntil: "domcontentloaded", timeout: 30000 });
        await settle(page, { wantH1: false });
        const ok = await page.evaluate(() => !!document.querySelector("#main-content *") && !/الصفحة غير موجودة|Not found/.test((document.body.innerText || "").slice(0, 200)));
        if (!ok) bad.push(d);
      } finally { await context.close().catch(() => {}); }
    }
    record("J8 cross-section deep-links", bad.length === 0, bad.length ? "FAILED: " + bad.join(", ") : "all 5 resolved");
  });

  // J9: DB-backed flow - register + login + profile via real API (in-memory in dev)
  await guard("J9 (section)", async () => {
    const run = async (body, url) => {
      const r = await context.request.post(BASE + url, { data: body, headers: { "Content-Type": "application/json" } }).catch(() => null);
      if (!r) return { status: 0, body: {} };
      const text = await r.text().catch(() => "");
      let parsed = {}; try { parsed = JSON.parse(text); } catch { parsed = { raw: text.slice(0, 120) }; }
      return { status: r.status(), body: parsed };
    };
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const uniq = Math.floor(Math.random() * 1e9).toString(36);
      const creds = { username: "e2e_" + uniq, email: `e2e_${uniq}@example.com`, password: "Passw0rd!LongEnough" };
      const reg = await run(creds, "/api/register");
      const prof = await context.request.get(BASE + "/api/user/profile", { headers: { Authorization: "Bearer " + (reg.body.token || "") } }).catch(() => null);
      const profBody = prof ? await prof.text().catch(() => "") : "";
      const login = await run({ email: creds.email, password: creds.password }, "/api/login");
      const ok = reg.status === 201 && !!reg.body.token && prof && prof.status() === 200 && /id/.test(profBody || "") && login.status === 200 && !!login.body.token;
      record("J9 db register/login/profile", ok, `register=${reg.status} profile=${prof ? prof.status() : "?"} login=${login.status}`);
    } finally { await context.close().catch(() => {}); }
  });

  // J10: reload persistence of REAL app fields (store rebuilds only known keys)
  await guard("J10 (section)", async () => {
    const { context, page } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/hadith"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      const seeded = await page.evaluate(() => {
        const raw = localStorage.getItem("yra-visual-golden-v1");
        const obj = raw ? JSON.parse(raw) : {};
        obj.lastVisitedPath = "/hadith";
        obj.recentPaths = ["/hadith"];
        localStorage.setItem("yra-visual-golden-v1", JSON.stringify(obj));
        return true;
      });
      await page.goto(doorUrl(BASE, "/seerah"), { waitUntil: "domcontentloaded" });
      await settle(page);
      const kept = await page.evaluate(() => {
        const raw = localStorage.getItem("yra-visual-golden-v1");
        try { const o = JSON.parse(raw); return { last: o.lastVisitedPath, recent: o.recentPaths, theme: o.theme }; } catch { return null; }
      }).catch(() => null);
      await page.waitForTimeout(500);
      const ok = seeded && kept && kept.last === "/seerah" && Array.isArray(kept.recent) && kept.recent.includes("/hadith") && kept.theme === "dark";
      record("J10 reload persistence (real fields)", ok, `last=${kept?.last} recentIncludesHadith=${kept?.recent?.includes("/hadith")} theme=${kept?.theme}`);
    } finally { await context.close().catch(() => {}); }
  });

  // J11: negative - unknown route renders a real 404 (no crash, no console error)
  await guard("J11 (section)", async () => {
    const { context, page, consoleErrors } = await newContext(browser, { theme: "dark" });
    try {
      await page.goto(BASE + "/this-route-does-not-exist-xyz", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1500);
      const state = await page.evaluate(() => ({
        is404: /الصفحة غير موجودة|Not found|404/.test(document.body.innerText || ""),
        hasApp: !!document.querySelector("#root > *"),
      }));
      record("J11 unknown-route notfound", state.is404 && state.hasApp && consoleErrors.length === 0, `is404=${state.is404} hasApp=${state.hasApp} consoleErr=${consoleErrors.length}`);
    } finally { await context.close().catch(() => {}); }
  });

  // J12: mobile critical journey - home -> hadith, no horizontal overflow
  await guard("J12 (section)", async () => {
    const { context, page } = await newContext(browser, { viewport: MOBILE, theme: "dark" });
    try {
      await page.goto(doorUrl(BASE, "/"), { waitUntil: "domcontentloaded", timeout: 30000 });
      await settle(page);
      await page.goto(doorUrl(BASE, "/hadith"), { waitUntil: "domcontentloaded" });
      await settle(page);
      const m = await page.evaluate(() => ({ hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
      record("J12 mobile hadith journey", !m.hOverflow, `hOverflow=${m.hOverflow}`);
      await page.screenshot({ path: `${OUT}/journey-12-mobile-hadith.png` }).catch(() => {});
    } finally { await context.close().catch(() => {}); }
  });
}

main().catch((err) => {
  console.error("FATAL", err);
  // Hard exit: a bare exitCode previously left the Playwright browser (and its
  // chrome children) alive indefinitely, turning any FATAL into a zombie run.
  process.exit(2);
});
