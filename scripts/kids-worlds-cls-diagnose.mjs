/* global window */
/**
 * One-off CLS/long-task diagnostic for the kids seerah route (dev server).
 * Prints every layout-shift entry with its source node so the K1 evidence can
 * attribute the score honestly instead of guessing.
 */
import { chromium } from "playwright";

const BASE = process.env.KIDS_E2E_BASE || "http://127.0.0.1:3205";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ locale: "ar", viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.addInitScript(`
  window.__shifts = [];
  window.__longTasks = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      window.__shifts.push({
        value: entry.value,
        at: Math.round(entry.startTime),
        sources: (entry.sources || []).map((s) => ({
          node: s.node ? (s.node.nodeName + (s.node.className && typeof s.node.className === "string" ? "." + s.node.className.split(" ")[0] : "")) : null,
          from: s.previousRect ? [Math.round(s.previousRect.x), Math.round(s.previousRect.y), Math.round(s.previousRect.width), Math.round(s.previousRect.height)] : null,
          to: s.currentRect ? [Math.round(s.currentRect.x), Math.round(s.currentRect.y), Math.round(s.currentRect.width), Math.round(s.currentRect.height)] : null,
        })),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.__longTasks.push({ duration: Math.round(entry.duration), at: Math.round(entry.startTime) });
    }
  }).observe({ type: "longtask", buffered: true });
`);
await page.goto(`${BASE}/seerah-kids`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(9000);
const report = await page.evaluate(() => ({ shifts: window.__shifts, longTasks: window.__longTasks }));
console.log(JSON.stringify(report, null, 2));
await browser.close();
