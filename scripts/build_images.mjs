import { chromium } from "file:///K:/Knoux%20Projects/YaRasoolAllah/Base/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = "K:/Knoux Projects/YaRasoolAllah/Base";
const REF = "K:/Knoux Projects/YaRasoolAllah/YRA_ULTIMATE_MULTIPLATFORM_PACK/YRA_REFERENCE_PACK";
const PACK = "D:/Temp/opencode/yra-audit/pack";
const IMGDIR = path.join(PACK, "IMAGE_NETWORK");
const SHEETS = path.join(IMGDIR, "contact_sheets");
const TMP = "D:/Temp/opencode/yra-audit/contact";
fs.mkdirSync(SHEETS, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const IMG_RE = /\.(png|jpe?g|webp|svg|avif|gif)$/i;
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (IMG_RE.test(e.name)) out.push(f.replace(/\\/g, "/"));
  }
  return out;
}

// ---------- code reference index ----------
const codeFiles = [];
function walkCode(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walkCode(f);
    else if (/\.(ts|tsx|css|json|mjs|js)$/i.test(e.name)) codeFiles.push(f.replace(/\\/g, "/"));
  }
}
walkCode(path.join(REPO, "client/src"));
walkCode(path.join(REPO, "server"));
const codeText = new Map();
for (const f of codeFiles) { try { codeText.set(f, fs.readFileSync(f, "utf8")); } catch {} }
function findRefs(relPath, basename) {
  const hits = [];
  for (const [f, text] of codeText) {
    if (text.includes(basename) || text.includes(relPath)) {
      const lines = text.split(/\r?\n/);
      const ln = lines.findIndex((l) => l.includes(basename) || l.includes(relPath));
      hits.push({ file: f.replace(REPO + "/", ""), line: ln >= 0 ? ln + 1 : null, snippet: ln >= 0 ? lines[ln].trim().slice(0, 100) : "" });
    }
  }
  return hits;
}

// ---------- collect images ----------
const rows = [];
const runtime = walk(path.join(REPO, "client/public")).sort();
for (const f of runtime) {
  const rel = f.replace(path.join(REPO, "client/public").replace(/\\/g, "/") + "/", "");
  const folder = path.dirname(rel).replace(/\\/g, "/");
  const basename = path.basename(f);
  const refs = findRefs(rel, basename);
  rows.push({ group: "runtime", folder: folder === "." ? "(root)" : folder, file: basename, rel, abs: f, ext: path.extname(f).slice(1).toLowerCase(), bytes: fs.statSync(f).size, refs });
}
const refFiles = walk(REF).sort();
for (const f of refFiles) {
  const rel = f.replace(REF + "/", "");
  const folder = path.dirname(rel) === "." ? "(root)" : path.dirname(rel);
  rows.push({ group: "reference_pack", folder, file: path.basename(f), rel, abs: f, ext: path.extname(f).slice(1).toLowerCase(), bytes: fs.statSync(f).size, refs: [] });
}
const histSets = [
  ["historical", "visual-golden-old", walk(path.join(REPO, "artifacts/visual-golden"))],
  ["historical", "owner-review-2026-12-22", walk(path.join(REPO, "docs/mihrab-delivery/owner-review-2026-12-22/screenshots"))],
  ["historical", "kids-joyful-v2", walk(path.join(REPO, "artifacts/kids-joyful-v2"))],
  ["historical", "seerah-universe-p02", walk(path.join(REPO, "artifacts/seerah-universe-p02"))],
  ["historical", "mihrab-baseline", walk(path.join(REPO, "artifacts/mihrab/baseline"))],
  ["historical", "mihrab-p4b-dome-splash", walk(path.join(REPO, "artifacts/mihrab/p4b-dome-splash"))],
  ["historical", "mihrab-p5", walk(path.join(REPO, "artifacts/mihrab/p5"))],
];
for (const [group, folder, files] of histSets) {
  for (const f of files.slice(0, 40)) {
    rows.push({ group, folder, file: path.basename(f), rel: f.replace(REPO + "/", ""), abs: f, ext: path.extname(f).slice(1).toLowerCase(), bytes: fs.statSync(f).size, refs: [] });
  }
}

// ---------- dimensions via browser ----------
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const dimHtml = `<!doctype html><meta charset="utf-8"><body>${rows.map((r, i) => `<img id="i${i}" src="${pathToFileURL(r.abs).href}">`).join("")}</body>`;
const dimFile = path.join(TMP, "dims.html");
fs.writeFileSync(dimFile, dimHtml);
await page.goto(pathToFileURL(dimFile).href, { waitUntil: "load", timeout: 120000 });
await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 120000 }).catch(() => {});
const dims = await page.evaluate(() => [...document.images].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight })));
await page.close();
rows.forEach((r, i) => { r.width = dims[i]?.w ?? 0; r.height = dims[i]?.h ?? 0; });

