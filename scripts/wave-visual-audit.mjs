/* global document, window, getComputedStyle */
/**
 * Wave visual audit - real-browser capture, overflow measurement and axe.
 *
 * Usage:
 *   VISUAL_BASE_URL=http://127.0.0.1:3200 node scripts/wave-visual-audit.mjs
 *   VISUAL_CASES=home VISUAL_VIEWPORTS=1440x900 node scripts/wave-visual-audit.mjs
 *
 * Output (never overwrites another run):
 *   artifacts/wave-visual-<run>/home/home-1440-dark-rtl.jpg
 *   artifacts/wave-visual-<run>/report.json
 *   artifacts/wave-visual-<run>/verdict.md
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const base = (process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3200").replace(/\/+$/, "");
const runId = process.env.VISUAL_RUN_ID ?? new Date().toISOString().replace(/[:.]/g, "-");
const outRoot = resolve("artifacts", `wave-visual-${runId}`);
const caseFilter = process.env.VISUAL_CASES ? new RegExp(process.env.VISUAL_CASES, "i") : null;

const ALL_VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [430, 932],
  [390, 844],
  [375, 812],
  [360, 800],
];
const viewportFilter = process.env.VISUAL_VIEWPORTS
  ? new Set(process.env.VISUAL_VIEWPORTS.split(",").map((entry) => entry.trim()))
  : null;
const VIEWPORTS = ALL_VIEWPORTS.filter(([w, h]) => !viewportFilter || viewportFilter.has(`${w}x${h}`));

const CASES = [
  { name: "home", path: "/", ready: '[data-visual="home-gateway"]' },
  { name: "quran", path: "/quran", ready: '[data-visual="quran-sheet"]' },
  { name: "kids", path: "/kids", ready: "main" },
  { name: "audio", path: "/audio", ready: "main" },
  { name: "seerah", path: "/seerah", ready: "main" },
  { name: "library", path: "/library?view=shelves&ceremony=0&door=0", ready: "main" },
  { name: "hadith", path: "/hadith", ready: "main" },
].filter((entry) => !caseFilter || caseFilter.test(entry.name));

const AXE_PATHS = CASES.filter((entry) => ["home", "quran", "kids"].includes(entry.name));

function storageSeed() {
  return {
    theme: "dark",
    lang: "ar",
    motion: "full",
    favorites: [],
    notes: [],
    journey: [],
    visits: {},
    lastVisitedPath: null,
    recentPaths: [],
    readingProgress: [],
    notifyLeadMin: 10,
    notifyPrayers: [],
    notifySound: false,
    ambientEnabled: false,
    tasbih: { count: 0, dhikr: "subhanallah" },
    locationId: "makkah",
    customLocation: null,
    calc: { method: "UmmAlQura", asr: "standard" },
    recentLocationIds: [],
  };
}

async function measureOverflow(page) {
  return page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const offenders = [];
    for (const element of document.querySelectorAll("body *")) {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const overflow = Math.max(0, Math.round(rect.right - viewportWidth), Math.round(-rect.left));
      if (overflow > 1) {
        offenders.push({
          tag: element.tagName.toLowerCase(),
          className: String(element.className ?? "").slice(0, 120),
          overflow,
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        });
      }
      if (offenders.length >= 15) break;
    }
    return {
      viewportWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      horizontalOverflow: Math.max(
        0,
        document.documentElement.scrollWidth - viewportWidth,
        document.body.scrollWidth - viewportWidth,
      ),
      offenders,
    };
  });
}

async function metrics(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const transfer = resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0);
    const decoded = resources.reduce((sum, entry) => sum + (entry.decodedBodySize || 0), 0);
    const h1 = document.querySelector("h1");
    const h1Style = h1 ? getComputedStyle(h1) : null;
    return {
      title: document.title,
      h1: h1?.textContent?.trim() ?? null,
      h1FontSize: h1Style?.fontSize ?? null,
      h1FontFamily: h1Style?.fontFamily ?? null,
      location: window.location.href,
      theme: document.documentElement.dataset.theme,
      lang: document.documentElement.dataset.lang,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      transferredKB: Math.round(transfer / 1024),
      decodedKB: Math.round(decoded / 1024),
      resourceCount: resources.length,
      activeNav: document.querySelector('nav [aria-current="page"], nav .navActive')?.textContent?.trim() ?? null,
    };
  });
}

const browser = await chromium.launch();
const results = [];
const consoleErrors = [];
const failedRequests = [];

for (const testCase of CASES) {
  const caseDir = join(outRoot, testCase.name);
  mkdirSync(caseDir, { recursive: true });

  for (const [width, height] of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      colorScheme: "dark",
      reducedMotion: "no-preference",
    });
    await context.addInitScript(
      ({ key, value }) => {
        localStorage.setItem(key, JSON.stringify(value));
        localStorage.setItem("yra-portal-seen-v1", "1");
        sessionStorage.setItem("yra-splash", "1");
      },
      { key: "yra-visual-golden-v1", value: storageSeed() },
    );
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push({ case: testCase.name, width, text: message.text().slice(0, 300) });
    });
    page.on("requestfailed", (request) => {
      failedRequests.push({ case: testCase.name, width, url: request.url(), failure: request.failure()?.errorText });
    });

    const url = `${base}${testCase.path}${testCase.path.includes("?") ? "&" : "?"}ceremony=0`;
    let status = null;
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      status = response?.status() ?? null;
      await page.waitForSelector(testCase.ready, { timeout: 20000 }).catch(() => null);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1200);
      const overflow = await measureOverflow(page);
      const pageMetrics = await metrics(page);
      const file = join(caseDir, `${testCase.name}-${width}-dark-rtl.jpg`);
      await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 72 });
      results.push({ case: testCase.name, width, height, status, overflow, metrics: pageMetrics, screenshot: file });
      console.log(
        `[shot] ${testCase.name} ${width}x${height} status=${status} overflow=${overflow.horizontalOverflow}px ` +
          `transfer=${pageMetrics.transferredKB}KB h1=${pageMetrics.h1FontSize ?? "-"}`,
      );
    } catch (error) {
      results.push({
        case: testCase.name,
        width,
        height,
        status,
        error: error instanceof Error ? error.message : String(error),
      });
      console.log(`[fail] ${testCase.name} ${width}x${height}: ${error}`);
    } finally {
      await context.close();
    }
  }
}

const axeResults = [];
for (const testCase of AXE_PATHS) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: "dark" });
    await context.addInitScript(
      ({ key, value }) => {
        localStorage.setItem(key, JSON.stringify(value));
        localStorage.setItem("yra-portal-seen-v1", "1");
        sessionStorage.setItem("yra-splash", "1");
      },
      { key: "yra-visual-golden-v1", value: storageSeed() },
    );
    const page = await context.newPage();
    const url = `${base}${testCase.path}${testCase.path.includes("?") ? "&" : "?"}ceremony=0`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => null);
    await page.waitForSelector(testCase.ready, { timeout: 20000 }).catch(() => null);
    await page.waitForTimeout(1500);
    try {
      const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const violations = report.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.length,
        targets: violation.nodes.slice(0, 5).map((node) => node.target.join(" ")),
      }));
      axeResults.push({ case: testCase.name, width, violations });
      const serious = violations.filter((entry) => entry.impact === "critical" || entry.impact === "serious");
      console.log(`[axe] ${testCase.name} ${width}: ${serious.length} critical/serious (${violations.length} total)`);
    } catch (error) {
      axeResults.push({ case: testCase.name, width, error: error instanceof Error ? error.message : String(error) });
    } finally {
      await context.close();
    }
  }
}

await browser.close();

const report = {
  runId,
  base,
  capturedAt: new Date().toISOString(),
  viewports: VIEWPORTS,
  results,
  axe: axeResults,
  consoleErrors: consoleErrors.slice(0, 100),
  failedRequests: failedRequests.slice(0, 100),
};
mkdirSync(outRoot, { recursive: true });
writeFileSync(join(outRoot, "report.json"), JSON.stringify(report, null, 2));

const overflows = results.filter((entry) => entry.overflow && entry.overflow.horizontalOverflow > 0);
const failures = results.filter((entry) => entry.error || entry.status !== 200);
const seriousAxe = axeResults.flatMap((entry) =>
  (entry.violations ?? [])
    .filter((violation) => violation.impact === "critical" || violation.impact === "serious")
    .map((violation) => ({ case: entry.case, width: entry.width, ...violation })),
);

const lines = [
  "# Wave visual audit",
  "",
  `- Run: \`${runId}\``,
  `- Origin: ${base}`,
  `- Captured: ${report.capturedAt}`,
  `- Viewports: ${VIEWPORTS.map(([w, h]) => `${w}x${h}`).join(", ")}`,
  `- Cases: ${CASES.map((entry) => entry.name).join(", ")}`,
  "",
  "## Overflow",
  "",
  overflows.length === 0
    ? "No horizontal document overflow detected at any captured viewport."
    : overflows.map((entry) => `- ${entry.case} ${entry.width}px: ${entry.overflow.horizontalOverflow}px (${entry.overflow.offenders.map((o) => `${o.tag}.${o.className.split(" ")[0]}:${o.overflow}px`).join(", ")})`).join("\n"),
  "",
  "## Failures",
  "",
  failures.length === 0
    ? "Every captured route answered HTTP 200 and produced a screenshot."
    : failures.map((entry) => `- ${entry.case} ${entry.width}px: ${entry.error ?? `HTTP ${entry.status}`}`).join("\n"),
  "",
  "## Accessibility (axe, WCAG 2.1 A/AA)",
  "",
  seriousAxe.length === 0
    ? "No critical or serious axe violations on /, /quran, /kids at 1440 and 390."
    : seriousAxe.map((entry) => `- ${entry.case} ${entry.width}px: ${entry.impact} ${entry.id} (${entry.nodes} node(s))`).join("\n"),
  "",
  "## Screenshots",
  "",
  ...results
    .filter((entry) => entry.screenshot)
    .map((entry) => `- ${entry.case} ${entry.width}x${entry.height}: \`${entry.screenshot.replaceAll("\\", "/")}\``),
  "",
];

writeFileSync(join(outRoot, "verdict.md"), lines.join("\n"));
console.log(`\nEvidence: ${outRoot}`);
console.log(`Overflow failures: ${overflows.length}; route failures: ${failures.length}; serious axe: ${seriousAxe.length}`);
if (failures.length > 0) process.exitCode = 1;
