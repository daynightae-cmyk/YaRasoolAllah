// Final visual review sweep — every public static route at a given viewport.
// Usage: node scripts/visual-review.mjs [--vp=1440|390] [--start=N] [--end=M]
// Writes: artifacts/final-visual-review/part-<vp>-<start>.json + screenshots
// (result rows are appended to the part file after every route, so a long
//  sweep is never lost if the shell is interrupted).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : fallback;
};
const BASE = (process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null) || "http://127.0.0.1:3039";
const OUT = path.join(process.cwd(), "artifacts", "final-visual-review");
fs.mkdirSync(OUT, { recursive: true });

// ---- routes: parse App.tsx, skip dynamic / admin / redirects ----
const app = fs.readFileSync(path.join(process.cwd(), "client/src/App.tsx"), "utf8");
const routeBlocks = [...app.matchAll(/<Route\s+path="([^"]+)"[^>]*>([\s\S]*?)<\/Route>/g)].map((m) => ({
  path: m[1],
  body: m[2],
}));
const ADMIN = new Set(["/dashboard", "/content-management", "/media-review"]);
const routes = routeBlocks
  .filter((r) => !r.path.includes(":") && !ADMIN.has(r.path) && !/<Redirect\b/.test(r.body))
  .map((r) => r.path);
const ordered = ["/", ...routes.filter((r) => r !== "/")];

const ALL_VP = [
  { width: 1440, height: 900, tag: "1440" },
  { width: 390, height: 844, tag: "390" },
];
const vpTag = arg("vp", null);
const VIEWPORTS = vpTag ? ALL_VP.filter((v) => v.tag === vpTag) : ALL_VP;
const start = Number(arg("start", "0"));
const end = Number(arg("end", String(ordered.length)));
const slice = ordered.slice(start, end);

const slug = (p) => (p === "/" ? "home" : p.replace(/^\//, "").replace(/\//g, "_"));
const partFile = path.join(OUT, `part-${vpTag || "all"}-${start}.json`);
const part = fs.existsSync(partFile) ? JSON.parse(fs.readFileSync(partFile, "utf8")) : { base: BASE, at: new Date().toISOString(), results: [] };
const savePart = () => fs.writeFileSync(partFile, JSON.stringify(part, null, 2));

const browser = await chromium.launch();

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: "ar-SA",
    reducedMotion: "no-preference",
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("yra-portal-seen-v1", "1");
      localStorage.setItem("institution-welcome-seen", "true");
      sessionStorage.setItem("yra-splash", "1");
    } catch {}
  });
  const page = await ctx.newPage();

  for (const route of slice) {
    // Skip routes already measured in this part file (resume support).
    if (part.results.some((r) => r.route === route && r.vp === vp.tag)) continue;
    const consoleErrors = [];
    const pageErrors = [];
    const onConsole = (msg) => {
      if (msg.type() === "error") {
        const t = msg.text().slice(0, 240);
        consoleErrors.push(t);
      }
    };
    const onPageError = (e) => pageErrors.push(String(e).slice(0, 240));
    page.on("console", onConsole);
    page.on("pageerror", onPageError);
    const t0 = Date.now();
    let httpStatus = null;
    try {
      const resp = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
      httpStatus = resp ? resp.status() : null;
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1200);
      const metrics = await page.evaluate(() => {
        const de = document.documentElement;
        const main = document.querySelector("main");
        const imgs = [...document.images];
        // An <img> with no src (lazy / visibility-gated) reports complete=true
        // and naturalWidth=0 in Chromium; only a requested image can be broken.
        const broken = imgs
          .filter((i) => (i.currentSrc || i.getAttribute("src")) && i.complete && i.naturalWidth === 0)
          .map((i) => i.currentSrc.slice(0, 120));
        const h1 = document.querySelector("h1")?.textContent?.trim().slice(0, 60) ?? null;
        const scroller = de.scrollHeight > window.innerHeight + 4 ? "window" : main && main.scrollHeight > main.clientHeight + 4 ? "main" : "none";
        const shell = document.querySelector(".vg-shell, [class*='shell']");
        const bg = shell ? getComputedStyle(shell).backgroundColor : getComputedStyle(document.body).backgroundColor;
        return {
          title: document.title.slice(0, 80),
          h1,
          overflowX: de.scrollWidth - de.clientWidth,
          mainOverflowX: main ? main.scrollWidth - main.clientWidth : 0,
          docHeight: de.scrollHeight,
          mainScrollable: main ? main.scrollHeight > main.clientHeight + 4 : false,
          scroller,
          images: imgs.length,
          brokenImages: broken.slice(0, 8),
          brokenCount: broken.length,
          shellBg: bg,
          canScroll: main ? main.scrollHeight > main.clientHeight + 4 : de.scrollHeight > window.innerHeight + 4,
        };
      });
      const target = path.join(OUT, `${slug(route)}-${vp.tag}.png`);
      let shot = "ok";
      try {
        await page.screenshot({ path: target, timeout: 20000 });
      } catch {
        shot = "timeout";
      }
      part.results.push({
        route,
        vp: vp.tag,
        httpStatus,
        ms: Date.now() - t0,
        shot,
        consoleErrors: consoleErrors.slice(0, 6),
        pageErrors: pageErrors.slice(0, 6),
        ...metrics,
      });
      console.log(
        `${vp.tag} ${route} status=${httpStatus} ovfX=${metrics.overflowX}/${metrics.mainOverflowX} broken=${metrics.brokenCount} err=${consoleErrors.length + pageErrors.length} shot=${shot} h1=${metrics.h1 ? "yes" : "NO"}`,
      );
    } catch (e) {
      part.results.push({ route, vp: vp.tag, failed: String(e).slice(0, 240) });
      console.log(`${vp.tag} ${route} FAILED: ${String(e).slice(0, 120)}`);
    }
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    savePart();
  }
  await ctx.close();
}

await browser.close();
savePart();
console.log(`part ${vpTag || "all"} ${start}..${end} done -> ${partFile}`);
