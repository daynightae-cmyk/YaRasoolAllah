/**
 * Baseline capture for the «محراب النور» rebuild.
 *
 *   node scripts/capture-mihrab-baseline.mjs [baseUrl] [outDir]
 *
 * Screenshots the surfaces that the B01–B19 rebuild will replace so the
 * before/after evidence is real (master doc Ch. 9). Also records the real
 * network/console state for /quran-audio, which is the current audio surface.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/mihrab/baseline";
mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { name: "splash", path: "/", wait: 300 },
  { name: "home", path: "/", wait: 6500 },
  { name: "quran", path: "/quran", wait: 2500 },
  { name: "quran-audio", path: "/quran-audio", wait: 3500 },
  { name: "audio", path: "/audio", wait: 3500 },
  { name: "daily", path: "/daily", wait: 2500 },
  { name: "prayer-guide", path: "/prayer-guide", wait: 2500 },
];

const report = [];

const browser = await chromium.launch();
try {
  for (const viewport of [
    { name: "mobile", width: 390, height: 844 },
    { name: "desktop", width: 1366, height: 768 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      locale: "ar",
    });
    const page = await context.newPage();
    // Entrance ceremony is once per browser; suppress it for inner routes.
    // `addInitScript` is serialized and executed inside the browser page, so
    // the browser globals are annotated as `no-undef` for ESLint (Node config).
    await page.addInitScript(() => {
      /* eslint-disable no-undef */
      try {
        for (const key of [
          "yra-portal-seen-v1",
          "yra-entrance-seen",
          "yra-splash-seen",
          "yra-ceremony-seen",
          "yra-onboarding-seen",
        ]) {
          window.localStorage.setItem(key, "1");
        }
      } catch { /* ignore */ }
      /* eslint-enable no-undef */
    });
    for (const route of ROUTES) {
      const id = `${viewport.name}-${route.name}`;
      const start = Date.now();
      let status = null;
      const failed = [];
      const onResponse = (response) => {
        const url = response.url();
        if (response.status() >= 400 && url.startsWith(BASE)) failed.push(`${response.status()} ${url.replace(BASE, "")}`);
      };
      page.on("response", onResponse);
      try {
        const response = await page.goto(BASE + route.path, { waitUntil: "domcontentloaded", timeout: 45000 });
        status = response?.status() ?? null;
        // Wait for the ceremony dialog to leave before the timed capture;
        // a short fixed wait for the splash shot keeps the entry state real.
        if (route.name !== "splash") {
          await page
            .locator("[data-ceremony='splash']")
            .waitFor({ state: "detached", timeout: 12000 })
            .catch(() => {});
        }
        await page.waitForTimeout(route.wait);
        const file = join(OUT, `${id}.png`);
        await page.screenshot({ path: file, fullPage: false });
        const title = await page.title();
        const h1 = await page.locator("h1").first().textContent().catch(() => null);
        report.push({ id, path: route.path, status, title, h1: (h1 || "").trim().slice(0, 120), ms: Date.now() - start, failed });
      } catch (error) {
        report.push({ id, path: route.path, status, error: String(error), ms: Date.now() - start, failed });
      }
      page.off("response", onResponse);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
for (const row of report) {
  console.log(`${row.error ? "ERR" : row.status}  ${row.id}  ${row.ms}ms  h1=${row.h1 || "-"}  failed=${row.failed?.length || 0}`);
}
