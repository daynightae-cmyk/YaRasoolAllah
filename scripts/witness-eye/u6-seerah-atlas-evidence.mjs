/**
 * U6 — Seerah / Atlas / Islamic-knowledge wings: authentic after-evidence.
 *
 *   node scripts/witness-eye/u6-seerah-atlas-evidence.mjs
 *
 * Drives the running app (default http://127.0.0.1:3205, override YRA_BASE)
 * in the owner's evidence viewports and writes the screenshots plus
 * `after-u6-manifest.json` under docs/evidence/site-visuals-20261219/after-u6/.
 *
 * A capture is accepted only from a clean session: zero console errors, zero
 * page errors, zero failed requests and zero HTTP >= 400 responses. The
 * upstream content providers are occasionally slower than the route's budget
 * and the app honestly answers 503 for that request; such a transient session
 * is discarded and retried. Any other failure stops the run.
 *
 * Each capture also asserts the U6 contract in the live DOM: no horizontal
 * overflow, and the shipped :active press rules are present in the loaded
 * stylesheets for the page's controls.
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
const OUT_DIR = path.join(ROOT, "docs", "evidence", "site-visuals-20261219", "after-u6");
const MANIFEST_PATH = path.join(OUT_DIR, "after-u6-manifest.json");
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

const SEED_INIT = (theme) => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("divine-mode", "heaven");
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme, lang: "ar" }));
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

/** True when a loaded stylesheet has a rule selector containing every needle. */
async function activeRulePresent(page, needles) {
  return page.evaluate((list) => {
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
}

async function capture({ file, view, url, theme = "dark", assert = async () => {} }) {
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

// --- Seerah wing -------------------------------------------------------------

await capture({
  file: "seerah-desktop-u6.png",
  view: "desktop",
  url: "/seerah",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["heroPrimary"]))) {
      throw new Error("seerah :active press rule for heroPrimary is missing");
    }
  },
});

await capture({
  file: "seerah-tablet-u6.png",
  view: "tablet",
  url: "/seerah",
});

await capture({
  file: "seerah-phone-u6.png",
  view: "phone",
  url: "/seerah",
});

await capture({
  file: "seerah-desktop-light-u6.png",
  view: "desktop",
  url: "/seerah",
  theme: "light",
  assert: async (page) => {
    // The hub heading must stay ivory over the painted dark hero in light mode.
    const color = await page.evaluate(() => {
      const h1 = document.querySelector('[data-visual="seerah-hero"] h1, h1');
      return h1 ? getComputedStyle(h1).color : null;
    });
    const m = String(color).match(/\d+/g);
    if (!color) throw new Error("seerah h1 not found in light theme");
    if (m && Number(m[0]) + Number(m[1]) + Number(m[2]) < 600) {
      throw new Error(`seerah h1 is dark (${color}) over the painted hero in light theme`);
    }
  },
});

// --- Atlas wing --------------------------------------------------------------

await capture({
  file: "atlas-desktop-u6.png",
  view: "desktop",
  url: "/atlas",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["eraRail"]))) {
      throw new Error("atlas :active press rule for eraRail is missing");
    }
  },
});

// --- Islamic knowledge -------------------------------------------------------

await capture({
  file: "islamic-knowledge-desktop-u6.png",
  view: "desktop",
  url: "/islamic-knowledge",
  assert: async (page) => {
    if (!(await activeRulePresent(page, ["chip"]))) {
      throw new Error("islamic-knowledge :active press rule for chip is missing");
    }
    // The chip focus ring must actually compute to the 3px gold outline.
    const outline = await page.evaluate(() => {
      const chip = document.querySelector('[class*="chip"]');
      if (!chip) return null;
      chip.focus();
      const cs = getComputedStyle(chip);
      return `${cs.outlineWidth} ${cs.outlineStyle}`;
    });
    if (!outline || !outline.startsWith("3px")) {
      throw new Error(`islamic-knowledge chip focus outline is not 3px: ${outline}`);
    }
  },
});

// --- Relationships (seerah wing) --------------------------------------------

await capture({
  file: "relationships-desktop-u6.png",
  view: "desktop",
  url: "/relationships",
});

await browser.close();

const manifest = {
  schemaVersion: "1.0.0",
  kind: "u6-after-evidence",
  unit: "U6 — Seerah/atlas/islamic-knowledge wings: press feedback, missing focus rings, seerah light-theme restoration",
  base: BASE,
  records,
  consoleErrors: [],
  capturedAt: new Date().toISOString(),
};
writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`\n${records.length} screenshots written to docs/evidence/site-visuals-20261219/after-u6/`);
console.log("manifest: docs/evidence/site-visuals-20261219/after-u6/after-u6-manifest.json");
