/* global document */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3200";
const out = "artifacts/wave-20261213/audio/interaction.json";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await context.addInitScript(() => {
  localStorage.setItem("yra-portal-seen-v1", "1");
  sessionStorage.setItem("yra-splash", "1");
});
const page = await context.newPage();
const errors = [];
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text().slice(0, 200)); });

await page.goto(`${base}/audio`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('select#audio-reading-filter', { timeout: 30000 });
await page.waitForTimeout(1500);

const total = await page.evaluate(() => document.querySelector('select#audio-reading-filter')?.options.length ?? 0);
const target = await page.evaluate(() => {
  const option = Array.from(document.querySelectorAll('select#audio-reading-filter option'))
    .find((entry) => entry.value !== "all" && entry.value.includes("ورش"));
  return option ? option.value : null;
});
if (target) {
  await page.selectOption("select#audio-reading-filter", target);
  await page.waitForTimeout(300);
}
const filtered = await page.evaluate(() => ({
  shown: document.querySelectorAll('[class*="streamReciters"] button').length,
  readings: Array.from(new Set(Array.from(document.querySelectorAll('[class*="streamReciters"] small')).map((el) => el.textContent))),
}));

await page.selectOption('select[aria-label="سرعة التلاوة"]', "1.5");
await page.waitForTimeout(300);
const speedApplied = await page.evaluate(() => ({
  rate: document.querySelector("audio")?.playbackRate,
  stored: JSON.parse(localStorage.getItem("audio-studio-settings-v1") ?? "{}"),
}));

// Real playback: prove the element starts and the A/B segment loops.
await page.locator('[data-visual="audio-player"] .playBtn, [data-visual="audio-player"] button[aria-label*="تشغيل"]').first().click().catch(() => null);
await page.waitForTimeout(2500);
const afterPlay = await page.evaluate(() => {
  const audio = document.querySelector("audio");
  return { paused: audio?.paused, time: Math.round((audio?.currentTime ?? 0) * 10) / 10, rate: audio?.playbackRate };
});

let segment = { supported: false };
try {
  await page.waitForFunction(() => {
    const audio = document.querySelector("audio");
    return audio && Number.isFinite(audio.duration) && audio.duration > 8;
  }, { timeout: 15000 });
  await page.waitForTimeout(1200);
  const startBtn = page.locator('[data-visual="audio-segment"] button').nth(0);
  await startBtn.click();
  await page.waitForTimeout(1200);
  const endBtn = page.locator('[data-visual="audio-segment"] button').nth(1);
  await endBtn.click();
  const loopBtn = page.locator('[data-visual="audio-segment"] button').nth(2);
  const loopEnabled = await loopBtn.isEnabled();
  const loopText = await loopBtn.textContent();
  await loopBtn.click();
  const before = await page.evaluate(() => Math.round(document.querySelector("audio")?.currentTime ?? 0));
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => Math.round(document.querySelector("audio")?.currentTime ?? 0));
  segment = { supported: true, loopEnabled, loopText: loopText?.trim(), before, after, looped: after < before + 1 };
} catch (error) {
  segment = { supported: false, reason: error instanceof Error ? error.message.slice(0, 200) : String(error) };
}

await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector('select#audio-reading-filter', { timeout: 30000 });
await page.waitForTimeout(1500);
const persisted = await page.evaluate(() => ({
  stored: JSON.parse(localStorage.getItem("audio-studio-settings-v1") ?? "{}"),
  rate: document.querySelector("audio")?.playbackRate,
  selected: document.querySelector('select[aria-label="سرعة التلاوة"]')?.value,
}));

const result = { total, target, filtered, speedApplied, afterPlay, segment, persisted, errors };
writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
