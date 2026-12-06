/**
 * Terrain stability smoke test — proves with real measurements that the
 * observer terrain (the "floating land" battle scene) keeps one box and one
 * centre while the page is scrolled.
 *
 * Covered surfaces:
 *  - /seerah/terrain?event=badr  (dedicated full-screen studio, 5 viewports)
 *  - /atlas                      (3D observer, fixed layer + scroll lock)
 *  - /seerah/world?scene=badr-valley (living world canvas)
 *  - /seerah?chapter=battles-conquests (inline chapter terrain: size stability)
 *
 * Run with the dev server on http://localhost:3000 (or BASE_URL=...).
 */
/* global getComputedStyle, document, window */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "artifacts/terrain-stability";
mkdirSync(OUT, { recursive: true });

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

await waitForServer();

const results = [];
let failures = 0;

function record(name, ok, detail) {
  results.push({ name, ok, ...detail });
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${JSON.stringify(detail)}`);
}

const near = (a, b, tolerance = 1) => Math.abs(a - b) <= tolerance;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "ar-EG",
});
await context.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("yra-portal-seen-v1", "1");
  localStorage.setItem("preferred-language", "ar");
  sessionStorage.setItem("yra-chapter-door-seen-battles-conquests", "1");
});
const page = await context.newPage();

const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  const text = message.text();
  // Third-party player/pressure APIs are not this surface's code.
  if (/compute-pressure|youtube|Permissions policy|ERR_BLOCKED|Failed to load resource/i.test(text)) return;
  consoleErrors.push(text);
});

const readMetrics = () =>
  page.evaluate(() => {
    const rect = (element) => {
      if (!element) return null;
      const r = element.getBoundingClientRect();
      return {
        x: +r.x.toFixed(2),
        y: +r.y.toFixed(2),
        w: +r.width.toFixed(2),
        h: +r.height.toFixed(2),
        centerX: +(r.x + r.width / 2).toFixed(2),
        centerY: +(r.y + r.height / 2).toFixed(2),
      };
    };
    const studio = document.querySelector('[data-visual="seerah-terrain-studio"]');
    const stage = studio?.firstElementChild ?? null;
    const theatre = document.querySelector('[data-visual="seerah-terrain-theatre"]');
    const canvas = theatre?.querySelector("canvas") ?? null;
    const layer = document.querySelector('[data-visual="atlas-observer-layer"]');
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      scrollY: Math.round(window.scrollY),
      docH: document.documentElement.scrollHeight,
      bodyOverflow: getComputedStyle(document.body).overflow,
      stage: rect(stage),
      theatre: rect(theatre),
      canvas: rect(canvas),
      anyCanvas: rect(document.querySelector("canvas")),
      canvasBuffer: canvas ? { w: canvas.width, h: canvas.height } : null,
      layer: rect(layer),
      layerPosition: layer ? getComputedStyle(layer).position : null,
    };
  });

const wheelOnly = async () => {
  const center = await page.evaluate(() => ({
    x: Math.round(window.innerWidth / 2),
    y: Math.round(window.innerHeight / 2),
  }));
  const before = await readMetrics();
  await page.mouse.move(center.x, center.y);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(500);
  const after = await readMetrics();
  return { before, after };
};

const scrollAttempt = async (amount) => {
  await page.evaluate((value) => window.scrollTo(0, value), amount);
  const center = await page.evaluate(() => ({
    x: Math.round(window.innerWidth / 2),
    y: Math.round(window.innerHeight / 2),
  }));
  await page.mouse.move(center.x, center.y);
  await page.mouse.wheel(0, amount > 0 ? 600 : -600);
  await page.waitForTimeout(450);
  return readMetrics();
};

/* ------------------------------------------------------------------ */
/* 1. Dedicated studio: fits and holds at every viewport               */
/* ------------------------------------------------------------------ */

const studioViewports = [
  { name: "studio-desktop", width: 1440, height: 900 },
  { name: "studio-tablet", width: 1024, height: 768 },
  { name: "studio-mobile", width: 390, height: 844 },
  { name: "studio-landscape", width: 844, height: 390 },
  { name: "studio-small", width: 360, height: 640 },
];

for (const viewport of studioViewports) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(`${BASE}/seerah/terrain?event=badr`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-visual="seerah-terrain-theatre"] canvas', { timeout: 30000 });
  await page.waitForTimeout(4500);

  const before = await readMetrics();
  const scroll = await scrollAttempt(420);
  const after = await readMetrics();

  const { viewport: vp, theatre, canvas } = before;
  const fits =
    !!theatre &&
    theatre.y >= -1 &&
    theatre.x >= -1 &&
    theatre.y + theatre.h <= vp.h + 1 &&
    theatre.x + theatre.w <= vp.w + 1 &&
    !!canvas &&
    canvas.w > 0 &&
    canvas.h > 0;
  record(`${viewport.name}: terrain fits the visible viewport`, fits, {
    viewport: vp,
    theatre,
    canvas: canvas && { w: canvas.w, h: canvas.h },
  });

  const fills =
    !!canvas &&
    !!theatre &&
    near(canvas.w, theatre.w, 1) &&
    near(canvas.h, theatre.h, 1) &&
    near(canvas.centerX, theatre.centerX, 1) &&
    near(canvas.centerY, theatre.centerY, 1);
  record(`${viewport.name}: canvas fills and centres the stage`, fills, { theatre, canvas });

  const bufferOk =
    !!before.canvasBuffer &&
    !!canvas &&
    near(before.canvasBuffer.w, canvas.w, 1.01) &&
    near(before.canvasBuffer.h, canvas.h, 1.01);
  record(`${viewport.name}: canvas buffer matches CSS size`, bufferOk, {
    buffer: before.canvasBuffer,
    canvas: canvas && { w: canvas.w, h: canvas.h },
  });

  record(`${viewport.name}: the document cannot scroll the studio`, before.docH <= vp.h + 1, {
    docH: before.docH,
    viewport: vp,
  });

  const stable =
    !!before.canvas &&
    !!after.canvas &&
    near(before.canvas.x, after.canvas.x, 0.5) &&
    near(before.canvas.y, after.canvas.y, 0.5) &&
    near(before.canvas.w, after.canvas.w, 0.5) &&
    near(before.canvas.h, after.canvas.h, 0.5) &&
    near(before.canvas.centerX, after.canvas.centerX, 0.5) &&
    near(before.canvas.centerY, after.canvas.centerY, 0.5) &&
    scroll.scrollY === 0;
  record(`${viewport.name}: same box and centre after a scroll attempt`, stable, {
    before: before.canvas,
    after: after.canvas,
    scrollY: scroll.scrollY,
  });

  const shot = await page.screenshot({
    path: `${OUT}/${viewport.name}.jpg`,
    type: "jpeg",
    quality: 82,
  });
  record(`${viewport.name}: terrain rendered real pixels`, shot.length > 25000, {
    bytes: shot.length,
  });
}

/* ------------------------------------------------------------------ */
/* 2. World canvas: full viewport and immovable                        */
/* ------------------------------------------------------------------ */

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/seerah/world?scene=badr-valley`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("canvas", { timeout: 30000 });
await page.waitForTimeout(6000);
const worldBefore = await readMetrics();
const worldAfter = await scrollAttempt(420);
const worldFits =
  !!worldBefore.anyCanvas &&
  near(worldBefore.anyCanvas.x, 0, 1) &&
  near(worldBefore.anyCanvas.y, 0, 1) &&
  near(worldBefore.anyCanvas.w, worldBefore.viewport.w, 1) &&
  near(worldBefore.anyCanvas.h, worldBefore.viewport.h, 1);
record("world: canvas owns the full viewport", worldFits, {
  canvas: worldBefore.anyCanvas,
  viewport: worldBefore.viewport,
});
record(
  "world: canvas does not move after a scroll attempt",
  !!worldBefore.anyCanvas &&
    !!worldAfter.anyCanvas &&
    near(worldBefore.anyCanvas.y, worldAfter.anyCanvas.y, 0.5) &&
    near(worldBefore.anyCanvas.h, worldAfter.anyCanvas.h, 0.5) &&
    worldAfter.scrollY === 0,
  { before: worldBefore.anyCanvas, after: worldAfter.anyCanvas, scrollY: worldAfter.scrollY },
);
await page.screenshot({ path: `${OUT}/world-desktop.jpg`, type: "jpeg", quality: 82 });

/* ------------------------------------------------------------------ */
/* 3. Atlas observer: fixed viewport layer + scroll lock               */
/* ------------------------------------------------------------------ */

await page.goto(`${BASE}/atlas`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-visual="atlas-observer-enter"]', { timeout: 30000 });
await page.waitForTimeout(2500);
await page.locator('[data-visual="atlas-observer-enter"]').first().click();
await page.waitForSelector('[data-visual="atlas-observer-layer"] canvas', { timeout: 40000 });
await page.waitForTimeout(6500);

const atlasBefore = await readMetrics();
const atlasWheel = await wheelOnly();
const atlasScroll1 = await scrollAttempt(400);
const atlasScroll2 = await scrollAttempt(1200);

const layerOk =
  atlasBefore.layerPosition === "fixed" &&
  !!atlasBefore.layer &&
  near(atlasBefore.layer.x, 0, 1) &&
  near(atlasBefore.layer.y, 0, 1) &&
  near(atlasBefore.layer.w, atlasBefore.viewport.w, 1) &&
  near(atlasBefore.layer.h, atlasBefore.viewport.h, 1);
record("atlas observer: one fixed viewport layer", layerOk, {
  layer: atlasBefore.layer,
  position: atlasBefore.layerPosition,
  viewport: atlasBefore.viewport,
});

const atlasCanvasOk =
  !!atlasBefore.canvas &&
  !!atlasBefore.layer &&
  near(atlasBefore.canvas.x, atlasBefore.layer.x, 1) &&
  near(atlasBefore.canvas.y, atlasBefore.layer.y, 1) &&
  near(atlasBefore.canvas.w, atlasBefore.layer.w, 1) &&
  near(atlasBefore.canvas.h, atlasBefore.layer.h, 1);
record("atlas observer: terrain fills the layer exactly", atlasCanvasOk, {
  canvas: atlasBefore.canvas,
  layer: atlasBefore.layer,
});

const atlasLocked =
  atlasBefore.bodyOverflow === "hidden" && atlasWheel.after.scrollY === atlasWheel.before.scrollY;
record("atlas observer: wheel cannot scroll the page behind it", atlasLocked, {
  bodyOverflow: atlasBefore.bodyOverflow,
  before: atlasWheel.before.scrollY,
  after: atlasWheel.after.scrollY,
});

const atlasStable =
  !!atlasBefore.canvas &&
  !!atlasScroll1.canvas &&
  !!atlasScroll2.canvas &&
  [atlasScroll1, atlasScroll2].every(
    (sample) =>
      near(sample.canvas.x, atlasBefore.canvas.x, 0.5) &&
      near(sample.canvas.y, atlasBefore.canvas.y, 0.5) &&
      near(sample.canvas.w, atlasBefore.canvas.w, 0.5) &&
      near(sample.canvas.h, atlasBefore.canvas.h, 0.5) &&
      near(sample.canvas.centerX, atlasBefore.canvas.centerX, 0.5) &&
      near(sample.canvas.centerY, atlasBefore.canvas.centerY, 0.5),
  );
record("atlas observer: same box, size and centre through scroll attempts", atlasStable, {
  before: atlasBefore.canvas,
  after1: atlasScroll1.canvas,
  after2: atlasScroll2.canvas,
});

await page.screenshot({ path: `${OUT}/atlas-observer-desktop.jpg`, type: "jpeg", quality: 82 });

await page.locator('[data-visual="seerah-terrain-exit"]').first().click();
await page.waitForTimeout(900);
const atlasClosed = await page.evaluate(() => ({
  layer: !!document.querySelector('[data-visual="atlas-observer-layer"]'),
  bodyOverflow: document.body.style.overflow,
}));
record("atlas observer: exit restores the page", !atlasClosed.layer && atlasClosed.bodyOverflow === "", atlasClosed);

/* ------------------------------------------------------------------ */
/* 4. Inline chapter terrain: size stability while the page scrolls     */
/* ------------------------------------------------------------------ */

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/seerah?chapter=battles-conquests`, { waitUntil: "domcontentloaded" });
const chapterEnter = page.locator('[data-visual="seerah-chapter-terrain-enter"]');
// The chapter door/hydration settles after first paint; wait for the actual
// control instead of assuming a fixed delay.
let chapterEnterReady = true;
try {
  await chapterEnter.first().waitFor({ state: "visible", timeout: 25000 });
} catch {
  chapterEnterReady = false;
}
if (chapterEnterReady) {
  await chapterEnter.first().scrollIntoViewIfNeeded();
  await chapterEnter.first().click();
  await page.waitForSelector('[data-visual="seerah-terrain-theatre"] canvas', { timeout: 40000 });
  await page.waitForTimeout(6000);
  const inlineNew = await page.evaluate(() => {
    const el = document.querySelector('[data-visual="seerah-terrain-theatre"]');
    const canvas = el?.querySelector("canvas");
    if (!el || !canvas) return null;
    const box = canvas.getBoundingClientRect();
    return { w: +box.width.toFixed(2), h: +box.height.toFixed(2), bw: canvas.width, bh: canvas.height };
  });
  await page.evaluate(() => window.scrollBy(0, 420));
  await page.waitForTimeout(700);
  const inlineScrolled = await page.evaluate(() => {
    const el = document.querySelector('[data-visual="seerah-terrain-theatre"]');
    const canvas = el?.querySelector("canvas");
    if (!el || !canvas) return null;
    const box = canvas.getBoundingClientRect();
    return { w: +box.width.toFixed(2), h: +box.height.toFixed(2), bw: canvas.width, bh: canvas.height };
  });
  record(
    "chapter terrain: size is identical before and after scroll",
    !!inlineNew &&
      !!inlineScrolled &&
      near(inlineNew.w, inlineScrolled.w, 0.5) &&
      near(inlineNew.h, inlineScrolled.h, 0.5) &&
      inlineNew.bw === inlineScrolled.bw &&
      inlineNew.bh === inlineScrolled.bh,
    { before: inlineNew, after: inlineScrolled },
  );
} else {
  record("chapter terrain: entry is available", false, { reason: "no enter control" });
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

record("no uncaught page errors", pageErrors.length === 0, { pageErrors });
record("no first-party console errors", consoleErrors.length === 0, { consoleErrors });

writeFileSync(
  `${OUT}/results.json`,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      base: BASE,
      passed: results.filter((item) => item.ok).length,
      failed: failures,
      results,
    },
    null,
    2,
  ),
  "utf8",
);

console.log(`\n${results.length - failures}/${results.length} checks passed.`);
await browser.close();
process.exit(failures > 0 ? 1 : 0);
