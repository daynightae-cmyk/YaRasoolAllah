/**
 * P5 evidence capture — /mihrab/audio (B11 audio library + player).
 *
 *   node scripts/capture-mihrab-p5.mjs [baseUrl] [outDir]
 *
 * Captures the page and the real player states (idle / playing / paused /
 * error / offline) with honest state probes — a click is a click, and every
 * shot is annotated with what the DOM actually reported. Error and offline
 * states are forced through Playwright route-abort / setOffline so the
 * `role="alert"` + «إعادة المحاولة» surfaces are photographed, not faked.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3039").replace(/\/$/, "");
const OUT = process.argv[3] || "artifacts/mihrab/p5";
mkdirSync(OUT, { recursive: true });

const report = [];
const shots = [];

async function newContext(browser, viewport, { blockAudio = false, offline = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    locale: "ar",
  });
  await context.addInitScript(() => {
    /* eslint-disable no-undef */
    try {
      for (const key of [
        "yra-portal-seen-v1",
        "yra-entrance-seen",
        "yra-splash-seen",
        "yra-ceremony-seen",
        "yra-onboarding-seen",
      ]) {
        window.localStorage.setItem(key, "1");
      }
    } catch { /* ignore */ }
    /* eslint-enable no-undef */
  });
  if (blockAudio) {
    await context.route("**/*.mp3", (route) => route.abort());
    await context.route("**/audio/**", (route) => route.abort());
  }
  if (offline) await context.setOffline(true);
  return context;
}

async function openPage(context) {
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`[pageerror] ${String(err).slice(0, 240)}`));
  await page.goto(`${BASE}/mihrab/audio`, { waitUntil: "domcontentloaded" });
  // Wait for the governed page shell, then for the provider catalog row set.
  // Attached (not visible): the shell may fade the main landmark in, and the
  // entrance ceremony overlays must never fail the evidence run.
  await page
    // eslint-disable-next-line no-undef
    .waitForFunction(() => document.querySelector("[data-mihrab]") !== null, { timeout: 60_000 })
    .catch(() => undefined);
  await page.waitForTimeout(700);
  return page;
}

/**
 * The provider catalog can fail on a flapping network. The honest recovery
 * path is the page's own «إعادة المحاولة» button — the same one a visitor
 * uses — so evidence captures recover through the product, not around it.
 */
async function ensureReciters(page, attempts = 3) {
  for (let index = 0; index < attempts; index += 1) {
    const ready = await page
      .waitForFunction(
        () => {
          // eslint-disable-next-line no-undef
          const root = document.querySelector("[data-mihrab]");
          const selects = root?.querySelectorAll("select") ?? [];
          return selects.length >= 2 && selects[1]?.options.length > 0;
        },
        { timeout: 20_000 },
      )
      .then(() => true)
      .catch(() => false);
    if (ready) return true;
    console.log(`[warn] reciters not ready (attempt ${index + 1}/${attempts}); retrying via the page`);
    const retry = page.locator('[data-mihrab] p[role="alert"] button', { hasText: "إعادة المحاولة" }).first();
    if (await retry.count().catch(() => 0)) {
      await retry.click({ timeout: 5_000 }).catch(() => undefined);
    }
  }
  console.log("[warn] reciters never became ready; capturing the honest current state");
  await page.screenshot({ path: join(OUT, "zz-reciters-unavailable.png"), fullPage: true });
  return false;
}

async function probe(page) {
  return page.evaluate(() => {
    /* eslint-disable no-undef -- page context: browser globals exist there */
    // Everything is scoped to the page root: the institution shell runs its
    // own ambience <audio> and live regions, which must never contaminate
    // the player evidence.
    const root = document.querySelector("[data-mihrab]");
    const alert = root?.querySelector('[role="alert"]');
    const status = root?.querySelector("p[aria-live='polite']");
    const audio = document.querySelector("audio[data-mihrab-audio]");
    const reciterSelect = [...(root?.querySelectorAll("select") ?? [])][1];
    return {
      statusText: status?.textContent?.trim() ?? null,
      alertText: alert?.textContent?.trim() ?? null,
      audioPaused: audio ? audio.paused : null,
      reciterOptions: reciterSelect?.options.length ?? 0,
      attributionVisible: Boolean(
        [...(root?.querySelectorAll("p") ?? [])].find((p) => p.textContent?.includes("MP3Quran")),
      ),
    };
    /* eslint-enable no-undef */
  });
}

async function shot(page, name, note) {
  const file = join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  shots.push({ name, note });
}

