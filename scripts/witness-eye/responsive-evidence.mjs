/**
 * Responsive runtime evidence for phone + tablet + desktop on the production build.
 *
 * Usage: node scripts/witness-eye/responsive-evidence.mjs --base http://127.0.0.1:3205
 * Each viewport visits both the real kids-games route and a real 3D Seerah scene,
 * records layout overflow/profile/population/render diagnostics, and captures PNGs.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = "docs/evidence/witness-eye-20261217/responsive";
mkdirSync(`${OUT}/screenshots`, { recursive: true });

const VIEWPORTS = [
  { id: "phone-390x844", width: 390, height: 844, mobile: true },
  { id: "tablet-portrait-768x1024", width: 768, height: 1024, mobile: false },
  { id: "tablet-landscape-1024x768", width: 1024, height: 768, mobile: false },
  { id: "desktop-1440x900", width: 1440, height: 900, mobile: false },
];

async function dismissEntryCeremony(page) {
  // First visit in a fresh context opens the portal ceremony. Its "ادخل"
  // button only exists between its 1.3 s fade-in and its 4.7 s auto-exit, so a
  // delayed click under SwiftShader could race the auto-dismiss. Click it when
  // possible, otherwise let the ceremony finish, and always wait until the
  // dialog is detached (and the seen-flag stored) before capturing the route.
  const splash = page.locator('[data-ceremony="splash"]');
  await splash.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  if (!(await splash.isVisible().catch(() => false))) return;
  try {
    const enterButton = page.getByRole("button", { name: /^ادخل$/ });
    await enterButton.waitFor({ state: "visible", timeout: 2500 });
    await enterButton.click({ timeout: 2000, noWaitAfter: true });
  } catch {
    // The ceremony's own timer closes it; wait for that below.
  }
  await splash.waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
}

async function captureSurface(page, base, route, id, outDir) {
  await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await dismissEntryCeremony(page);
  await page.waitForTimeout(700);
  const layout = await page.evaluate(() => ({
    innerWidth,
    innerHeight,
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
  }));
  const screenshot = `${outDir}/screenshots/${id}.png`;
  await page.screenshot({ path: screenshot, fullPage: false, timeout: 90000 });
  return { ...layout, screenshot };
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const results = [];

for (const viewport of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile || viewport.id.startsWith("tablet"),
  });
  const page = await context.newPage();
  const errors = [];
  const externalFontErrors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const isFontRequest = (url) => /fonts\.(googleapis|gstatic)\.com/.test(url);
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    // The sandbox has no internet: a blocked webfont is an environment fact,
    // not an application error. The page must keep rendering with its local stack.
    const source = `${message.text()} ${message.location()?.url ?? ""}`;
    if (isFontRequest(source)) externalFontErrors.push(message.text());
    else errors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    if (isFontRequest(request.url())) {
      externalFontErrors.push(`${request.failure()?.errorText ?? "failed"} ${request.url()}`);
    }
  });

  const home = await captureSurface(page, BASE, "/", `${viewport.id}-home`, OUT);
  const kidsHub = await captureSurface(page, BASE, "/kids", `${viewport.id}-kids-hub`, OUT);

  await page.goto(`${BASE}/games-kids`, { waitUntil: "domcontentloaded", timeout: 60000 });
  // First-visit users receive the real platform welcome gate; dismiss it through
  // its advertised action so the audit measures the actual route, not the veil.
  const enterButton = page.getByRole("button", { name: /^ادخل$/ });
  if (await enterButton.isVisible().catch(() => false)) await enterButton.click();
  await page.getByRole("tab", { name: /جسر الحروف/ }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(500);
  const games = await page.evaluate(() => ({
    innerWidth,
    innerHeight,
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    tabs: [...document.querySelectorAll('[role="tab"]')].filter((tab) => tab.getClientRects().length > 0).length,
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
  }));
  const gamesShot = `${OUT}/screenshots/${viewport.id}-games.png`;
  await page.screenshot({ path: gamesShot, fullPage: false, timeout: 90000 });
  await page.getByRole("tab", { name: /أكمل الكلمة/ }).click();
  const wordGame = page.locator('section[aria-label="لعبة أكمل الكلمة"]');
  await wordGame.waitFor({ timeout: 15000 });
  await wordGame.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const wordGameShot = `${OUT}/screenshots/${viewport.id}-word-builder.png`;
  await page.screenshot({ path: wordGameShot, fullPage: false, timeout: 90000 });

  await page.goto(`${BASE}/seerah/world?scene=madinah-walk&diag=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => document.querySelector("[data-world-ambient-state]")?.getAttribute("data-world-ambient-state") === "ready",
    undefined,
    { timeout: 120000 },
  );
  await page.waitForTimeout(1000);
  const world = await page.evaluate(() => {
    const host = document.querySelector("[data-world-profile-tier]");
    const stats = window.__seerahWorldDiag?.getAmbientStats?.() ?? null;
    return {
      innerWidth,
      innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      profileTier: host?.getAttribute("data-world-profile-tier") ?? host?.getAttribute("data-tier"),
      tabletProfile: host?.getAttribute("data-world-profile-tablet"),
      handheldProfile: host?.getAttribute("data-world-profile-handheld"),
      pixelRatioCap: host?.getAttribute("data-world-profile-pixel-ratio"),
      frameIntervalMs: host?.getAttribute("data-world-profile-frame-interval-ms"),
      stats,
    };
  });
  const worldShot = `${OUT}/screenshots/${viewport.id}-madinah-walk.png`;
  await page.screenshot({ path: worldShot, fullPage: false, timeout: 90000 });

  const result = {
    viewport: { id: viewport.id, width: viewport.width, height: viewport.height, mobile: viewport.mobile },
    home,
    kidsHub,
    games: { ...games, screenshot: gamesShot, wordBuilderScreenshot: wordGameShot },
    world: { ...world, screenshot: worldShot },
    consoleErrors: errors,
    externalFontErrors: [...new Set(externalFontErrors)],
  };
  result.ok = !games.horizontalOverflow && !world.horizontalOverflow && games.tabs === 3 && errors.length === 0;
  results.push(result);
  console.log(
    `${viewport.id}: ${result.ok ? "ok" : "FAIL"} overflow=${games.horizontalOverflow || world.horizontalOverflow} ` +
      `tabs=${games.tabs} profile=${world.profileTier} tablet=${world.tabletProfile} ` +
      `visible=${world.stats?.visibleEntities ?? "n/a"} draws=${world.stats?.drawCalls ?? "n/a"} errors=${errors.length}`,
  );
  await context.close();
}

await browser.close();
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  renderer: "Chrome headless + SwiftShader (visual/layout only; FPS not hardware evidence)",
  results,
  passed: results.filter((result) => result.ok).length,
  total: results.length,
};
writeFileSync(`${OUT}/responsive-summary.json`, JSON.stringify(report, null, 2), "utf8");
process.exit(results.every((result) => result.ok) ? 0 : 1);
