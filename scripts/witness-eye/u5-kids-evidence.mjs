/**
 * U5 — Kids wing: authentic after-evidence capture.
 *
 *   node scripts/witness-eye/u5-kids-evidence.mjs
 *
 * Drives the running app (default http://127.0.0.1:3205, override YRA_BASE)
 * in the owner's evidence viewports and writes the screenshots plus
 * `after-u5-manifest.json` under docs/evidence/site-visuals-20261219/after-u5/.
 *
 * A capture is accepted only from a clean session: zero console errors, zero
 * page errors, zero failed requests and zero HTTP >= 400 responses. The
 * upstream content providers are occasionally slower than the route's budget
 * and the app honestly answers 503 for that request; such a transient session
 * is discarded and retried. Any other failure stops the run so a regressed
 * screen can never be written as evidence.
 *
 * Each capture also asserts the U5 contract in the live DOM: no horizontal
 * overflow, and the world scene's token-based copy stays ivory over the
 * painted dark room in BOTH themes (the light-theme immersive restoration).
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
const OUT_DIR = path.join(ROOT, "docs", "evidence", "site-visuals-20261219", "after-u5");
const MANIFEST_PATH = path.join(OUT_DIR, "after-u5-manifest.json");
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

/** Wait until the kids world scene has painted its room. */
async function waitForScene(page) {
  await page.locator('[class*="_scene_"]').first().waitFor({ timeout: 60000 });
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

/** Relative luminance of an rgb() string, 0..1. */
function luminance(rgb) {
  const m = String(rgb).match(/\d+/g);
  if (!m) return 1;
  const [r, g, b] = m.map(Number);
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

async function capture({ file, view, url = "/kids", theme = "dark", prepare = async () => {}, assert = async () => {} }) {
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
      await waitForScene(page);
      await prepare(page);
      await settleVisuals(page);

      // U5 contract: no horizontal overflow at any evidence viewport.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (overflow > 1) {
        hardFailure = `horizontal overflow of ${overflow}px`;
      } else {
        await assert(page);
      }

      const dirty = [...consoleErrors, ...pageErrors, ...failedRequests, ...badResponses];
      const transient = dirty.filter(isTransient);
      const hard = dirty.filter((entry) => !isTransient(entry));

      if (hardFailure) {
        // keep the failure
      } else if (hard.length) {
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

/** The world scene's token-based copy must stay ivory over the painted dark
    room in both themes — the light-theme immersive restoration contract. */
const assertIvoyCopy = async (page) => {
  const color = await page.evaluate(() => {
    const card = document.querySelector('[class*="featureCard"]');
    const text = card?.querySelector("h3, strong, p");
    return text ? getComputedStyle(text).color : null;
  });
  if (!color) throw new Error("no feature-card copy found to assert");
  if (luminance(color) < 0.5) {
    throw new Error(`feature-card copy is dark (${color}) over the painted dark room`);
  }
};

/** Enter the stories world and open the shelf drawer; confirm it is visible.
    "ابدأ التعلم" already opens the drawer with the world, so the handle is
    only clicked when it is still collapsed — otherwise the click would close
    the very surface being captured. */
const openStoriesShelf = async (page) => {
  const start = page.getByRole("button", { name: /ابدأ التعلم/ }).first();
  await start.click({ timeout: 30000 });
  const handle = page.locator('[class*="shelfHandle"]').first();
  await handle.waitFor({ state: "visible", timeout: 30000 });
  if ((await handle.getAttribute("aria-expanded")) !== "true") await handle.click();
  const drawer = page.locator("#kids-stories-drawer");
  await drawer.waitFor({ state: "visible", timeout: 15000 });
  await drawer.scrollIntoViewIfNeeded();
  await page.waitForTimeout(650);
  const pos = await page.evaluate(() => {
    const node = document.querySelector("#kids-stories-drawer");
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return { top: Math.round(rect.top), height: Math.round(rect.height), inView: rect.bottom > 0 && rect.top < window.innerHeight };
  });
  if (!pos || !pos.inView) {
    throw new Error(`stories drawer not in viewport: ${JSON.stringify(pos)}`);
  }
};

// --- Kids wing, dark theme ---------------------------------------------------

await capture({
  file: "kids-desktop-u5.png",
  view: "desktop",
  assert: assertIvoyCopy,
});

await capture({
  file: "kids-desktop-stories-u5.png",
  view: "desktop",
  prepare: openStoriesShelf,
  assert: assertIvoyCopy,
});

await capture({
  file: "kids-tablet-u5.png",
  view: "tablet",
  assert: assertIvoyCopy,
});

await capture({
  file: "kids-phone-u5.png",
  view: "phone",
  assert: assertIvoyCopy,
});

// --- Light theme: painted dark room under parchment chrome --------------------

await capture({
  file: "kids-desktop-light-u5.png",
  view: "desktop",
  theme: "light",
  assert: assertIvoyCopy,
});

await capture({
  file: "kids-phone-light-u5.png",
  view: "phone",
  theme: "light",
  assert: assertIvoyCopy,
});

await browser.close();

const manifest = {
  schemaVersion: "1.0.0",
  kind: "u5-after-evidence",
  unit: "U5 — Kids wing: immersive painted room in both themes, focus rings and press feedback over the REF-05 scene",
  base: BASE,
  records,
  consoleErrors: [],
  capturedAt: new Date().toISOString(),
};
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`\n${records.length} screenshots written to docs/evidence/site-visuals-20261219/after-u5/`);
console.log("manifest: docs/evidence/site-visuals-20261219/after-u5/after-u5-manifest.json");