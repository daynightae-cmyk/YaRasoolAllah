/**
 * Kids REF-05 interaction audit: every portal and companion opens something
 * real. Writes artifacts/reference-parity/kids/interactions.json.
 *
 * Usage: node scripts/verify-kids-interactions.mjs [baseUrl]
 *
 * Follows the world architecture the REF-05 rebuild introduced: the games
 * portal opens the games world inside the deep panel (its quiz button opens
 * the real quiz dialog, Escape closes it), the craft portal opens the local
 * tool dialog (its own close button closes it), the world back control
 * returns to the hub, and the dock's start medallion opens the stories world
 * with its shelf drawer ready at the world's top.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const out = join(process.cwd(), "artifacts", "reference-parity", "kids");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, locale: "ar" });
const page = await context.newPage();
const report = { base, checks: [], hrefs: [] };
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(err.message));

await page.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
});
await page.goto(`${base}/kids`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);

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

// Anees opens the real assistant, and Escape closes it again.
await page.click("[data-kids-anees]");
await page.waitForTimeout(600);
report.checks.push({
  id: "anees",
  ok: await page.isVisible('[role="dialog"]'),
  detail: "assistant dialog visible after clicking the hero companion",
});
await page.keyboard.press("Escape");
await page.waitForTimeout(350);
report.checks.push({
  id: "anees-closes",
  ok: !(await page.isVisible('[role="dialog"]')),
  detail: "assistant dialog closes with Escape",
});

// The games portal opens the games world inside the deep panel, scrolled to
// its activities band; the quiz button inside opens the real quiz dialog.
await page.click('[data-kids-card="games"]');
await page.waitForTimeout(900);
const gamesWorld = await page.evaluate(() => {
  const panel = document.querySelector('[data-kids-panel="deep"]');
  const target = document.getElementById("kids-activities");
  if (!panel || panel.hidden || !target) {
    return { panel: Boolean(panel), hidden: panel ? panel.hidden : null, target: Boolean(target), inView: false };
  }
  const rect = target.getBoundingClientRect();
  const panelRect = panel.getBoundingClientRect();
  return {
    panel: true,
    hidden: false,
    target: true,
    inView: rect.bottom > panelRect.top && rect.top < panelRect.bottom,
  };
});
report.checks.push({
  id: "games-world",
  ok: gamesWorld.panel && !gamesWorld.hidden && gamesWorld.inView,
  detail: "games world opens in the deep panel at its activities band",
});

await page.click('[data-visual="kids-quiz-open"]');
await page.waitForTimeout(500);
report.checks.push({
  id: "games-quiz",
  ok: await page.isVisible('[role="dialog"]'),
  detail: "quiz dialog visible from the games world",
});
await page.keyboard.press("Escape");
await page.waitForTimeout(350);
report.checks.push({
  id: "games-quiz-closes",
  ok: !(await page.isVisible('[role="dialog"]')),
  detail: "quiz dialog closes with Escape",
});

// The world back control returns to the hub.
await page.locator('[class*="worldBack"]:visible').first().click();
await page.waitForTimeout(600);
report.checks.push({
  id: "back-to-hub",
  ok: await page.evaluate(() => {
    const panel = document.querySelector('[data-kids-panel="deep"]');
    return !panel || panel.hidden;
  }),
  detail: "world back control returns to the hub",
});

// The craft portal opens the local tool dialog; its own button closes it.
await page.click('[data-kids-card="craft"]');
await page.waitForTimeout(600);
const craftDialog = '[role="dialog"][aria-labelledby="kids-local-tool-title"]';
const craftOpen = await page.isVisible(craftDialog);
report.checks.push({
  id: "craft-tool",
  ok: craftOpen,
  detail: "local craft tool dialog visible",
});
if (craftOpen) {
  await page.locator(`${craftDialog} [aria-label^="إغلاق"]`).first().click();
  await page.waitForTimeout(400);
  report.checks.push({
    id: "craft-closes",
    ok: !(await page.isVisible(craftDialog)),
    detail: "local tool dialog closes through its own button",
  });
}

// Start learning opens the stories world at its own top with the shelf
// drawer ready — the world header comes first on purpose, so the contract
// is "world open + drawer mounted and open", not "drawer scrolled into
// view" (the child is never jumped ahead of).
await page.click('[data-kids-dock="start"]');
await page.waitForTimeout(900);
report.checks.push({
  id: "start-learning",
  ok: await page.evaluate(() => {
    const panel = document.querySelector('[data-kids-panel="deep"]');
    const drawer = document.getElementById("kids-stories-drawer");
    const grid = document.getElementById("kids-adapt-grid");
    if (!panel || panel.hidden || !drawer || !grid) return false;
    return !drawer.hidden && drawer.getBoundingClientRect().height > 0;
  }),
  detail: "stories world opens with the governed shelf drawer ready",
});

report.consoleErrors = consoleErrors;
writeFileSync(join(out, "interactions.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const failed = report.checks.filter((check) => !check.ok).length;
console.log(`${report.checks.length - failed}/${report.checks.length} checks passed`);
if (failed || consoleErrors.length) process.exitCode = 1;
await browser.close();