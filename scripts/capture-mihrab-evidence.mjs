/**
 * Reusable Playwright evidence capture for the «محراب النور» restructuring.
 * Captures authentic rendered screenshots at declared viewports (reduced
 * motion configurable) into docs/mihrab-delivery/evidence/<batch>/.
 *
 * Usage:
 *   MITHRAB_BATCH=01-splash node scripts/capture-mihrab-evidence.mjs
 *   MITHRAB_CASES=splash-star node scripts/capture-mihrab-evidence.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const base = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3039";
const batch = process.env.MIHRAB_BATCH ?? "evidence";
const outDir = resolve("docs/mihrab-delivery/evidence", batch);
const chromePath =
  process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const only = process.env.MITHRAB_CASES ? new RegExp(process.env.MITHRAB_CASES, "i") : null;

/**
 * `splash` cases replay the entrance ceremony and sample it at real animation
 * timestamps. `page` cases wait for the app to mount (skipping the ceremony).
 */
const cases = [
  { name: "splash-390-night", path: "/?ceremony=1", width: 390, height: 844, at: 250, reduced: "no-preference" },
  { name: "splash-390-light", path: "/?ceremony=1", width: 390, height: 844, at: 900, reduced: "no-preference" },
  { name: "splash-390-star", path: "/?ceremony=1", width: 390, height: 844, at: 1900, reduced: "no-preference" },
  { name: "splash-390-khatam", path: "/?ceremony=1", width: 390, height: 844, at: 2150, reduced: "no-preference" },
  { name: "splash-390-dawn", path: "/?ceremony=1", width: 390, height: 844, at: 2350, reduced: "no-preference" },
  { name: "splash-1440-star", path: "/?ceremony=1", width: 1440, height: 1000, at: 1900, reduced: "no-preference" },
  { name: "splash-390-reduced", path: "/?ceremony=1", width: 390, height: 844, at: 250, reduced: "reduce" },
  { name: "home-390", path: "/?ceremony=0", width: 390, height: 844, wait: "main h1" },
  { name: "home-1440", path: "/?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "kids-library-390", path: "/kids/library?ceremony=0", width: 390, height: 844, wait: "main h1" },
  { name: "kids-library-1440", path: "/kids/library?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "quran-1440", path: "/quran?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "hadith-1440", path: "/hadith?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "daily-1440", path: "/daily?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "audio-1440", path: "/audio?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "atlas-1440", path: "/atlas?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "library-1440", path: "/library?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
  { name: "sources-1440", path: "/sources?ceremony=0", width: 1440, height: 1000, wait: "main h1" },
];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const report = [];
try {
  for (const item of cases) {
    if (only && !only.test(item.name)) continue;
    const context = await browser.newContext({
      viewport: { width: item.width, height: item.height },
      reducedMotion: item.reduced ?? "reduce",
      locale: "ar",
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base + item.path, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (item.wait) {
      await page.waitForSelector(item.wait, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(600);
    } else if (item.at != null) {
      // The ceremony mounts only after real boot completes, so measure phase
      // timestamps from the splash's own mount, not from navigation.
      await page.waitForSelector('[data-ceremony="splash"]', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(Math.max(0, item.at));
    }
    const file = join(outDir, `${item.name}.png`);
    await page.screenshot({ path: file });
    const present = await page.locator('[data-ceremony="splash"]').count();
    report.push({
      name: item.name,
      path: item.path,
      viewport: `${item.width}x${item.height}`,
      reducedMotion: item.reduced ?? "reduce",
      splashPresentAtCapture: present > 0,
      runtimeErrors: errors,
      file,
    });
    console.log(`${item.name}: ${errors.length ? "ERROR " + errors.join("; ") : "ok"} (splash=${present > 0})`);
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(join(outDir, "report.json"), `${JSON.stringify({ base, batch, cases: report }, null, 2)}\n`);
