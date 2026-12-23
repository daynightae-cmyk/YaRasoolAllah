/**
 * Mission evidence — B01 «محراب الحفظ» /mihrab/hifz at desktop 1440×900 +
 * mobile 390×844, inside the real platform shell.
 *
 *   node scripts/capture-mihrab-hifz.mjs [baseUrl] [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/mihrab/p5-hifz";
mkdirSync(OUT, { recursive: true });

const report = [];

const browser = await chromium.launch();
try {
  for (const viewport of [
    { name: "mobile", width: 390, height: 844 },
    { name: "desktop", width: 1440, height: 900 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      locale: "ar",
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("yra-splash", "1");
        localStorage.setItem("yra-portal-seen-v1", "1");
        localStorage.setItem("institution-welcome-seen", "true");
      } catch { /* ignore */ }
    });
    await page.goto(`${BASE}/mihrab/hifz`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => {
        /* eslint-disable no-undef -- page context */
        return document.querySelector("[data-mihrab]") !== null;
        /* eslint-enable no-undef */
      },
      { timeout: 60_000 },
    ).catch(() => undefined);
    await page.waitForTimeout(1800);

    const probe = await page.evaluate(() => {
      /* eslint-disable no-undef -- page context */
      const main = document.querySelector("[data-mihrab]");
      return {
        title: main?.querySelector("h1")?.textContent?.trim() ?? null,
        stageButtons: main ? main.querySelectorAll("button").length : 0,
        invitation: main?.querySelector("p")?.textContent?.trim()?.slice(0, 60) ?? null,
        lanterns: main ? [...main.querySelectorAll("svg")].length : 0,
      };
      /* eslint-enable no-undef */
    });
    report.push({ shot: viewport.name, probe });
    await page.screenshot({ path: join(OUT, `${viewport.name}-hifz.png`), fullPage: viewport.name === "mobile" });
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ base: BASE, report }, null, 2)}\n`);
console.log(`captured ${report.length} shots -> ${OUT}`);
for (const entry of report) {
  console.log(`${entry.shot}: title=${entry.probe.title} stages=${entry.probe.stageButtons} lanterns=${entry.probe.lanterns}`);
}
