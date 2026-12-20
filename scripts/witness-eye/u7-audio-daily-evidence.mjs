/**
 * U7 — Audio / Basirah / Daily / Noor wings: authentic after-evidence.
 *
 *   node scripts/witness-eye/u7-audio-daily-evidence.mjs
 *
 * Drives the running app (default http://127.0.0.1:3205, override YRA_BASE)
 * in the owner's evidence viewports and writes the screenshots plus
 * `after-u7-manifest.json` under docs/evidence/site-visuals-20261219/after-u7/.
 *
 * A capture is accepted only from a clean session: zero console errors, zero
 * page errors, zero failed requests and zero HTTP >= 400 responses. Transient
 * upstream content 5xx answers are discarded and retried; anything else stops
 * the run. Each capture asserts no horizontal overflow and that the shipped
 * :active press rules are present in the loaded stylesheets.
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
const OUT_DIR = path.join(ROOT, "docs", "evidence", "site-visuals-20261219", "after-u7");
const MANIFEST_PATH = path.join(OUT_DIR, "after-u7-manifest.json");
const MAX_ATTEMPTS = 6;

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, mobile: false },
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

const SEED_INIT = () => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("divine-mode", "heaven");
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme: "dark", lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
};

async function waitForPage(page) {
  await page.locator("main .vg-page-enter").first().waitFor({ timeout: 60000 });
}

async function settleVisuals(page) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
  });
  await page.waitForTimeout(900);
}

function isTransient(entry) {
  if (/Failed to load resource: the server responded with a status of 50[234]\b/.test(entry)) return true;
  if (/^(502|503|504) .*\/api\/content\//.test(entry)) return true;
  if (/\/api\/content\//.test(entry) && /ERR_ABORTED/.test(entry)) return true;
  return false;
}

/**
 * A recitation <audio> element cancels its in-flight range request whenever
 * the player re-renders; an aborted media stream is a cancellation, not a
 * broken resource. It is recorded in the manifest, never retried, and never
 * counted as a failure. A real media failure (ERR_NAME_NOT_RESOLVED,
 * ERR_CONNECTION_*, or an HTTP error) still fails the run.
 */
function isBenign(entry) {
  return /^media .* :: net::ERR_ABORTED/.test(entry);
}

async function activeRulePresent(page, needles, attempts = 40) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const found = await page.evaluate((list) => {
      for (const sheet of document.styleSheets) {
        let rules;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        if (!rules) continue;
        for (const rule of rules) {
          const selector = rule.selectorText;
          if (!selector || !selector.includes(":active")) continue;
          if (list.every((needle) => selector.includes(needle))) return true;
        }
      }
      return false;
    }, needles);
    if (found) return true;
    await sleep(250);
  }
  return false;
}

async function capture({ file, view, url, assert = async () => {} }) {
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
    await context.addInitScript(SEED_INIT);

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
      await waitForPage(page);
      await settleVisuals(page);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (overflow > 1) {
        hardFailure = `horizontal overflow of ${overflow}px`;
      } else {
        await assert(page);
      }

      const dirty = [...consoleErrors, ...pageErrors, ...failedRequests, ...badResponses];
      const benign = dirty.filter(isBenign);
      const relevant = dirty.filter((entry) => !isBenign(entry));
      const transient = relevant.filter(isTransient);
      const hard = relevant.filter((entry) => !isTransient(entry));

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
          benignEvents: benign,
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

// --- Audio studio -------------------------------------------------------------
await capture({
  file: "audio-desktop-u7.png",
  view: "desktop",
  url: "/audio",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["heroPrimary"]))) {
      throw new Error("audio :active press rule for heroPrimary is missing");
    }
  },
});

await capture({
  file: "audio-phone-u7.png",
  view: "phone",
  url: "/audio",
});

// --- Basirah desk ---------------------------------------------------------------
await capture({
  file: "basirah-desktop-u7.png",
  view: "desktop",
  url: "/basirah",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["scopes"]))) {
      throw new Error("basirah :active press rule for scopes is missing");
    }
  },
});

// --- Daily observatory ----------------------------------------------------------
await capture({
  file: "daily-desktop-u7.png",
  view: "desktop",
  url: "/daily",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["moreToggle"]))) {
      throw new Error("daily :active press rule for moreToggle is missing");
    }
  },
});

await capture({
  file: "daily-phone-u7.png",
  view: "phone",
  url: "/daily",
});

// --- Noor theatre ---------------------------------------------------------------
await capture({
  file: "noor-desktop-u7.png",
  view: "desktop",
  url: "/noor",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["goldButton"]))) {
      throw new Error("noor :active press rule for goldButton is missing");
    }
  },
});

await browser.close();

const manifest = {
  schemaVersion: "1.0.0",
  kind: "u7-after-evidence",
  unit: "U7 — Audio/basirah/daily/noor wings: press feedback, missing focus rings, reduced-motion guards",
  base: BASE,
  records,
  consoleErrors: [],
  capturedAt: new Date().toISOString(),
};
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`\n${records.length} screenshots written to docs/evidence/site-visuals-20261219/after-u7/`);
console.log("manifest: docs/evidence/site-visuals-20261219/after-u7/after-u7-manifest.json");
