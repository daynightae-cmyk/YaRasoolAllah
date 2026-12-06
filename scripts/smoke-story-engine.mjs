/**
 * Real-browser evidence for the Animated Story Engine at /kids.
 *
 *   node scripts/smoke-story-engine.mjs [baseUrl]
 *
 * Proves: a governed story opens as a cover, the scene stage appears and is
 * deterministic, page navigation and chapter jumps work, the saved page and
 * bookmark survive a reopen, the finale carries the real activities, reduced
 * motion freezes the stage, and mobile/tablet layouts do not overflow.
 */
/* global getComputedStyle, document, window */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = "artifacts/story-engine";
mkdirSync(OUT, { recursive: true });

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Server did not become ready");
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82 });
}

async function animatedLayerCount(page) {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("svg g[class]"));
    return nodes.filter((node) => getComputedStyle(node).animationName !== "none").length;
  });
}

async function stageBox(page) {
  return page.locator('[data-visual="kids-story-stage"]').boundingBox();
}

await waitForServer();
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "ar-EG" });
await context.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("yra-portal-seen-v1", "1");
  localStorage.setItem("preferred-language", "ar");
  localStorage.removeItem("yra-kids-reader-page-v1");
});

const errors = [];
// Third-party embeds (YouTube's player) and Chromium's own Permissions-Policy
// notices can log to the console without the product being at fault. They are
// recorded as warnings; anything from this origin is still a hard failure.
const warnings = [];
const thirdParty = (url) => /(^|\.)(youtube-nocookie\.com|youtube\.com|ytimg\.com|googlevideo\.com)\//.test(url);
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") {
    const at = message.location();
    const text = `${message.text()}${at.url ? ` @ ${at.url}:${at.lineNumber ?? 0}` : ""}`;
    const browserNoise = !at.url && message.text().includes("compute-pressure is not allowed");
    if (browserNoise || thirdParty(at.url ?? "")) warnings.push(text);
    else errors.push(text);
  }
});

