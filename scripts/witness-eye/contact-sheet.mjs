/**
 * Builds contact sheets from the asset-audit screenshots (no source mutation).
 * Usage: node scripts/witness-eye/contact-sheet.mjs [view=a|b|c]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const OUT = "docs/evidence/witness-eye-20261216/asset-audit";
const view = process.argv[2] || "a";
const visual = JSON.parse(readFileSync(join(OUT, "visual.json"), "utf8"));
const entries = Object.values(visual.results).filter((e) => e.ok && e.shots?.length);
const PER_SHEET = 9;
const cols = 3;
const sheets = [];
for (let i = 0; i < entries.length; i += PER_SHEET) {
  const chunk = entries.slice(i, i + PER_SHEET);
  const cells = chunk
    .map(
      (e) => `<figure><img src="shots/${e.assetId}-${view}.png"><figcaption>${e.assetId} · ${e.filename}</figcaption></figure>`,
    )
    .join("\n");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#111;color:#fff;font:13px monospace}
    .grid{display:grid;grid-template-columns:repeat(${cols},330px);gap:6px;padding:8px;width:max-content}
    figure{margin:0;background:#222;padding:4px}
    img{width:330px;height:247px;display:block}
    figcaption{padding:3px 2px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:330px}
  </style></head><body><div class="grid">${cells}</div></body></html>`;
  const htmlPath = join(OUT, `contact-sheet-${view}-${Math.floor(i / PER_SHEET) + 1}.html`);
  writeFileSync(htmlPath, html, "utf8");
  sheets.push(htmlPath);
}
const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const htmlPath of sheets) {
  const page = await browser.newPage({ viewport: { width: 1016, height: 800 }, deviceScaleFactor: 1 });
  await page.goto("file:///" + join(process.cwd(), htmlPath).replace(/\\/g, "/"), { waitUntil: "load" });
  const outPng = htmlPath.replace(/\.html$/, ".png");
  await page.screenshot({ path: outPng, fullPage: true });
  console.log("wrote", outPng);
  await page.close();
}
await browser.close();
