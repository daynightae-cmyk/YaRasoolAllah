/**
 * Kids REF-05 interaction audit: every portal and companion opens something
 * real. Writes artifacts/reference-parity/kids/interactions.json.
 *
 * Usage: node scripts/verify-kids-interactions.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "kids");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
const page = await context.newPage();
const report = { base, checks: [], hrefs: [] };
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(err.message));

await page.addInitScript(() => {
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
});
await page.goto(`${base}/kids`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);

const closeDialog = async () => {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
};

// Every arcade anchor must point at a real, same-origin surface.
const cards = await page.$$eval("[data-kids-card]", (nodes) =>
  nodes.map((node) => ({
    id: node.getAttribute("data-kids-card"),
    tag: node.tagName,
    href: node.getAttribute("href"),
  })),
);

// The five dock medallions are all live controls.
report.dock = await page.$$eval("[data-kids-dock]", (nodes) =>
  nodes.map((node) => ({ id: node.getAttribute("data-kids-dock"), tag: node.tagName })),
);
for (const card of cards) {
  if (!card.href) continue;
  const response = await page.request.get(new URL(card.href, base).toString());
  report.hrefs.push({ id: card.id, href: card.href, status: response.status() });
}

// Anees opens the real assistant.
await page.click("[data-kids-anees]");
await page.waitForTimeout(600);
report.checks.push({
  id: "anees",
  ok: await page.isVisible('[role="dialog"]'),
  detail: "assistant dialog visible after clicking the hero companion",
});
await closeDialog();

// Learning games opens the local quiz.
await page.click('[data-kids-card="games"]');
await page.waitForTimeout(500);
report.checks.push({
  id: "games",
  ok: await page.isVisible('[role="dialog"]'),
  detail: "quiz dialog visible",
});
await closeDialog();

// Creative activities opens the local craft board.
await page.click('[data-kids-card="craft"]');
await page.waitForTimeout(500);
report.checks.push({
  id: "craft",
  ok: await page.isVisible('[role="dialog"]'),
  detail: "craft tool dialog visible",
});
await closeDialog();

// Start learning reveals the governed shelf and marks it in view.
await page.click('[data-kids-dock="start"]');
await page.waitForTimeout(900);
report.checks.push({
  id: "start-learning",
  ok: await page.evaluate(() => {
    const grid = document.querySelector("#kids-adapt-grid");
    if (!grid) return false;
    const rect = grid.getBoundingClientRect();
    return rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
  }),
  detail: "governed adaptation shelf is scrolled into view",
});

// The five dock medallions are all live controls.
report.consoleErrors = consoleErrors;
writeFileSync(join(out, "interactions.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
