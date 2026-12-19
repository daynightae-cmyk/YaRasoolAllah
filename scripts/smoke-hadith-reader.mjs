/**
 * Real-browser evidence for the Hadith Collection Hall reader.
 *
 *   node scripts/smoke-hadith-reader.mjs [baseUrl]
 *
 * Proves the governed Bukhari samples open as a book, next/previous navigation
 * works, font size changes for real, notes are editable, and the mobile index
 * is reachable. Screenshots are written to artifacts/hadith-reader.
 */
/* global getComputedStyle */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = "artifacts/hadith-reader";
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
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "ar-EG" });
await context.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("yra-portal-seen-v1", "1");
  localStorage.setItem("preferred-language", "ar");
});

const errors = [];
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

try {
  await page.goto(`${BASE}/hadith`, { waitUntil: "domcontentloaded" });
  await page.locator('[class*="referenceStage"]').waitFor({ timeout: 60000 });
  // The collections gallery now lives inside the collapsed study drawer, so
  // the hall entry opens it first; the circular shelf labels its slots
  // "افتح <collection>" (the dedicated-hall wording predates the hub).
  await page.locator('button[aria-controls="hadith-study-drawer"]').click();
  await page.locator('[data-visual="hadith-collection-gallery"]').waitFor({ state: "visible" });
  await page.locator('[aria-label="افتح صحيح البخاري"]').click();
  await page.locator('[data-visual="hadith-collection-hall"]').waitFor();
  record("Bukhari collection opens as a dedicated hall", true);

  await page.getByRole("button", { name: /حديث 1/ }).first().click();
  await page.locator('[data-visual="hadith-reading-book"]').waitFor();
  record("the first governed sample opens in the book reader", true);

  const matn = page.locator('[data-page="matn"] p');
  const before = await matn.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
  await page.getByRole("button", { name: "تكبير الخط" }).click();
  const after = await matn.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
  record("font size control changes the real rendered matn", after === before + 1, `${before}px → ${after}px`);

  await page.getByRole("button", { name: "السجل التالي" }).click();
  await page.getByRole("heading", { name: /حديث رقم 13/ }).waitFor();
  record("next navigation opens the next governed Bukhari sample", true);

  await page.getByRole("button", { name: "ملاحظة" }).click();
  const note = page.getByRole("textbox", { name: "ملاحظة دراسية" });
  await note.fill("ملاحظة اختبار فعلية من متصفح Playwright");
  await page.getByRole("button", { name: "حفظ الملاحظة" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  record("the note editor accepts text and saves without a fake no-op", true);

  await page.screenshot({ path: `${OUT}/hadith-reader-1440-dark-rtl.png`, fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "فتح فهرس السجلات" });
  await menu.waitFor({ state: "visible" });
  await menu.click();
  record("mobile record index opens", await page.getByRole("button", { name: "إغلاق فهرس السجلات" }).getAttribute("aria-expanded") === "true");
  await page.getByRole("button", { name: /حديث 1/ }).first().click();
  record("mobile index closes after selecting a record", await page.getByRole("button", { name: "فتح فهرس السجلات" }).getAttribute("aria-expanded") === "false");
  await page.screenshot({ path: `${OUT}/hadith-reader-390-dark-rtl.png`, fullPage: true });

  record("no uncaught runtime errors or console errors", errors.length === 0, errors.join(" | "));
  const failed = results.filter((item) => !item.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. Evidence: ${OUT}`);
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ base: BASE, results, errors }, null, 2));
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
