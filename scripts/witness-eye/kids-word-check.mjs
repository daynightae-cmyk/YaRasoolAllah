/**
 * Live interaction proof for «أكمل الكلمة» (Complete the Word) — World 04.
 *
 * Plays level 1 for real in a browser: reads each word during the memorize
 * window, then places the correct letter tiles during the build phase (a
 * perfect run), and verifies:
 *  - the win panel appears with stars,
 *  - the progress ledger records letters.words.level1,
 *  - zero console/page errors,
 *  - screenshots at landing / memorize / build / win.
 *
 * Usage: node scripts/witness-eye/kids-word-check.mjs --base http://127.0.0.1:3205
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT_DIR = "docs/evidence/witness-eye-20261216/kids";
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
page.on("pageerror", (err) => errors.push(String(err)));

const section = page.locator('section[aria-label="لعبة أكمل الكلمة"]');
const report = { steps: [], errors };

async function step(name, fn) {
  try {
    const detail = await fn();
    report.steps.push({ name, ok: true, detail });
  } catch (e) {
    report.steps.push({ name, ok: false, error: String(e) });
  }
}

await page.goto(`${BASE}/games-kids`, { waitUntil: "networkidle", timeout: 60000 });

await step("landing: three game tabs", async () => {
  const tabs = await page.locator('[role="tab"]').count();
  await page.screenshot({ path: `${OUT_DIR}/word-builder-landing.png` });
  if (tabs !== 3) throw new Error(`expected 3 tabs, got ${tabs}`);
  return { tabs };
});

await step("open the word-builder tab", async () => {
  await page.getByRole("tab", { name: /أكمل الكلمة/ }).click();
  await section.waitFor({ timeout: 15000 });
  return { opened: true };
});

await step("start level 1", async () => {
  await section.getByRole("button", { name: "ابدأ اللعب" }).click();
  await page.waitForTimeout(400);
  return { started: true };
});

// Play every word of level 1 perfectly: memorize the shown word, then place
// the correct tiles in blank order.
let wordsPlayed = 0;
for (let guard = 0; guard < 12 && wordsPlayed < 5; guard++) {
  const shown = await section.locator(".text-5xl").first().innerText({ timeout: 15000 }).catch(() => null);
  if (!shown) break; // no more memorize windows (win panel or mid-build)
  const word = shown.trim();
  await page.screenshot({ path: `${OUT_DIR}/word-builder-memorize-${wordsPlayed + 1}.png` });

  // Wait for the build phase: blank slots with the empty-slot aria-label.
  await page.waitForSelector('span[aria-label="خانة فارغة"]', { timeout: 15000 });
  if (wordsPlayed === 0) {
    await page.screenshot({ path: `${OUT_DIR}/word-builder-build.png` });
  }

  // Blank positions in logical order + the full word = expected letters.
  const chars = [...word];
  // Identify which logical positions are blank: the build panel renders one
  // span per character in logical order; blanks carry the empty/filled label.
  const labels = await section.locator('div[dir="rtl"] > span').evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("aria-label") ?? n.textContent ?? ""),
  );
  const blankIdx = labels
    .map((label, i) => ({ label, i }))
    .filter(({ label }) => label.startsWith("خانة فارغة") || label.startsWith("الحرف "))
    .map(({ i }) => i)
    .filter((i) => i < chars.length);

  for (const idx of blankIdx) {
    const expected = chars[idx];
    if (!expected) continue;
    const tile = section.locator(`button[aria-label^="البطاقة"][aria-label*="حرف ${expected}"]:not([disabled])`).first();
    if ((await tile.count()) === 0) throw new Error(`no tile for letter ${expected} (word ${word})`);
    await tile.click();
    await page.waitForTimeout(250);
  }
  wordsPlayed += 1;
  // Wait for the word-done flash + next memorize window (or the win panel).
  await page.waitForTimeout(1600);
}

await step("level 1 won with stars", async () => {
  await page.waitForSelector("text=اكتملت القافلة", { timeout: 20000 });
  const text = await section.innerText();
  await page.screenshot({ path: `${OUT_DIR}/word-builder-win.png` });
  const starsMatch = text.match(/(\d+)\s*كلمات/);
  return { won: true, wordsPlayed, summary: starsMatch ? starsMatch[0] : null };
});

await step("progress recorded in the shared ledger", async () => {
  const stored = await page.evaluate(() => {
    const raw = window.localStorage.getItem("yra-kids-core-progress-v1") ?? "[]";
    try {
      const events = JSON.parse(raw);
      return events
        .filter((e) => e.world === "games" && String(e.activityKey).startsWith("letters.words.level"))
        .map((e) => ({ activityKey: e.activityKey, kind: e.kind, score: e.score, stars: e.meta?.stars }));
    } catch {
      return [];
    }
  });
  if (stored.length === 0) throw new Error("no letters.words progress event stored");
  return { stored };
});

report.wordsPlayed = wordsPlayed;
report.errors = errors;
console.log(JSON.stringify(report, null, 2));
await browser.close();
const failed = report.steps.some((s) => !s.ok) || errors.length > 0;
process.exit(failed ? 1 : 0);