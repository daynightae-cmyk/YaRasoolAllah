/* global document, getComputedStyle, window, location */
/**
 * Home workspace verification.
 *
 * Proves the owner's visual contract on the real app:
 *  - the document never scrolls (desktop, tablet, phone);
 *  - every section is one framed block, and any overflow lives inside the
 *    block's own scroll region;
 *  - the phone deck switches blocks without producing document scroll;
 *  - no horizontal overflow and no console errors.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.env.PROBE_BASE_URL ?? "http://127.0.0.1:3200";
const outDir = process.env.OUT_DIR ?? "artifacts/home-workspace-20261213";
mkdirSync(outDir, { recursive: true });

const viewports = [
  { name: "desktop-1920x1080", width: 1920, height: 1080 },
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "desktop-1440x800", width: 1440, height: 800 },
  { name: "laptop-1366x768", width: 1366, height: 768 },
  { name: "laptop-1280x800", width: 1280, height: 800 },
  { name: "tablet-1024x768", width: 1024, height: 768 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
  { name: "phone-390x844", width: 390, height: 844 },
  { name: "phone-360x800", width: 360, height: 800 },
];

const browser = await chromium.launch();
const results = [];

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await context.addInitScript(() => {
    // Skip the one-time shell ceremony so the workspace itself is measured.
    try {
      sessionStorage.setItem("yra-splash", "1");
      localStorage.setItem("yra-portal-seen-v1", "1");
      sessionStorage.setItem("yra-door3d-v2-seen-home", "1");
    } catch {
      /* storage may be unavailable; the ?door=0 query still applies */
    }
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));

  await page.goto(`${base}/?door=0`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-visual="home-gateway"]');
  await page.waitForTimeout(1600);

  const measure = async () => page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const box = (el) => el
      ? { scrollH: el.scrollHeight, clientH: el.clientHeight, scrollW: el.scrollWidth, clientW: el.clientWidth }
      : null;
    const display = (el) => (el ? getComputedStyle(el).display : null);
    const pageEl = document.querySelector('[data-home-page="1"]');
    const workspace = document.querySelector('[data-home-workspace="1"]');
    const main = document.querySelector("main#main-content");
    const blocks = {
      gateway: document.querySelector('[data-visual="home-gateway"]'),
      verse: document.querySelector('[data-visual="home-daily-verse"]'),
      continue: document.querySelector("#home-continue-title")?.closest("article"),
      wings: document.querySelector("#knowledge-wings"),
      discover: document.querySelector('[data-visual="home-discover"]'),
      additions: document.querySelector('[data-visual="home-recent-additions"]')?.closest("section"),
      journey: document.querySelector('[data-visual="home-learning-journey"]'),
    };
    return {
      url: location.href,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      document: {
        scrollH: document.documentElement.scrollHeight,
        clientH: document.documentElement.clientHeight,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      },
      body: {
        scrollH: document.body.scrollHeight,
        scrollW: document.body.scrollWidth,
      },
      main: box(main),
      page: { rect: rect(pageEl), box: box(pageEl) },
      h1Size: (() => { const h1 = document.querySelector("#home-hero-title"); return h1 ? getComputedStyle(h1).fontSize : null; })(),
      discover: (() => {
        const block = document.querySelector('[data-visual="home-discover"]');
        const grid = block?.querySelector('[class*="discoverGrid"]');
        return {
          block: rect(block),
          gridCols: grid ? getComputedStyle(grid).gridTemplateColumns : null,
          cards: block ? [...block.querySelectorAll('a[class*="discoverCard"]')].map(rect) : [],
        };
      })(),
      companion: (() => {
        const el = document.querySelector('[data-anees-companion="true"]');
        if (!el) return null;
        const r = rect(el);
        const gateway = document.querySelector('[data-visual="home-gateway"]')?.getBoundingClientRect();
        const cards = [...document.querySelectorAll('[data-visual="home-discover"] a[class*="discoverCard"]')];
        const hitsCard = cards.some((card) => {
          const c = card.getBoundingClientRect();
          return r.x < c.right && r.x + r.w > c.left && r.y < c.bottom && r.y + r.h > c.top;
        });
        const insideGateway = gateway
          ? r.x >= gateway.left - 4 && r.y >= gateway.top - 4
            && r.x + r.w <= gateway.right + 4 && r.y + r.h <= gateway.bottom + 4
          : null;
        return { ...r, insideGateway, hitsCard };
      })(),
      workspace: { rect: rect(workspace), box: box(workspace), deck: workspace?.getAttribute("data-deck") },
      deckNav: { visible: display(document.querySelector('nav[aria-label="أقسام الصفحة الرئيسية"]')), rect: rect(document.querySelector('nav[aria-label="أقسام الصفحة الرئيسية"]')) },
      blocks: Object.fromEntries(Object.entries(blocks).map(([key, el]) => [key, { rect: rect(el), display: display(el), box: box(el) }])),
      internalScrollers: [...document.querySelectorAll('[class*="verseBody"], [class*="continueBody"], [class*="wingsViewport"], [class*="additions"], [class*="journeyList"], [class*="wingRailScroll"], [class*="pathRail"]')]
        .map((el) => ({ cls: el.className.split(" ").slice(0, 2).join("."), ...box(el) })),
    };
  });

  const home = await measure();
  await page.screenshot({ path: join(outDir, `${vp.name}-home.png`), fullPage: false });

  let interactions = null;
  if (vp.width <= 1399) {
    interactions = {};
    const tabs = ["الأجنحة", "اليوم", "سجلّي"];
    for (const label of tabs) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.waitForTimeout(220);
      const state = await measure();
      interactions[label] = {
        deck: state.workspace.deck,
        document: state.document,
        visible: Object.fromEntries(Object.entries(state.blocks).map(([k, v]) => [k, v.display !== "none"])),
      };
      await page.screenshot({ path: join(outDir, `${vp.name}-deck-${state.workspace.deck}.png`) });
    }
    // The hero CTA must reveal the wings block, not scroll the document.
    await page.getByRole("button", { name: "الدار", exact: true }).click();
    await page.getByRole("button", { name: /اكتشف المحتوى/ }).click();
    await page.waitForTimeout(260);
    const afterCta = await measure();
    interactions.cta = {
      deck: afterCta.workspace.deck,
      document: afterCta.document,
      wingsVisible: afterCta.blocks.wings.display !== "none",
    };
  } else {
    // Desktop: switch the wing view and prove overflow stays inside the block.
    await page.getByRole("tab", { name: "بانوراما" }).click().catch(() => {});
    await page.waitForTimeout(200);
    const panorama = await measure();
    await page.getByRole("tab", { name: "مسار" }).click().catch(() => {});
    await page.waitForTimeout(200);
    const path = await measure();
    await page.getByRole("tab", { name: "الأجنحة" }).click().catch(() => {});
    interactions = { panorama: panorama.blocks.wings, path: path.blocks.wings };
  }

  results.push({ viewport: vp.name, home, interactions, consoleErrors });
  await context.close();
}

