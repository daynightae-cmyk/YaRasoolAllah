/**
 * U4 — Hadith & sources wings: authentic after-evidence capture.
 *
 *   node scripts/witness-eye/u4-hadith-evidence.mjs
 *
 * Drives the running app (default http://127.0.0.1:3205, override YRA_BASE)
 * in the owner's evidence viewports and writes the screenshots plus
 * `after-u4-manifest.json` under docs/evidence/site-visuals-20261219/after-u4/.
 *
 * A capture is accepted only from a clean session: zero console errors, zero
 * page errors, zero failed requests and zero HTTP >= 400 responses. The
 * upstream hadith/tafsir providers are occasionally slower than the route's
 * 8s budget and the app honestly answers 503 for that request; such a
 * transient session is discarded and retried. Any other failure stops the run
 * so a regressed screen can never be written as evidence.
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
const OUT_DIR = path.join(ROOT, "docs", "evidence", "site-visuals-20261219", "after-u4");
const MANIFEST_PATH = path.join(OUT_DIR, "after-u4-manifest.json");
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

/** The app's own baseline state: welcome dismissed, Arabic, heaven mode and
    the requested theme. Serialized into the page, so the body is inline. */
const SEED_INIT = (theme) => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("divine-mode", "heaven");
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme, lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
};

/** Wait until the governed reading surface is on screen. The hadith hall and
    the sources registry mount their own stage; the collection gallery and
    scope panel live inside the collapsed study drawer, so they are not the
    readiness anchor. */
async function waitForShelf(page) {
  await page
    .locator('[class*="referenceStage"], [class*="composition"]')
    .first()
    .waitFor({ timeout: 60000 });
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

async function capture({ file, view, url = "/hadith", theme = "dark", prepare = async () => {} }) {
  const target = path.join(OUT_DIR, file);
  const vp = VIEWPORTS[view];
  let lastTransient = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const context = await browser.newContext({
      viewport: vp.viewport,
      deviceScaleFactor: 1,
      locale: "ar",
      timezoneId: "Asia/Riyadh",
      colorScheme: theme === "light" ? "light" : "dark",
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
    });
    await context.addInitScript(SEED_INIT, theme);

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
      await waitForShelf(page);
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

// --- Hadith wing, dark theme ------------------------------------------------

await capture({
  file: "hadith-desktop-u4.png",
  view: "desktop",
  url: "/hadith",
});

await capture({
  file: "hadith-desktop-drawer-u4.png",
  view: "desktop",
  url: "/hadith",
  prepare: async (page) => {
    const toggle = page.locator('[class*="studyToggle"]');
    await toggle.waitFor({ timeout: 30000 });
    const expanded = await toggle.getAttribute("aria-expanded");
    if (expanded !== "true") await toggle.click();
    await page.locator("#hadith-study-drawer").waitFor({ state: "visible", timeout: 15000 });
    await revealAndCheck(page, '[data-visual="hadith-action-band"]');
  },
});

await capture({
  file: "hadith-tablet-u4.png",
  view: "tablet",
  url: "/hadith",
});

await capture({
  file: "hadith-phone-u4.png",
  view: "phone",
  url: "/hadith",
});

// --- Sources wing, dark theme ------------------------------------------------

await capture({
  file: "sources-desktop-u4.png",
  view: "desktop",
  url: "/sources",
});

await capture({
  file: "sources-phone-u4.png",
  view: "phone",
  url: "/sources",
});

// --- Light theme: immersive dark study rooms under parchment chrome ---------

await capture({
  file: "hadith-desktop-light-u4.png",
  view: "desktop",
  url: "/hadith",
  theme: "light",
});

await capture({
  file: "sources-desktop-light-u4.png",
  view: "desktop",
  url: "/sources",
  theme: "light",
});

await browser.close();

const manifest = {
  schemaVersion: "1.0.0",
  kind: "u4-after-evidence",
  unit: "U4 — Hadith & sources wings: immersive dark study rooms, focus rings, light-theme consistency",
  base: BASE,
  records,
  consoleErrors: [],
  capturedAt: new Date().toISOString(),
};
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`\n${records.length} screenshots written to docs/evidence/site-visuals-20261219/after-u4/`);
console.log("manifest: docs/evidence/site-visuals-20261219/after-u4/after-u4-manifest.json");