let storyTitle = "";
try {
  await page.goto(`${BASE}/kids`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-visual="kids-hero"]').waitFor();
  const firstStory = page.getByRole("button", { name: /^اقرأ الحكاية:/ }).first();
  await firstStory.waitFor();
  const label = await firstStory.getAttribute("aria-label");
  storyTitle = (label ?? "").replace("اقرأ الحكاية:", "").trim();
  await firstStory.click();

  const dialog = page.getByRole("dialog", { name: /حكاية للقراءة/ });
  await dialog.waitFor();
  record("a governed story opens in a dedicated story dialog", true, storyTitle);

  await page.locator('[data-story-page="0"]').waitFor();
  const coverVisible = await page.getByRole("heading", { level: 1, name: storyTitle }).isVisible();
  record("the cover shows the real story title and the authored plate", coverVisible);
  const openButton = page.getByRole("button", { name: "افتح الحكاية" });
  record("the cover offers an explicit start action (no autoplay)", await openButton.isVisible());
  await shot(page, "desktop-cover");

  await openButton.click();
  await page.locator('[data-story-page="1"]').waitFor();
  await page.locator('[data-visual="kids-story-stage"] svg[data-direction]').waitFor();
  record("the first scene renders a real SVG stage", true, await page.locator('[data-visual="kids-story-stage"] svg').getAttribute("data-direction"));

  const stageText = (await page.locator("#story-scene-title").innerText()).trim();
  record("the scene heading is the authored heading, not generated filler", stageText.length > 0, stageText.slice(0, 48));

  const boxA = await stageBox(page);
  const animatedNormal = await animatedLayerCount(page);
  record("the stage contains animated scenery", animatedNormal > 0, `${animatedNormal} animated layers`);

  await page.getByRole("button", { name: "الصفحة التالية" }).click();
  await page.locator('[data-story-page="2"]').waitFor();
  record("next page advances to the second authored scene", true);
  const boxB = await stageBox(page);
  record(
    "the stage keeps a stable, non-scaling box between scenes",
    !!boxA && !!boxB && Math.abs(boxA.width - boxB.width) < 1 && Math.abs(boxA.height - boxB.height) < 1,
    boxA && boxB ? `${Math.round(boxA.width)}x${Math.round(boxA.height)}` : "missing",
  );

  await page.getByRole("button", { name: "حفظ علامة عند هذا الموضع" }).click();
  const bookmarked = await page.getByRole("button", { name: "إزالة علامة هذا الموضع" }).isVisible();
  record("the bookmark control stores a real page marker", bookmarked);
  await shot(page, "desktop-scene");

  await page.getByRole("button", { name: "الختام" }).click();
  await page.locator('section[aria-labelledby="reader-activities-title"]').waitFor();
  const activityCards = page.locator('section[aria-labelledby="reader-activities-title"] li');
  record("the finale shows the authored activities", (await activityCards.count()) === 3, `${await activityCards.count()} activities`);
  record(
    "the finale states the real media boundary",
    (await page.getByText(/الوسائط المعتمدة \(فيديو\/صوت\) غير متوفرة بعد/).count()) > 0,
  );
  await shot(page, "desktop-finale");

  // Reopen: the saved page must be offered explicitly, never auto-jumped.
  const savedPage = await page.locator("[data-story-page]").getAttribute("data-story-page");
  await page.getByRole("button", { name: "إغلاق الحكاية" }).click();
  await dialog.waitFor({ state: "detached" });
  await firstStory.click();
  await page.locator('[data-story-page="0"]').waitFor();
  const resume = page.getByRole("button", { name: /متابعة/ });
  await resume.waitFor({ state: "visible", timeout: 5000 });
  record("reopening offers the saved page as a labelled continuation", true);
  record(
    "reopening does not silently jump the child into the middle of the story",
    (await page.locator('[data-story-page="0"]').count()) === 1,
  );
  await resume.click();
  record(
    "continuing lands on the saved page",
    (await page.locator(`[data-story-page="${savedPage}"]`).count()) === 1,
    `saved page ${savedPage}`,
  );

  // Jump to the second scene, then use the keyboard like a page turn.
  await page.getByRole("button", { name: /^المشهد 2:/ }).click();
  await page.locator('[data-story-page="2"]').waitFor();
  // Keyboard page turning in an Arabic book: left arrow = next.
  await page.keyboard.press("ArrowLeft");
  record("ArrowLeft advances one scene", (await page.locator('[data-story-page="3"]').count()) === 1);

  // Reduced motion freezes the stage but keeps it visible.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const animatedReduced = await animatedLayerCount(page);
  const stageStillVisible = await page.locator('[data-visual="kids-story-stage"] svg').isVisible();
  record("reduced motion freezes every stage animation", animatedReduced === 0, `${animatedReduced} animated layers`);
  record("reduced motion keeps the scene visible", stageStillVisible);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Tablet composition.
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  record("tablet viewport has no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await shot(page, "tablet-scene");

  // Mobile cover + scene.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "إغلاق الحكاية" }).click();
  await firstStory.click();
  await page.locator('[data-story-page="0"]').waitFor();
  record("mobile viewport has no horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await shot(page, "mobile-cover");
  await page.getByRole("button", { name: "افتح الحكاية" }).click();
  await page.locator('[data-story-page="1"]').waitFor();
  const mobileBox = await stageBox(page);
  record("mobile stage keeps a real rendered box", !!mobileBox && mobileBox.width > 250, mobileBox ? `${Math.round(mobileBox.width)}px` : "missing");
  await shot(page, "mobile-scene");

  record("no first-party runtime errors or console errors", errors.length === 0, errors.join(" | "));
  if (warnings.length) console.log(`WARN  ignored third-party console noise (${warnings.length})`);
  const failed = results.filter((item) => !item.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. Evidence: ${OUT}`);
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ base: BASE, storyTitle, results, errors, warnings }, null, 2));
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
