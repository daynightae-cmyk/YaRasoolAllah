// One-off: re-measure the routes fixed after the sweep (sr-only h1 on the world
// layer) and patch the part JSON so the report reflects the post-fix reality.
import fs from "node:fs";
import { chromium } from "playwright";

const DIR = "artifacts/final-visual-review";
const targets = ["/seerah/world", "/seerah/universe", "/seerah/aws"];

const browser = await chromium.launch();
const fresh = new Map();
for (const vp of [{ width: 1440, height: 900, tag: "1440" }, { width: 390, height: 844, tag: "390" }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "ar-SA" });
  await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
  const page = await ctx.newPage();
  for (const route of targets) {
    await page.goto("http://127.0.0.1:3039" + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    let h1 = null;
    for (let i = 0; i < 12; i += 1) {
      await page.waitForTimeout(1000);
      h1 = await page.evaluate(() => document.querySelector("h1")?.textContent?.trim() ?? null);
      if (h1) break;
    }
    const rest = await page.evaluate(() => ({
      ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    fresh.set(`${vp.tag}|${route}`, { h1, ...rest });
    console.log(vp.tag, route, JSON.stringify({ h1, ...rest }));
  }
  await ctx.close();
}
await browser.close();

for (const f of ["part-1440-0.json", "part-390-0.json"]) {
  const p = `${DIR}/${f}`;
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const r of j.results) {
    const hit = fresh.get(`${r.vp}|${r.route}`);
    if (hit && !r.failed) {
      r.h1 = hit.h1;
      if (hit.ovf !== undefined) r.overflowX = hit.ovf;
      r.note = "re-measured after the sr-only h1 landed (lazy 3D chunk needs ~6-8 s)";
    }
  }
  fs.writeFileSync(p, JSON.stringify(j, null, 2));
}
console.log("patched");
