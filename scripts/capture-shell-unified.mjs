/**
 * Unified shell evidence — one shell, every device class.
 *
 * Captures the real platform shell at the mission's contract viewports:
 *   mobile  390x844   (phone portrait, notch safe-area)
 *   tablet  768x1024  (tablet portrait, rail)
 *   desktop 1440x900  (full sidebar)
 *   landscape 844x390 (phone landscape, compact nav)
 *
 *   node scripts/capture-shell-unified.mjs [baseUrl] [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/mihrab/shell-unified";
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "landscape", width: 844, height: 390 },
];

const report = [];

const browser = await chromium.launch();
try {
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      locale: "ar",
      isMobile: viewport.name === "mobile" || viewport.name === "landscape",
      hasTouch: viewport.name === "mobile" || viewport.name === "landscape",
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("yra-splash", "1");
        localStorage.setItem("yra-portal-seen-v1", "1");
        localStorage.setItem("institution-welcome-seen", "true");
      } catch { /* ignore */ }
    });

    for (const route of ["/", "/mihrab", "/mihrab/fortress", "/mihrab/hifz/river"]) {
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2200);
      const file = join(OUT, `${viewport.name}${route.replace(/\//g, "-") || "-root"}.png`);
      await page.screenshot({ path: file, fullPage: false });
      report.push({
        viewport: viewport.name,
        route,
        file,
        title: await page.title(),
      });
    }
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2), "utf8");
console.log(`captured ${report.length} shell shots → ${OUT}`);
