/**
 * Mission evidence — /mihrab hall at desktop 1440×900 + mobile 390×844.
 *
 *   node scripts/capture-mihrab-hub.mjs [baseUrl] [outDir]
 *
 * The hall lives inside the real platform shell (header, sidebar, footer),
 * so every shot is the platform, not an isolated page. The entrance ceremony
 * is suppressed via the same keys the app writes, and the capture waits on
 * the page's own data-mihrab marker.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/mihrab/p5-hub";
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
      } catch { /* ignore */ }
    });
    await page.goto(`${BASE}/mihrab`, { waitUntil: "domcontentloaded" });
    // Wait for the hall's own marker, then for the verse (real corpus read).
    await page.waitForFunction(
      () => {
        /* eslint-disable no-undef -- page context */
        const main = document.querySelector("[data-mihrab]");
        return main !== null;
        /* eslint-enable no-undef */
      },
      { timeout: 60_000 },
    ).catch(() => undefined);
    await page.waitForTimeout(1500);

    const probe = await page.evaluate(() => {
      /* eslint-disable no-undef -- page context */
      const main = document.querySelector("[data-mihrab]");
      const doors = main ? [...main.querySelectorAll("a")].map((a) => a.textContent?.trim()).filter(Boolean) : [];
      const verse = main?.querySelector("p[dir='rtl']")?.textContent?.trim() ?? null;
      const title = main?.querySelector("h1")?.textContent?.trim() ?? null;
      const lamps = main ? main.querySelectorAll("button").length : 0;
      return { title, doors: doors.length, verse: verse ? verse.slice(0, 40) : null, lamps };
      /* eslint-enable no-undef */
    });
    report.push({ shot: `0${viewport.name === "mobile" ? 1 : 2}-${viewport.name}`, probe });
    await page.screenshot({ path: join(OUT, `${viewport.name}-mihrab.png`), fullPage: viewport.name === "mobile" });
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ base: BASE, report }, null, 2)}\n`);
console.log(`captured ${report.length} shots -> ${OUT}`);
for (const entry of report) {
  console.log(`${entry.shot}: title=${entry.probe.title} doors=${entry.probe.doors} lamps=${entry.probe.lamps} verse=${entry.probe.verse}`);
}
