import { chromium } from "playwright";
const browser = await chromium.launch();
for (const [w,h] of [[1440,900],[1920,1080],[390,844],[360,800]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1","1"); sessionStorage.setItem("yra-splash","1"); sessionStorage.setItem("yra-door3d-v2-seen-home","1"); } catch {} });
  await page.goto("http://127.0.0.1:3200/?door=0", { waitUntil: "networkidle" });
  await page.waitForSelector('[data-visual="home-gateway"]');
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => {
    const h1 = document.querySelector("#home-hero-title");
    const disc = document.querySelector('[data-visual="home-discover"]');
    const cards = [...disc.querySelectorAll('a[class*="discoverCard"]')].map(a => { const r=a.getBoundingClientRect(); return { x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height) }; });
    const grid = disc.querySelector('[class*="discoverGrid"]');
    const pageEl = document.querySelector('[data-home-page="1"]');
    const ws = document.querySelector('[data-home-workspace="1"]');
    return {
      h1: h1 ? getComputedStyle(h1).fontSize : null,
      gridCols: grid ? getComputedStyle(grid).gridTemplateColumns : null,
      cards, pageBottom: Math.round(pageEl.getBoundingClientRect().bottom), wsBottom: Math.round(ws.getBoundingClientRect().bottom),
      discH: Math.round(disc.getBoundingClientRect().height),
    };
  });
  console.log(w+"x"+h, JSON.stringify(info));
  await page.close();
}
await browser.close();