const browser = await chromium.launch();
try {
  /* ---------- mobile 390×844: the full state walk ---------- */
  const mobile = { width: 390, height: 844 };

  // 1) idle list — nothing played, no autoplay.
  {
    const context = await newContext(browser, mobile);
    const page = await openPage(context);
    await ensureReciters(page);
    report.push({ shot: "01-list-idle", probe: await probe(page) });
    await shot(page, "01-list-idle", "page + player idle, reciters loaded, nothing played");
    await context.close();
  }

  // 2) playing — real provider stream, user-initiated click.
  {
    const context = await newContext(browser, mobile);
    const page = await openPage(context);
    const ready = await ensureReciters(page);
    const playButton = page.locator('button[aria-label="تشغيل"]');
    if (ready && await playButton.isEnabled().catch(() => false)) {
      await playButton.click();
      // Honest wait: the element itself reports playback, no fixed sleep.
      await page.waitForFunction(
        () => {
          // eslint-disable-next-line no-undef
          const a = document.querySelector("audio[data-mihrab-audio]");
          return a ? !a.paused : false;
        },
        { timeout: 25_000 },
      ).catch(() => undefined);
      await page.waitForTimeout(1200);
    }
    report.push({ shot: "02-playing", probe: await probe(page) });
    await shot(page, "02-playing", "playing a provider-hosted stream after an explicit click");
    // 3) paused.
    const pauseButton = page.locator('button[aria-label="إيقاف مؤقت"]');
    if (await pauseButton.count().catch(() => 0)) {
      await pauseButton.click({ timeout: 5_000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    }
    report.push({ shot: "03-paused", probe: await probe(page) });
    await shot(page, "03-paused", "paused; attribution stays visible");
    await context.close();
  }

  // 4) error — the provider file is unreachable; alert + retry must show.
  {
    const context = await newContext(browser, mobile, { blockAudio: true });
    const page = await openPage(context);
    await ensureReciters(page);
    const playButton = page.locator('button[aria-label="تشغيل"]');
    if (await playButton.isEnabled().catch(() => false)) {
      await playButton.click();
      await page.waitForSelector('[data-mihrab] [role="alert"]', { timeout: 15_000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    }
    report.push({ shot: "04-error", probe: await probe(page) });
    await shot(page, "04-error", "broken stream answers role=alert + إعادة المحاولة, never silence");
    await context.close();
  }

  // 5) offline — connectivity is cut AFTER load (setOffline also blocks
  // localhost navigation, so the page must load first).
  {
    const context = await newContext(browser, mobile);
    const page = await openPage(context);
    await ensureReciters(page);
    await context.setOffline(true);
    const playButton = page.locator('button[aria-label="تشغيل"]');
    if (await playButton.isEnabled().catch(() => false)) {
      await playButton.click();
      await page.waitForSelector('[data-mihrab] [role="alert"]', { timeout: 15_000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    }
    report.push({ shot: "05-offline", probe: await probe(page) });
    await shot(page, "05-offline", "offline state with an explicit message and retry");
    await context.close();
  }

  /* ---------- desktop 1366×1024 ---------- */
  const desktop = { width: 1366, height: 1024 };
  {
    const context = await newContext(browser, desktop);
    const page = await openPage(context);
    await ensureReciters(page);
    report.push({ shot: "06-desktop-idle", probe: await probe(page) });
    await shot(page, "06-desktop-idle", "desktop layout, player + approved-library area");
    const playButton = page.locator('button[aria-label="تشغيل"]');
    if (await playButton.isEnabled().catch(() => false)) {
      await playButton.click();
      await page.waitForFunction(
        () => {
          // eslint-disable-next-line no-undef
          const a = document.querySelector("audio[data-mihrab-audio]");
          return a ? !a.paused : false;
        },
        { timeout: 25_000 },
      ).catch(() => undefined);
      await page.waitForTimeout(1200);
    }
    report.push({ shot: "07-desktop-playing", probe: await probe(page) });
    await shot(page, "07-desktop-playing", "desktop playback with attribution visible");
    await context.close();
  }
} finally {
  await browser.close();
}

writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ base: BASE, shots, report }, null, 2)}\n`);
console.log(`captured ${shots.length} shots -> ${OUT}`);
for (const entry of report) {
  console.log(`${entry.shot}: status=${entry.probe.statusText} alert=${entry.probe.alertText ? "yes" : "no"} playing=${entry.probe.audioPaused === false}`);
}


