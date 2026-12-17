import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto("http://127.0.0.1:3203/games-kids", { waitUntil: "networkidle", timeout: 60000 });
await page.getByRole("tab", { name: /سوق الحروف/ }).click();
await page.getByRole("button", { name: /افتح السوق/ }).click();
await page.waitForTimeout(400);
const section = page.locator('section[aria-label="لعبة سوق الحروف"]');
const target = (await section.locator(".text-6xl").innerText()).trim();
const buttons = section.locator("button");
let clicked = false;
for (let i = 0; i < (await buttons.count()); i++) {
  const raw = (await buttons.nth(i).innerText()).trim();
  const letterOnly = raw.replace(/\d+$/,"").trim();
  if (letterOnly === target) {
    await buttons.nth(i).click();
    clicked = true;
    break;
  }
}
await page.waitForTimeout(500);
const after = await section.innerText();
const combo = (await page.locator('section[aria-label="لعبة سوق الحروف"] .text-orange-200').innerText()).trim();
console.log(JSON.stringify({ target, clicked, progressed: /1 من 5/.test(after), combo: /تتابع 1/.test(combo) || /تتابع \d/.test(combo), errors, comboText: combo }));
await browser.close();
