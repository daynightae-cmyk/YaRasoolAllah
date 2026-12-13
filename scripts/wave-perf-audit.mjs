import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3300";
const outDir = "artifacts/wave-20261213/perf";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const results = [];
for (const [width, height] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: "dark" });
  await context.addInitScript(() => {
    localStorage.setItem("yra-portal-seen-v1", "1");
    sessionStorage.setItem("yra-splash", "1");
  });
  const page = await context.newPage();
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const vitals = await page.evaluate(async () => {
    const lcp = await new Promise((resolve) => {
      let value = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) value = entry.startTime;
      });
      try { observer.observe({ type: "largest-contentful-paint", buffered: true }); } catch { resolve(null); }
      setTimeout(() => { observer.disconnect(); resolve(value || null); }, 2500);
    });
    const cls = await new Promise((resolve) => {
      let value = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) value += entry.value;
      });
      try { observer.observe({ type: "layout-shift", buffered: true }); } catch { resolve(null); }
      setTimeout(() => { observer.disconnect(); resolve(value); }, 2500);
    });
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const js = resources.filter((entry) => /\.js(\?|$)/.test(entry.name));
    return {
      ttfbMs: nav ? Math.round(nav.responseStart) : null,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      lcpMs: lcp ? Math.round(lcp) : null,
      cls: cls == null ? null : Math.round(cls * 1000) / 1000,
      jsTransferKB: Math.round(js.reduce((sum, entry) => sum + (entry.transferSize || 0), 0) / 1024),
      jsDecodedKB: Math.round(js.reduce((sum, entry) => sum + (entry.decodedBodySize || 0), 0) / 1024),
      resourceCount: resources.length,
    };
  });
  results.push({ viewport: `${width}x${height}`, ...vitals });
  await context.close();
}
await browser.close();
const payload = { capturedAt: new Date().toISOString(), origin: base, results };
writeFileSync(`${outDir}/web-vitals.json`, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
