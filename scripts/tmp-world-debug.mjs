// One-off: what does /seerah/world render (main/h1/portal)?
import { chromium } from "playwright";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
await ctx.addInitScript(() => { try { localStorage.setItem("yra-portal-seen-v1", "1"); localStorage.setItem("institution-welcome-seen", "true"); sessionStorage.setItem("yra-splash", "1"); } catch {} });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:3039/seerah/world", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(3000);
const out = await page.evaluate(() => ({
  mains: [...document.querySelectorAll("main")].map((m) => ({ cls: m.className.slice(0, 40), html: m.innerHTML.slice(0, 200) })),
  h1s: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim().slice(0, 60)),
  title: document.title.slice(0, 60),
  text: document.body.innerText.slice(0, 160),
}));
console.log(JSON.stringify({ out, errs }, null, 1).slice(0, 1800));
await browser.close();
