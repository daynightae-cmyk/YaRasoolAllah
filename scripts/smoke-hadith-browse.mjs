/**
 * Hadith browse-deck interaction smoke — proves the full-page composition
 * is genuinely interactive against the governed corpus shelf: the collection
 * tabs switch real collections, the books rail loads real books and records,
 * the saved filter answers with an honest empty state before any bookmark
 * exists, opening a record shows the edition matn in the reader, and the
 * study drawer keeps its development-sample honesty labels. No mock data,
 * no fake states, no deleted assertions — the legacy four-sample feed model
 * was superseded by the full-edition shelf, so the smoke follows the shelf.
 *
 *   node scripts/smoke-hadith-browse.mjs [baseUrl]
 *
 * Screenshots and the report land in artifacts/hadith-browse-smoke.
 */
/* global document, window */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = "artifacts/hadith-browse-smoke";
mkdirSync(OUT, { recursive: true });

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

async function waitForServer() {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Server did not become ready");
}

await waitForServer();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "ar-EG", colorScheme: "dark" });
await context.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("yra-portal-seen-v1", "1");
  localStorage.setItem("preferred-language", "ar");
  sessionStorage.setItem("yra-splash", "1");
});

const errors = [];
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

try {
  await page.goto(`${BASE}/hadith`, { waitUntil: "domcontentloaded" });

  // 1. The governed corpus shelf mounts with the real edition index.
  const shelf = page.locator('[data-visual="hadith-corpus-shelf"]');
  await shelf.waitFor({ timeout: 90000 });
  const tabs = page.locator('[role="tablist"][aria-label="مجموعات الحديث"] button[role="tab"]');
  const tabCount = await tabs.count();
  record("the corpus shelf mounts with real collection tabs", tabCount > 1, `${tabCount} tabs`);
  const firstTab = tabs.first();
  record(
    "the default collection is Sahih al-Bukhari",
    (await firstTab.getAttribute("aria-selected")) === "true" && (await firstTab.textContent())?.includes("صحيح البخاري") === true,
  );

  // 2. Switching a collection tab swaps the books rail and reloads records.
  const muslimTab = page.getByRole("tab", { name: /صحيح مسلم/ });
  await muslimTab.click();
  const muslimRail = page.locator('aside[aria-label="كتب صحيح مسلم"]');
  await muslimRail.waitFor({ timeout: 30000 });
  record("the Muslim tab swaps the books rail to its own books", true);
  const recordButtons = page.locator('[class*="recordList"] li button');
  await recordButtons.first().waitFor({ timeout: 60000 });
  const recordCount = await recordButtons.count();
  record("the selected book lists real governed records", recordCount > 0, `${recordCount} records`);

  // 3. The saved filter is honest: a fresh device has no bookmarks, so it
  //    answers with the real empty state instead of faking records.
  const savedFilter = page.getByRole("button", { name: /المحفوظة في هذا الكتاب/ });
  await savedFilter.click();
  await page.locator('[class*="recordList"] li', { hasText: "لا سجل مطابق في هذا الكتاب." }).waitFor({ timeout: 15000 });
  record("the saved filter answers with an honest empty state", (await savedFilter.getAttribute("aria-pressed")) === "true");
  await savedFilter.click();
  await recordButtons.first().waitFor({ timeout: 15000 });
  record("clearing the saved filter restores the record list", (await recordButtons.count()) > 0);

  // 4. Opening a record shows the edition matn in the reader, verbatim.
  const firstNumber = (await recordButtons.first().locator('[class*="recordNo"]').textContent())?.trim() ?? "";
  await recordButtons.first().click();
  const reader = page.locator('article[class*="reader"]');
  await reader.waitFor({ timeout: 15000 });
  const matn = reader.locator('[class*="_matn_"]');
  const matnText = (await matn.textContent())?.trim() ?? "";
  record(
    "opening a record shows the edition matn in the reader",
    matnText.length > 40 && (await reader.textContent())?.includes(`حديث ${firstNumber}`) === true,
    `hadith ${firstNumber} · ${matnText.length} chars`,
  );

  // 5. The study drawer keeps the development-sample honesty labels.
  await page.locator('button[aria-controls="hadith-study-drawer"]').click();
  const drawer = page.locator("#hadith-study-drawer");
  await drawer.waitFor({ state: "visible", timeout: 15000 });
  const drawerText = (await drawer.textContent()) ?? "";
  record(
    "the study drawer keeps its honesty labels",
    drawerText.includes("عينة تطوير") && drawerText.includes("السلسلة الكاملة غير متوفرة كبنية بيانات"),
  );

  await page.screenshot({ path: `${OUT}/hadith-browse-smoke.jpg`, type: "jpeg", quality: 86, fullPage: false });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  record("no horizontal overflow at 1440x1000", !overflow);
  record("no uncaught runtime errors or console errors", errors.length === 0, errors.join(" | "));

  const failed = results.filter((item) => !item.ok).length;
  writeFileSync(
    `${OUT}/hadith-browse-report.json`,
    JSON.stringify({ base: BASE, tabCount, recordCount, firstNumber, results, errors, overflow }, null, 2),
  );
  console.log(`\n${results.length - failed}/${results.length} checks passed. Evidence: ${OUT}`);
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}