// ---------- contact sheets ----------
async function makeSheet(items, title, file, cols, cellH) {
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>
    body{margin:0;background:#07110f;color:#f5edd8;font-family:"Segoe UI",Tahoma,sans-serif;padding:22px 26px}
    h2{margin:0 0 12px;font-size:20px;color:#e8c547;font-weight:700}
    .meta{font-size:12px;color:#9fb3a9;margin-bottom:14px}
    .grid{display:grid;grid-template-columns:repeat(${cols},1fr);gap:12px}
    .cell{background:#0d1e1b;border:1px solid rgba(232,197,71,.25);border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
    .thumb{height:${cellH}px;background:#050b0a;display:flex;align-items:center;justify-content:center;overflow:hidden}
    .thumb img{max-width:100%;max-height:100%;object-fit:contain}
    .cap{padding:6px 8px;font-size:10.5px;line-height:1.45;color:#dfe9e4;direction:ltr;text-align:left;word-break:break-all}
    .cap b{color:#ffd98a;font-weight:600}
    .cap span{color:#8fa3a0}
  </style></head><body><h2>${title}</h2><div class="meta">${items.length} images · generated 2026-12-24 · YaRasoolAllah historical audit</div><div class="grid">
  ${items.map((r) => `<div class="cell"><div class="thumb"><img src="${pathToFileURL(r.abs).href}"></div><div class="cap"><b>${r.file}</b><br><span>${r.folder} · ${r.width}×${r.height} · ${Math.round(r.bytes / 1024)}KB${r.refs ? " · refs:" + r.refs.length : ""}</span></div></div>`).join("")}
  </div></body></html>`;
  const f = path.join(TMP, file + ".html");
  fs.writeFileSync(f, html);
  const p = await browser.newPage({ viewport: { width: 1680, height: 1100 } });
  await p.goto(pathToFileURL(f).href, { waitUntil: "load", timeout: 120000 });
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(SHEETS, file + ".png"), fullPage: true, timeout: 120000 });
  await p.close();
}

const rt = rows.filter((r) => r.group === "runtime");
const rf = rows.filter((r) => r.group === "reference_pack");
const hs = rows.filter((r) => r.group === "historical");
let n = 0; const sheets = [];
for (let i = 0; i < rt.length; i += 36) {
  n++; const name = `sheet-runtime-${String(n).padStart(2, "0")}`;
  const chunk = rt.slice(i, i + 36);
  await makeSheet(chunk, `Runtime images — client/public (${i + 1}–${i + chunk.length} of ${rt.length})`, name, 6, 132);
  sheets.push({ name: name + ".png", group: "runtime", count: chunk.length, from: i + 1, to: i + chunk.length });
  console.log("SHEET", name, chunk.length);
}
let m = 0;
for (let i = 0; i < rf.length; i += 20) {
  m++; const name = `sheet-reference-${String(m).padStart(2, "0")}`;
  const chunk = rf.slice(i, i + 20);
  await makeSheet(chunk, `YRA_REFERENCE_PACK — approved reference designs (${i + 1}–${i + chunk.length} of ${rf.length})`, name, 4, 190);
  sheets.push({ name: name + ".png", group: "reference_pack", count: chunk.length, from: i + 1, to: i + chunk.length });
  console.log("SHEET", name, chunk.length);
}
let k = 0;
for (let i = 0; i < hs.length; i += 36) {
  k++; const name = `sheet-historical-${String(k).padStart(2, "0")}`;
  const chunk = hs.slice(i, i + 36);
  await makeSheet(chunk, `Historical artifacts & owner-review screenshots (${i + 1}–${i + chunk.length} of ${hs.length})`, name, 6, 140);
  sheets.push({ name: name + ".png", group: "historical", count: chunk.length, from: i + 1, to: i + chunk.length });
  console.log("SHEET", name, chunk.length);
}
await browser.close();

// ---------- CSV ----------
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = ["group,folder,file,rel_path,abs_path,ext,bytes,width,height,code_ref_count,code_ref_files,sample_refs"];
for (const r of rows) {
  csv.push([r.group, r.folder, r.file, r.rel, r.abs, r.ext, r.bytes, r.width, r.height, r.refs.length, r.refs.map((x) => x.file).join(" | "), r.refs.slice(0, 3).map((x) => `${x.file}:${x.line}`).join(" | ")].map(esc).join(","));
}
fs.writeFileSync(path.join(IMGDIR, "images.csv"), "\ufeff" + csv.join("\r\n"), "utf8");

// ---------- summary ----------
const byFolder = {};
for (const r of rows) { const key = `${r.group}/${r.folder}`; byFolder[key] = byFolder[key] || { count: 0, bytes: 0 }; byFolder[key].count++; byFolder[key].bytes += r.bytes; }
const summary = {
  generatedAt: new Date().toISOString(),
  counts: { runtime: rt.length, reference_pack: rf.length, historical: hs.length, total: rows.length },
  bytes: { runtime: rt.reduce((s, r) => s + r.bytes, 0), reference_pack: rf.reduce((s, r) => s + r.bytes, 0), historical: hs.reduce((s, r) => s + r.bytes, 0) },
  byFolder,
  runtimeUnreferenced: rt.filter((r) => r.refs.length === 0).map((r) => ({ rel: r.rel, bytes: r.bytes, width: r.width, height: r.height })),
  runtimeTop: rt.slice().sort((a, b) => b.bytes - a.bytes).slice(0, 15).map((r) => ({ rel: r.rel, bytes: r.bytes, width: r.width, height: r.height, refs: r.refs.length })),
  runtimeBrokenDims: rt.filter((r) => !r.width || !r.height).map((r) => r.rel),
  refpackSizes: rf.map((r) => ({ folder: r.folder, file: r.file, w: r.width, h: r.height, kb: Math.round(r.bytes / 1024) })),
  sheets,
};
fs.writeFileSync(path.join(IMGDIR, "images-summary.json"), JSON.stringify(summary, null, 2));
console.log("DONE-IMAGES", JSON.stringify(summary.counts), "sheets=", sheets.length, "unref=", summary.runtimeUnreferenced.length, "broken=", summary.runtimeBrokenDims.length);
