import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
mkdirSync("artifacts/home-workspace-20261213/crops", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1","1"); sessionStorage.setItem("yra-splash","1"); sessionStorage.setItem("yra-door3d-v2-seen-home","1"); } catch {} });
await page.goto("http://127.0.0.1:3200/?door=0", { waitUntil: "networkidle" });
await page.waitForSelector('[data-visual="home-discover"]');
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const disc = document.querySelector('[data-visual="home-discover"]');
  const rail = disc.querySelector('nav[aria-label="وصول سريع"]');
  const chips = rail ? [...rail.querySelectorAll('a')].map(a => { const r=a.getBoundingClientRect(); return { t:a.textContent.trim(), x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height) }; }) : [];
  const footer = document.querySelector('main#main-content')?.parentElement?.querySelector(':scope > footer');
  return {
    rail: rail ? { display:getComputedStyle(rail).display, wrap:getComputedStyle(rail).flexWrap, scrollW:rail.scrollWidth, clientW:rail.clientWidth, h:Math.round(rail.getBoundingClientRect().height) } : null,
    chips,
    discRect: (()=>{const r=disc.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})(),
    footer: footer ? { h:Math.round(footer.getBoundingClientRect().height), text:(footer.textContent||"").trim().slice(0,200), children:footer.children.length } : null,
  };
});
console.log(JSON.stringify(info, null, 2));
const disc = page.locator('[data-visual="home-discover"]');
await disc.screenshot({ path: "artifacts/home-workspace-20261213/crops/discover-1440.png" });
await page.close();
const mobile = await browser.newPage({ viewport: { width: 360, height: 800 } });
await mobile.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1","1"); sessionStorage.setItem("yra-splash","1"); } catch {} });
await mobile.goto("http://127.0.0.1:3200/?door=0", { waitUntil: "networkidle" });
await mobile.waitForSelector('[data-visual="home-gateway"]');
await mobile.waitForTimeout(1200);
const f = await mobile.evaluate(() => {
  const footer = document.querySelector('main#main-content')?.parentElement?.querySelector(':scope > footer');
  const r = footer?.getBoundingClientRect();
  return footer ? { h:Math.round(r.height), y:Math.round(r.y), text:(footer.textContent||"").trim().slice(0,300), html: footer.innerHTML.slice(0,400) } : null;
});
console.log("footer-360", JSON.stringify(f, null, 2));
await browser.close();
