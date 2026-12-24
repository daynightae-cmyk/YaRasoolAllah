/**
 * scripts/mihrab-audit.mjs — reusable Mihrab visual/contract audit.
 *
 *   node scripts/mihrab-audit.mjs /mihrab/hifz/tajweed B05
 *
 * For each viewport (1672×941, 1280×720, 1200×800, 768×1024, 390×844) it
 * opens the route in the real shell, waits for fonts/network, then measures:
 *  - horizontal overflow (must be 0);
 *  - interactive targets smaller than 48×48 (must be 0);
 *  - visible text smaller than 14px (must be 0);
 *  - uncaught console/page errors (must be 0);
 *  - the single h1 and the document direction.
 * It saves screenshots + a JSON report to artifacts/mihrab/audit/ and exits
 * non-zero when any hard acceptance gate fails.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.YRA_BASE || "http://127.0.0.1:3039").replace(/\/$/, "");
const route = process.argv[2] || "/mihrab";
const branch = process.argv[3] || route.replace(/\//g, "_").replace(/^_/, "");
const OUT = process.env.YRA_AUDIT_OUT || "artifacts/mihrab/audit";
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "1672", width: 1672, height: 941 },
  { name: "1280", width: 1280, height: 720 },
  { name: "1200", width: 1200, height: 800 },
  { name: "768", width: 768, height: 1024 },
  { name: "390", width: 390, height: 844 },
];

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), base: BASE, route, branch, viewports: [] };
let ok = true;

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: "ar-SA",
    isMobile: vp.width < 500,
    hasTouch: vp.width < 500,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("yra-portal-seen-v1", "1");
      localStorage.setItem("institution-welcome-seen", "true");
      sessionStorage.setItem("yra-splash", "1");
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 240));
  });
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 240)));

  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(2200);

  const metrics = await page.evaluate(() => {
    const scope = document.querySelector("main[data-mihrab], [data-visual]") || document.body;
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 1 &&
        rect.height > 1 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number(style.opacity) !== 0
      );
    };

    const targets = [
      ...scope.querySelectorAll('a[href], button, input, select, textarea, [role="button"]'),
    ].filter(visible);

    const smallTargets = targets
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width < 48 || rect.height < 48;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          label: (element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 30),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      });

    // Visible text below 14px (text nodes inside the main content or body).
    const root = scope;
    const tinyText = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || "").trim();
      if (!text) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const style = getComputedStyle(parent);
      const rect = parent.getBoundingClientRect();
      if (style.display === "none" || style.visibility === "hidden" || rect.width < 1 || Number(style.opacity) === 0) continue;
      const size = parseFloat(style.fontSize);
      if (size < 14) tinyText.push({ size, text: text.slice(0, 30) });
    }

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      smallTargets: smallTargets.length,
      smallTargetsSample: smallTargets.slice(0, 6),
      tinyTextCount: tinyText.length,
      tinyTextSample: tinyText.slice(0, 6),
      h1: [...document.querySelectorAll("h1")].map((h) => h.innerText.trim()),
      pageTitle: document.title,
      documentDirection: getComputedStyle(document.body).direction,
    };
  });

  const slug = route.replace(/\//g, "_").replace(/^_/, "");
  await page.screenshot({ path: join(OUT, `${slug}-${vp.name}.png`), fullPage: false });
  await page.screenshot({ path: join(OUT, `${slug}-${vp.name}-full.png`), fullPage: true });

  const pass =
    !metrics.horizontalOverflow &&
    metrics.smallTargets === 0 &&
    metrics.tinyTextCount === 0 &&
    errors.length === 0 &&
    metrics.h1.length === 1;
  if (!pass) ok = false;

  report.viewports.push({ viewport: vp.name, pass, metrics, errors });
  console.log(pass ? "PASS" : "FAIL", vp.name, JSON.stringify({ h1: metrics.h1, overflow: metrics.horizontalOverflow, small: metrics.smallTargets, tiny: metrics.tinyTextCount, errors: errors.slice(0, 3) }));
  if (!pass) console.log("  detail:", JSON.stringify({ small: metrics.smallTargetsSample, tiny: metrics.tinyTextSample }));
  await context.close();
}

report.ok = ok;
writeFileSync(join(OUT, `${branch}-audit.json`), JSON.stringify(report, null, 2));
await browser.close();
console.log(ok ? "AUDIT PASS" : "AUDIT FAIL", route, branch);
if (!ok) process.exit(1);