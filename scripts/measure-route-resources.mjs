/**
 * Route payload measurement for a real production build.
 *
 * Boots a headless Chromium against a running build, opens one route, and
 * records every resource the page downloaded plus the gzip size of each JS
 * chunk as it exists on disk in dist/public/assets. The gzip column is the
 * number that matters on Vercel (which compresses static assets); the decoded
 * column is what the browser has to parse.
 *
 * Usage:
 *   node scripts/measure-route-resources.mjs <route> [baseUrl] [outFile]
 *   node scripts/measure-route-resources.mjs /kids http://127.0.0.1:3000 artifacts/perf/kids-before.json
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const route = process.argv[2] ?? "/kids";
const base = process.argv[3] ?? "http://127.0.0.1:3000";
const outFile = process.argv[4];
const assetsDir = resolve(process.cwd(), "dist", "public", "assets");

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ lang: "ar" }));
  sessionStorage.setItem("yra-splash", "1");
});

const navigationStart = Date.now();
await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const elapsedMs = Date.now() - navigationStart;

const entries = await page.evaluate(() =>
  performance.getEntriesByType("resource").map((entry) => ({
    name: entry.name,
    initiatorType: entry.initiatorType,
    transferSize: entry.transferSize,
    encodedBodySize: entry.encodedBodySize,
    decodedBodySize: entry.decodedBodySize,
  })),
);

await browser.close();

const isScript = (name) => /\.m?js(\?|$)/.test(name);
const scripts = entries.filter((entry) => isScript(entry.name));
const chunkOf = (name) => {
  const file = name.split("/").pop();
  return file && file.includes("-") ? file : null;
};

let jsDecodedBytes = 0;
let jsGzipBytes = 0;
const chunks = [];
for (const entry of scripts) {
  const file = chunkOf(entry.name);
  let gzipBytes = null;
  let diskBytes = null;
  if (file) {
    try {
      const path = join(assetsDir, file);
      diskBytes = statSync(path).size;
      gzipBytes = gzipSync(readFileSync(path), { level: 9 }).length;
    } catch {
      // The chunk is not on disk (served from another origin or a worker).
    }
  }
  jsDecodedBytes += entry.decodedBodySize || 0;
  if (gzipBytes) jsGzipBytes += gzipBytes;
  chunks.push({
    file,
    url: entry.name,
    decodedBytes: entry.decodedBodySize || 0,
    diskBytes,
    gzipBytes,
  });
}

chunks.sort((a, b) => (b.gzipBytes ?? 0) - (a.gzipBytes ?? 0));

const report = {
  route,
  base,
  measuredAt: new Date().toISOString(),
  loadMs: elapsedMs,
  resourceCount: entries.length,
  scriptCount: scripts.length,
  jsDecodedBytes,
  jsGzipBytes,
  largestChunks: chunks.slice(0, 12),
  scripts: chunks,
};

if (outFile) {
  mkdirSync(dirname(resolve(outFile)), { recursive: true });
  writeFileSync(resolve(outFile), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(
  JSON.stringify(
    {
      route,
      loadMs: elapsedMs,
      resourceCount: report.resourceCount,
      scriptCount: report.scriptCount,
      jsDecodedBytes,
      jsGzipBytes,
      largestChunks: report.largestChunks.map((chunk) => ({
        file: chunk.file,
        gzipBytes: chunk.gzipBytes,
        decodedBytes: chunk.decodedBytes,
      })),
    },
    null,
    2,
  ),
);
