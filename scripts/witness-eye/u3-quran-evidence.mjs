/**
 * U3 — Quran wing: authentic after-evidence capture.
 *
 *   node scripts/witness-eye/u3-quran-evidence.mjs
 *
 * Drives the running app (default http://127.0.0.1:3205, override YRA_BASE)
 * in the owner's three evidence viewports and writes the screenshots plus
 * `after-u3-manifest.json` under docs/evidence/site-visuals-20261219/after-u3/.
 *
 * A capture is accepted only from a clean session: zero console errors, zero
 * page errors, zero failed requests and zero HTTP >= 400 responses. The
 * upstream tafsir provider is occasionally slower than the route's 8s budget
 * and the app honestly answers 503 for that request; such a transient session
 * is discarded and retried. Any other failure stops the run so a regressed
 * screen can never be written as evidence.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const requireFromRepo = createRequire(new URL("../../package.json", import.meta.url));
const { chromium } = requireFromRepo("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BASE = (process.env.YRA_BASE || "http://127.0.0.1:3205").replace(/\/$/, "");
const OUT_DIR = path.join(ROOT, "docs", "evidence", "site-visuals-20261219", "after-u3");
const MANIFEST_PATH = path.join(OUT_DIR, "after-u3-manifest.json");
const MAX_ATTEMPTS = 6;

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, mobile: false },
  tablet: { viewport: { width: 834, height: 1112 }, mobile: false },
  phone: { viewport: { width: 390, height: 844 }, mobile: true },
};

mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--ignore-gpu-blocklist",
    "--use-angle=d3d11",
    "--enable-gpu",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
  ],
});

const records = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The app's own baseline state: welcome dismissed, Arabic, heaven mode. */
const seedOwnerState = () => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("divine-mode", "heaven");
  sessionStorage.setItem("yra-splash", "1");
};

/** Wait until the local mushaf corpus is on screen. */
async function waitForMushaf(page) {
  await page.locator('[data-visual="quran-mushaf"]').waitFor({ timeout: 60000 });
}

/**
 * Wait until the tafsir request has settled into real material or the
 * provider's honest boundary - never a spinner.
 */
async function waitForTafsirSettled(page) {
  await page.waitForFunction(
    () => {
      const box = document.querySelector('[data-visual="quran-tafsir-panel"] [class*="tafsirBox"]');
      const text = box?.textContent ?? "";
      return text.trim().length > 20 && !/جارٍ تحميل/.test(text);
    },
    null,
    { timeout: 30000 },
  );
}

/** Wait until the active study-tools panel carries translation or a boundary. */
async function waitForStudySettled(page) {
  await page.waitForFunction(
    () => {
      const box = document.querySelector('[class*="auxBody"]:not([hidden]) [class*="tafsirBox"]');
      const text = box?.textContent ?? "";
      if (text.trim().length <= 20 || /جارٍ تحميل/.test(text)) return false;
      return /الترجمة|التفسير/.test(text);
    },
    null,
    { timeout: 30000 },
  );
}

/** Wait for fonts and the entry motion to settle before the shutter. */
async function settleVisuals(page) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
  });
  await page.waitForTimeout(900);
}

/**
 * A provider hiccup (5xx from /api/content/*, or an aborted in-flight content
 * fetch) is retried. Anything else - a JS exception, a broken asset, a 404 -
 * is a real failure and is never retried into evidence.
 */