await browser.close();
writeFileSync(join(outDir, "report.json"), JSON.stringify(results, null, 2));
const lines = ["# Home workspace verification", ""];
for (const row of results) {
  const d = row.home.document;
  const m = row.home.main ?? { scrollH: "-", clientH: "-" };
  const hOverflow = d.scrollW > d.clientW;
  const vOverflow = d.scrollH > d.clientH;
  const mainOverflow = m.scrollH > m.clientH;
  lines.push(`- ${row.viewport}: doc ${d.scrollW}x${d.scrollH} / viewport ${d.clientW}x${d.clientH}; horizontal=${hOverflow ? "FAIL" : "ok"}; document-scroll=${vOverflow ? "FAIL" : "ok"}; main-scroll=${mainOverflow ? "FAIL" : "ok"}; deck=${row.home.workspace.deck}; errors=${row.consoleErrors.length}; h1=${row.home.h1Size}; discover-cols=${row.home.discover.cards.length}; companion=${row.home.companion ? (row.home.companion.hitsCard ? "OVER-CARD" : "clear") : "none"}`);
  if (row.interactions) lines.push(`  interactions: ${JSON.stringify(row.interactions)}`);
}
writeFileSync(join(outDir, "verdict.md"), lines.join("\n"));
console.log(lines.join("\n"));
