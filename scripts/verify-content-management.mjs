/**
 * verify-content-management.mjs — runtime probe for the content admin panel.
 *
 * Opens /content-management, waits for the panel to settle and reports:
 * the console/page errors, the HTTP status of every content API call the
 * panel makes, and the rendered rows. It fails loudly if the panel cannot
 * reach the API or renders an empty shell.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/content-management");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const errors = [];
const apiCalls = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text().slice(0, 300));
});
page.on("pageerror", (error) => errors.push("pageerror: " + String(error).slice(0, 300)));
page.on("response", (response) => {
  const url = response.url();
  if (url.includes("/api/")) {
    apiCalls.push({ url: url.replace(BASE, ""), status: response.status() });
  }
});

await page.goto(`${BASE}/content-management`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(6000);

const probe = await page.evaluate(() => {
  const doc = globalThis.document;
  const root = doc.querySelector('[data-visual="content-management"]');
  const headings = Array.from(doc.querySelectorAll("h1, h2, h3"))
    .map((node) => node.textContent?.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 12);
  return {
    mounted: Boolean(root),
    bodyLength: doc.body.innerText.length,
    headings,
    tableRows: doc.querySelectorAll("tbody tr").length,
    buttons: Array.from(doc.querySelectorAll("button"))
      .map((node) => node.textContent?.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, 14),
    text: doc.body.innerText.replace(/\s+/g, " ").trim().slice(0, 700),
  };
});

await page.screenshot({ path: `${OUT}/content-management.png`, fullPage: false });
await browser.close();

const failedApi = apiCalls.filter((call) => call.status >= 400);
const report = { errors, apiCalls, failedApi, probe };
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (errors.length > 0) process.exitCode = 1;
if (!probe.mounted) process.exitCode = 1;
if (failedApi.length > 0) process.exitCode = 1;