function isTransient(entry) {
  if (/Failed to load resource: the server responded with a status of 50[234]\b/.test(entry)) return true;
  if (/^(502|503|504) .*\/api\/content\//.test(entry)) return true;
  if (/\/api\/content\//.test(entry) && /ERR_ABORTED/.test(entry)) return true;
  return false;
}

async function capture({ file, view, url = "/quran", prepare = async () => {} }) {
  const target = path.join(OUT_DIR, file);
  const vp = VIEWPORTS[view];
  let lastTransient = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const context = await browser.newContext({
      viewport: vp.viewport,
      deviceScaleFactor: 1,
      locale: "ar",
      timezoneId: "Asia/Riyadh",
      colorScheme: "dark",
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
    });
    await context.addInitScript(seedOwnerState);

    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const badResponses = [];

    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const at = message.location();
      consoleErrors.push(`${message.text()}${at.url ? ` @ ${at.url}` : ""}`);
    });
    page.on("pageerror", (error) => pageErrors.push(String(error)));
    page.on("requestfailed", (request) => {
      failedRequests.push(
        `${request.resourceType()} ${request.url()} :: ${request.failure()?.errorText ?? "unknown"}`,
      );
    });
    page.on("response", (response) => {
      if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
    });

    let hardFailure = null;
    try {
      await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await waitForMushaf(page);
      await waitForTafsirSettled(page);
      await prepare(page);
      await settleVisuals(page);

      const dirty = [...consoleErrors, ...pageErrors, ...failedRequests, ...badResponses];
      const transient = dirty.filter(isTransient);
      const hard = dirty.filter((entry) => !isTransient(entry));

      if (hard.length) {
        hardFailure = `dirty session (non-transient):\n  - ${hard.join("\n  - ")}`;
      } else if (transient.length) {
        lastTransient = transient;
        console.log(
          `  ${file}: transient provider response, retrying (${attempt}/${MAX_ATTEMPTS}) — ${transient[0].slice(0, 120)}`,
        );
      } else {
        await page.screenshot({ path: target });
        const bytes = readFileSync(target);
        const record = {
          file: path.relative(ROOT, target).split(path.sep).join("/"),
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          capturedAt: new Date().toISOString(),
        };
        records.push(record);
        console.log(
          `captured ${record.file} (${Math.round(bytes.length / 1024)} KB)${attempt > 1 ? ` — clean on attempt ${attempt}` : ""}`,
        );
        await context.close();
        return record;
      }
    } catch (error) {
      hardFailure = String(error);
    }

    await context.close();
    if (hardFailure) throw new Error(`${file}: ${hardFailure}`);
    await sleep(1800);
  }

  throw new Error(
    `${file}: no clean session after ${MAX_ATTEMPTS} attempts (last transient: ${lastTransient[0] ?? "none"})`,
  );
}

/** Center an element inside the viewport and confirm it is actually visible. */
async function revealAndCheck(page, selector) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(650);
  const pos = await page.evaluate((sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      height: Math.round(rect.height),
      inView: rect.bottom > 0 && rect.top < window.innerHeight,
    };
  }, selector);
  if (!pos || !pos.inView) {
    throw new Error(`not in viewport after scroll: ${selector} ${JSON.stringify(pos)}`);
  }
  return pos;
}

/**
 * Drive a section change on the phone rail without letting Playwright scroll
 * the rail first: the page's own effect has to bring the chosen tab into view.
 */
async function switchPhoneSectionFromDom(page, label) {
  const clicked = await page.evaluate((wanted) => {
    const nav = document.querySelector('nav[aria-label="أقسام القرآن"]');
    if (!nav) return { error: "section rail not found" };
    const rect = nav.getBoundingClientRect();
    const buttons = [...nav.querySelectorAll("button")];
    const target = buttons.find((button) => (button.textContent ?? "").includes(wanted));
    if (!target) return { error: `section tab not found: ${wanted}` };
    const box = target.getBoundingClientRect();
    const wasInView = box.left >= rect.left - 2 && box.right <= rect.right + 2;
    target.click();
    return { label: wanted, wasInView, scrollLeftBefore: Math.round(nav.scrollLeft) };
  }, label);
  if (clicked.error) throw new Error(clicked.error);
  if (clicked.wasInView) {
    throw new Error(`rail already showed "${label}" at rest; the auto-scroll would not be proven`);
  }
  await page.waitForFunction(
    (wanted) => {
      const nav = document.querySelector('nav[aria-label="أقسام القرآن"]');
      const active = nav?.querySelector('button[aria-pressed="true"]');
      if (!nav || !active) return false;
      if (!(active.textContent ?? "").includes(wanted)) return false;
      const rect = nav.getBoundingClientRect();
      const box = active.getBoundingClientRect();
      return box.left >= rect.left - 2 && box.right <= rect.right + 2;
    },
    label,
    { timeout: 5000 },
  );
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="أقسام القرآن"]');
    const active = nav?.querySelector('button[aria-pressed="true"]');
    return {
      scrollLeft: Math.round(nav?.scrollLeft ?? 0),
      label: (active?.textContent ?? "").trim().slice(0, 24),
    };
  });
  console.log(`  phone rail auto-scrolled to "${after.label}" (scrollLeft ${clicked.scrollLeftBefore} → ${after.scrollLeft})`);
}

// --- Desktop (1440x900) ----------------------------------------------------

await capture({
  file: "quran-desktop-u3.png",
  view: "desktop",
  url: "/quran",
  prepare: async (page) => {
    const surah = await page.locator('[data-visual="quran-mushaf"]').getAttribute("data-surah");
    if (surah !== "1") throw new Error(`default mushaf should open Al-Fatiha (surah 1), got ${surah}`);
  },
});

