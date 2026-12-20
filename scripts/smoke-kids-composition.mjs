/**
 * Children & family composition smoke — proves the REF-05 kids world is
 * genuinely wired end to end: the painted scene, safety band, explore rail,
 * age filter, topic rail, dock and arcade cards all mount with real content,
 * the single h1 is the page title, every explore destination is an internal
 * canonical route, the stories world opens with its governed shelf drawer
 * ready, the age filter actually moves the selection, and the page stays free
 * of horizontal overflow and runtime errors.
 *
 * Usage:
 *   $env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
 *   $env:VISUAL_BASE_URL="http://127.0.0.1:3205"
 *   node scripts/smoke-kids-composition.mjs
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:5000";
const chromePath = process.env.CHROME_PATH;
if (!chromePath) throw new Error("CHROME_PATH is required for the kids composition smoke");

const evidenceDir = resolve("artifacts", "kids-composition-smoke");
const profileDir = mkdtempSync(join(tmpdir(), "yra-kids-smoke-"));
const debuggingPort = 9347;
mkdirSync(evidenceDir, { recursive: true });

const chrome = spawn(chromePath, [
  "--headless",
  "--disable-gpu",
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--no-first-run",
  "--no-default-browser-check",
  "--remote-debugging-address=127.0.0.1",
  "--disable-background-networking",
  "--disable-default-apps",
  "--disable-extensions",
  "--disable-sync",
  "--hide-scrollbars",
  `--remote-debugging-port=${debuggingPort}`,
  `--user-data-dir=${profileDir}`,
  `${origin}/kids`,
], { stdio: ["ignore", "ignore", "inherit"] });

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
      const pages = await response.json();
      const page = pages.find((item) => item.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class DevToolsSession {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async open() {
    await new Promise((resolveOpen, rejectOpen) => {
      this.socket.once("open", resolveOpen);
      this.socket.once("error", rejectOpen);
    });
    this.socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      this.events.push(message);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function evaluate(session, expression, awaitPromise = false) {
  const result = await session.send("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed");
  }
  return result.result.value;
}

async function waitFor(session, expression, label, attempts = 200) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await evaluate(session, expression, true);
    if (value) return value;
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function screenshot(session, name) {
  const shot = await session.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 86,
    fromSurface: true,
  });
  writeFileSync(join(evidenceDir, name), Buffer.from(shot.data, "base64"));
}

let session;
try {
  session = new DevToolsSession(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Log.enable");
  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await waitFor(
    session,
    `document.readyState === 'complete' && location.origin === ${JSON.stringify(origin)}`,
    "kids page load",
  );
  await evaluate(
    session,
    `localStorage.setItem("institution-welcome-seen", "true");
     localStorage.setItem("preferred-language", "ar");
     localStorage.setItem("divine-mode", "heaven");
     localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme: "dark", lang: "ar" }));
     sessionStorage.setItem("yra-splash", "1");
     true;`,
  );
  await session.send("Page.navigate", { url: `${origin}/kids` });
  await waitFor(session, "document.readyState === 'complete' && location.pathname === '/kids'", "kids route");

  // 1. The REF-05 scene and every governed band mount with real content.
  const composition = await waitFor(
    session,
    `(() => {
      const scene = document.querySelector('[data-kids-reference="REF-05"]');
      const safety = document.querySelector('[data-visual="kids-safety-band"]');
      const explore = document.querySelector('[data-visual="kids-explore-rail"]');
      const ageFilter = document.querySelector('[data-visual="kids-age-filter"]');
      const topicRail = document.querySelector('[data-visual="kids-topic-rail"]');
      if (!scene || !safety || !explore || !ageFilter || !topicRail) return null;
      return {
        sceneLang: scene.getAttribute("data-lang"),
        h1Count: document.querySelectorAll("h1").length,
        safetyItems: safety.querySelectorAll("ul li").length,
        safetyHeading: safety.querySelector("h2")?.textContent?.trim() ?? "",
        exploreHrefs: [...explore.querySelectorAll("a")].map((a) => a.getAttribute("href")),
        ageChips: [...ageFilter.querySelectorAll("button")].map((b) => ({
          text: b.textContent?.trim() ?? "",
          pressed: b.getAttribute("aria-pressed"),
        })),
        topicCount: topicRail.querySelectorAll("button, a").length,
        dock: [...document.querySelectorAll("[data-kids-dock]")].map((n) => n.getAttribute("data-kids-dock")),
        cards: [...document.querySelectorAll("[data-kids-card]")].map((n) => n.getAttribute("data-kids-card")),
        adaptGrid: Boolean(document.getElementById("kids-adapt-grid")),
        activities: Boolean(document.getElementById("kids-activities")),
        storiesDrawer: Boolean(document.getElementById("kids-stories-drawer")),
      };
    })()`,
    "kids composition mounts",
  );
  if (composition.h1Count !== 1) throw new Error(`Expected a single h1, found ${composition.h1Count}`);
  if (composition.sceneLang !== "ar") throw new Error(`Scene language is not Arabic: ${composition.sceneLang}`);
  if (composition.safetyItems !== 5) throw new Error(`Expected five safety commitments, got ${composition.safetyItems}`);
  if (!composition.safetyHeading) throw new Error("Safety band lost its heading");
  if (composition.ageChips.length !== 4) throw new Error(`Expected four age bands, got ${composition.ageChips.length}`);
  if (composition.ageChips[0].pressed !== "true") throw new Error("The full age range must be selected at rest");
  if (composition.topicCount < 6) throw new Error(`Topic rail too thin: ${composition.topicCount}`);
  if (composition.dock.length !== 5) throw new Error(`Expected five dock medallions, got ${composition.dock.length}`);
  if (composition.cards.length < 8) throw new Error(`Arcade too thin: ${composition.cards.length}`);
  if (!composition.adaptGrid || !composition.activities || !composition.storiesDrawer) {
    throw new Error("In-page governed targets missing");
  }

  // 2. Every explore destination is an internal canonical route.
  for (const href of composition.exploreHrefs) {
    if (!href || !href.startsWith("/")) throw new Error(`Explore link is not internal: ${href}`);
  }

  await screenshot(session, "kids-composition-smoke.jpg");

  // 3. "ابدأ التعلم" opens the stories world with its governed shelf drawer ready.
  await evaluate(
    session,
    `(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("ابدأ التعلم"));
      if (!btn) throw new Error("Start-learning button missing");
      btn.scrollIntoView({ block: "center" });
      btn.click();
      return true;
    })()`,
  );
  const drawerReady = await waitFor(
    session,
    `(() => {
      const drawer = document.getElementById("kids-stories-drawer");
      if (!drawer || drawer.hidden) return null;
      const rect = drawer.getBoundingClientRect();
      return rect.height > 0 ? { height: Math.round(rect.height) } : null;
    })()`,
    "stories drawer ready",
  );

  // 4. The age filter actually moves the selection off the full range.
  await evaluate(
    session,
    `(() => {
      const filter = document.querySelector('[data-visual="kids-age-filter"]');
      const target = [...filter.querySelectorAll("button")].find((b) => b.textContent?.includes("6-8"));
      if (!target) throw new Error("Age band 6-8 missing");
      target.scrollIntoView({ block: "center" });
      target.click();
      return true;
    })()`,
  );
  const ageFiltered = await waitFor(
    session,
    `(() => {
      const filter = document.querySelector('[data-visual="kids-age-filter"]');
      const chips = [...filter.querySelectorAll("button")];
      const all = chips.find((b) => b.textContent?.includes("الكل"));
      const band = chips.find((b) => b.textContent?.includes("6-8"));
      if (!all || !band) return null;
      return all.getAttribute("aria-pressed") === "false" && band.getAttribute("aria-pressed") === "true"
        ? { ok: true }
        : null;
    })()`,
    "age filter selection moved to the 6-8 band",
  );

  const runtimeErrors = session.events
    .filter((event) => event.method === "Runtime.exceptionThrown")
    .map((event) => event.params?.exceptionDetails?.text ?? "unknown");
  const overflow = await evaluate(session, "document.documentElement.scrollWidth > innerWidth + 1");

  const report = {
    origin,
    composition,
    drawerReady,
    ageFiltered,
    overflow,
    runtimeErrors,
  };
  writeFileSync(join(evidenceDir, "kids-composition-report.json"), JSON.stringify(report, null, 2));
  if (overflow) throw new Error("Kids page has horizontal overflow");
  if (runtimeErrors.length) throw new Error(`Runtime errors: ${JSON.stringify(runtimeErrors)}`);
  console.log("Kids composition smoke PASS");
  console.log(JSON.stringify(report));
} finally {
  session?.close();
  chrome.kill();
}