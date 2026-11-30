import { chromium } from "playwright";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import crypto from "node:crypto";

const dir = process.argv[2];
const outDir = process.argv[3];
const perSheet = 10;
const cols = 2;

const files = readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort();
const seen = new Map();
const unique = [];
for (const f of files) {
  const buf = readFileSync(join(dir, f));
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  if (seen.has(sha)) continue;
  seen.set(sha, f);
  unique.push({ file: f, sha });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

for (let s = 0; s * perSheet < unique.length; s += 1) {
  const chunk = unique.slice(s * perSheet, (s + 1) * perSheet);
  const cells = chunk
    .map((u, i) => {
      const idx = s * perSheet + i + 1;
      const src = pathToFileURL(join(dir, u.file)).href;
      return `<figure><img src="${src}"><figcaption><b>#${idx}</b> ${u.file.replace(/ChatGPT Image /, "").replace(/\.png$/, "")}</figcaption></figure>`;
    })
    .join("\n");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#111;font-family:Segoe UI,system-ui,sans-serif;padding:16px}
    .grid{display:grid;grid-template-columns:repeat(${cols},1fr);gap:14px}
    figure{margin:0;background:#1b1b1b;border:1px solid #333;border-radius:8px;overflow:hidden}
    img{display:block;width:100%;height:auto}
    figcaption{color:#eee;font-size:17px;padding:8px 10px;letter-spacing:.2px}
  </style></head><body><div class="grid">${cells}</div></body></html>`;
  const htmlPath = join(outDir, `sheet-${s + 1}.html`);
  writeFileSync(htmlPath, html);
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(outDir, `sheet-${s + 1}.png`), fullPage: true });
  console.log(`sheet-${s + 1}.png: ${chunk.length} images`);
}

await browser.close();
console.log(`unique images: ${unique.length}`);
writeFileSync(join(outDir, "unique-index.json"), JSON.stringify(unique, null, 2));