await capture({
  file: "quran-desktop-player-u3.png",
  view: "desktop",
  url: "/quran",
  prepare: async (page) => {
    await revealAndCheck(page, '[data-visual="quran-player"]');
    const ready = await page.locator('[data-visual="quran-player"] select[aria-label="اختيار قارئ السورة"]').count();
    if (ready !== 1) throw new Error("reciter select missing on the player");
  },
});

await capture({
  file: "quran-desktop-tafsir-u3.png",
  view: "desktop",
  url: "/quran",
  prepare: async (page) => {
    await page.locator('nav[aria-label="أقسام القرآن"] button', { hasText: "التفسير" }).click();
    await page.locator('[data-visual="quran-tafsir-panel"]').waitFor({ state: "visible", timeout: 15000 });
    await waitForTafsirSettled(page);
    await revealAndCheck(page, '[data-visual="quran-tafsir-panel"]');
  },
});

await capture({
  file: "quran-desktop-study-u3.png",
  view: "desktop",
  url: "/quran",
  prepare: async (page) => {
    await page.locator('nav[aria-label="أقسام القرآن"] button', { hasText: "أدوات الدراسة" }).click();
    await page.locator('select[aria-label="اختيار ترجمة القرآن"]').waitFor({ timeout: 15000 });
    await waitForStudySettled(page);
    await revealAndCheck(page, '[class*="auxBody"]:not([hidden])');
  },
});

await capture({
  file: "quran-desktop-baqarah-u3.png",
  view: "desktop",
  url: "/quran?surah=2&ayah=255",
  prepare: async (page) => {
    const surah = await page.locator('[data-visual="quran-mushaf"]').getAttribute("data-surah");
    if (surah !== "2") throw new Error(`deep link should open Al-Baqarah, got ${surah}`);
    await page.waitForFunction(
      () => document.querySelector("#quran-ayah-2-255")?.getAttribute("aria-pressed") === "true",
      null,
      { timeout: 15000 },
    );
  },
});

// --- Tablet (834x1112) -----------------------------------------------------

await capture({
  file: "quran-tablet-u3.png",
  view: "tablet",
  url: "/quran",
});

await capture({
  file: "quran-tablet-player-u3.png",
  view: "tablet",
  url: "/quran",
  prepare: async (page) => {
    await revealAndCheck(page, '[data-visual="quran-player"]');
  },
});

// --- Phone (390x844) -------------------------------------------------------

await capture({
  file: "quran-phone-u3.png",
  view: "phone",
  url: "/quran",
});

await capture({
  file: "quran-phone-player-u3.png",
  view: "phone",
  url: "/quran",
  prepare: async (page) => {
    await revealAndCheck(page, '[data-visual="quran-player"]');
  },
});

await capture({
  file: "quran-phone-tafsir-u3.png",
  view: "phone",
  url: "/quran?surah=112&ayah=1",
  prepare: async (page) => {
    await page.locator('nav[aria-label="أقسام القرآن"] button', { hasText: "التفسير" }).click();
    await page.locator('[data-visual="quran-tafsir-panel"]').waitFor({ state: "visible", timeout: 15000 });
    await waitForTafsirSettled(page);
    await revealAndCheck(page, '[data-visual="quran-tafsir-panel"]');
  },
});

await capture({
  file: "quran-phone-tabs-u3.png",
  view: "phone",
  url: "/quran?surah=112&ayah=1",
  prepare: async (page) => {
    await switchPhoneSectionFromDom(page, "أدوات الدراسة");
    await waitForStudySettled(page);
  },
});

await capture({
  file: "quran-phone-study-u3.png",
  view: "phone",
  url: "/quran?surah=112&ayah=1",
  prepare: async (page) => {
    await switchPhoneSectionFromDom(page, "أدوات الدراسة");
    await waitForStudySettled(page);
    await revealAndCheck(page, '[class*="auxBody"]:not([hidden])');
  },
});

await browser.close();

const manifest = {
  schemaVersion: "1.0.0",
  kind: "u3-after-evidence",
  unit: "U3 — Quran wing: floating dock capsule, snapping section rail, glass player, mobile fit",
  base: BASE,
  records,
  consoleErrors: [],
  capturedAt: new Date().toISOString(),
};
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`\n${records.length} screenshots written to docs/evidence/site-visuals-20261219/after-u3/`);
console.log("manifest: docs/evidence/site-visuals-20261219/after-u3/after-u3-manifest.json");
