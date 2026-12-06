// Noor auditorium projection smoke.
//
// Proves the specific gap the earlier audits left open: when the reader enters
// «استكشف القاعة» (Explore Hall), the official provider program must stay on
// the hall's own stage screen — not vanish behind the 3D room — and the SAME
// provider frame node must survive the switch (a remount would restart
// playback). This harness deliberately does not require advancing playback:
// mounting the provider frame is enough to prove the surface stays visible, so
// a provider that refuses a particular embed does not produce a false failure.
//
// Run locally against the dev server:
//   CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe" \
//     VISUAL_BASE_URL=http://127.0.0.1:4331 node scripts/smoke-noor-projection.mjs
// Evidence lands in artifacts/noor-projection/.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH;
if (!chromePath) throw new Error("CHROME_PATH is required for the Noor projection smoke");

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const evidenceDir = resolve(root, "artifacts", "noor-projection");
const profileDir = mkdtempSync(join(tmpdir(), "yra-noor-projection-"));
const debuggingPort = Number(process.env.NOOR_PROJECTION_DEBUG_PORT ?? 9346);
mkdirSync(evidenceDir, { recursive: true });

try {
  const probe = await fetch(`http://127.0.0.1:${debuggingPort}/json/version`, { signal: AbortSignal.timeout(800) });
  if (probe.ok) throw new Error(`CDP port ${debuggingPort} is already in use; set NOOR_PROJECTION_DEBUG_PORT to a free port.`);
} catch (error) {
  if (error instanceof Error && error.message.includes("already in use")) throw error;
  // Nothing answered — the port is free.
}

// Pick a known official-provider playback candidate from the generated catalog,
// exactly as the theatre itself decides it (never a hand-typed id).
const generated = readFileSync(join(root, "client/src/visual-golden/data/media-discovery.generated.ts"), "utf8");
const catalogChunks = generated.split(/\n {2}\{\n/).slice(1);
const BLOCKERS = new Set(["REJECTED", "REMOVED", "UNAUTHORIZED", "UNAVAILABLE", "UNTRUSTED"]);
const field = (chunk, key) => (chunk.match(new RegExp(`${key}: "([^"]*)"`)) || [])[1] ?? null;
let candidateId = null;
for (const chunk of catalogChunks) {
  if (field(chunk, "sourceFile") === "kids-media-catalog.csv") continue;
  const statuses = [
    "publisher_status",
    "rights_status",
    "embedding_status",
    "editorial_status",
    "religious_review_status",
    "depiction_review_status",
    "publication_status",
  ].map((key) => field(chunk, key));
  if (
    field(chunk, "provider") === "youtube" &&
    field(chunk, "publisher_status") !== "THIRD_PARTY" &&
    field(chunk, "video_id") &&
    field(chunk, "embed_url") &&
    !statuses.some((status) => BLOCKERS.has((status ?? "").toUpperCase()))
  ) {
    candidateId = field(chunk, "id");
    break;
  }
}
if (!candidateId) throw new Error("no official-provider playback candidate found in the catalog");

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
  "--autoplay-policy=no-user-gesture-required",
  `--remote-debugging-port=${debuggingPort}`,
  `--user-data-dir=${profileDir}`,
  "about:blank",
], { stdio: "ignore" });

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)).json();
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
  close() { this.socket.close(); }
}

async function evaluate(session, expression, awaitPromise = false) {
  const result = await session.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed");
  }
  return result.result.value;
}

async function waitFor(session, expression, label, attempts = 120, delayMs = 200) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await evaluate(session, expression, true);
    if (value) return value;
    await delay(delayMs);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function screenshot(session, name) {
  const shot = await session.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true, captureBeyondViewport: false });
  writeFileSync(join(evidenceDir, name), Buffer.from(shot.data, "base64"));
}

const REPORT = { origin, candidateId, chromeHeadless: true };

let session;
try {
  await main();
} catch (error) {
  REPORT.failure = String(error?.stack ?? error);
  try { writeFileSync(join(evidenceDir, "report.json"), `${JSON.stringify(REPORT, null, 2)}\n`); } catch { /* best effort */ }
  console.error("Noor projection smoke FAIL");
  console.error(REPORT.failure);
  process.exitCode = 1;
} finally {
  session?.close();
  chrome.kill("SIGKILL");
}

async function main() {
  session = new DevToolsSession(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Log.enable");
  await session.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  await session.send("Page.navigate", { url: `${origin}/` });
  await waitFor(session, "document.readyState === 'complete'", "initial page");
  await evaluate(session, `localStorage.setItem("institution-welcome-seen", "true");
    localStorage.setItem("preferred-language", "ar");
    localStorage.setItem("divine-mode", "heaven");
    localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme: "dark", lang: "ar" }));
    sessionStorage.setItem("yra-splash", "1"); true;`);

  await session.send("Page.navigate", { url: `${origin}/noor?media=${encodeURIComponent(candidateId)}` });
  await waitFor(
    session,
    `document.querySelector('[data-visual="noor-theatre"]') !== null && document.querySelector("[data-player-state]")?.getAttribute("data-media-id") === ${JSON.stringify(candidateId)} ? true : null`,
    "noor theatre + candidate selected",
    240,
    250,
  );

  // 1. Mount the official provider frame (no playback required).
  await evaluate(session, `(() => {
    const play = [...document.querySelectorAll("[data-player-state] button")].find((b) => (b.textContent || "").includes("تحميل المشغل الرسمي"));
    if (!play) throw new Error("official play button missing for the candidate");
    play.click();
    return true;
  })()`);
  await waitFor(session, `document.querySelector("[data-player-state] iframe") !== null`, "provider frame mounted", 200, 250);
  const interactiveState = await waitFor(session, `(() => {
    const screen = document.querySelector("[data-player-state]");
    const frame = screen?.querySelector("iframe");
    if (!frame) return null;
    const state = screen.getAttribute("data-player-state");
    if (state !== "ready" && state !== "error") return null;
    const rect = frame.getBoundingClientRect();
    return { state, src: frame.getAttribute("src"), w: Math.round(rect.width), h: Math.round(rect.height), display: getComputedStyle(frame).display };
  })()`, "provider frame settled", 160, 250);
  REPORT.interactive = interactiveState;
  if (!(interactiveState.w > 0 && interactiveState.h > 0) || interactiveState.display === "none") {
    throw new Error(`provider frame is not visible in the interactive view: ${JSON.stringify(interactiveState)}`);
  }
  await screenshot(session, "noor-interactive.jpg");

  // Tag the exact frame node so a remount can be detected precisely.
  const frameTag = `probe-${Date.now()}`;
  await evaluate(session, `(() => {
    const frame = document.querySelector("[data-player-state] iframe");
    frame.dataset.probe = ${JSON.stringify(frameTag)};
    return true;
  })()`);

  // 2. Enter Explore Hall.
  await evaluate(session, `(() => {
    const button = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "استكشف القاعة");
    if (!button) throw new Error("explore button missing");
    button.click();
    return true;
  })()`);
  await waitFor(session, `document.querySelector('[data-visual="noor-theatre"] [data-view="explore"]') ? true : null`, "explore hall view", 100, 200);
  await delay(2500); // let the 3D camera settle and publish the projected rectangle

  const exploreState = await evaluate(session, `(() => {
    const room = document.querySelector('[data-visual="noor-theatre"] [data-view="explore"]');
    const screen = document.querySelector("[data-player-state]");
    const frame = screen?.querySelector("iframe");
    if (!frame) return { framePresent: false, roomView: room?.getAttribute("data-view") ?? null };
    const rect = frame.getBoundingClientRect();
    return {
      framePresent: true,
      sameNode: frame.dataset.probe === ${JSON.stringify(frameTag)},
      display: getComputedStyle(frame).display,
      visibility: getComputedStyle(frame).visibility,
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      roomView: room?.getAttribute("data-view") ?? null,
      projected: room ? {
        left: room.style.getPropertyValue("--hall-screen-left"),
        top: room.style.getPropertyValue("--hall-screen-top"),
        width: room.style.getPropertyValue("--hall-screen-width"),
        height: room.style.getPropertyValue("--hall-screen-height"),
      } : null,
      threeState: room?.querySelector("[data-three-runtime-state]")?.getAttribute("data-three-runtime-state") ?? null,
    };
  })()`);
  REPORT.explore = exploreState;
  await screenshot(session, "noor-explore-projection.jpg");

  if (!exploreState.framePresent) throw new Error("Explore Hall unmounted the provider frame");
  if (!exploreState.sameNode) throw new Error("Explore Hall remounted the provider frame (playback would restart)");
  if (exploreState.display === "none" || exploreState.visibility === "hidden") {
    throw new Error(`Explore Hall hid the provider program: ${JSON.stringify(exploreState)}`);
  }
  if (!(exploreState.w > 0 && exploreState.h > 0)) {
    throw new Error(`provider frame has no on-screen size in Explore Hall: ${JSON.stringify(exploreState)}`);
  }
  if (exploreState.roomView !== "explore") throw new Error("the room did not switch to the explore view");

  // 3. Return to the interactive view; the same node must still be there.
  await evaluate(session, `(() => {
    const button = [...document.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === "تصفح واختر");
    if (button) button.click();
    return true;
  })()`);
  await waitFor(session, `document.querySelector('[data-visual="noor-theatre"] [data-view="interactive"]') ? true : null`, "return to interactive", 100, 200);
  const backState = await evaluate(session, `(() => {
    const frame = document.querySelector("[data-player-state] iframe");
    if (!frame) return { framePresent: false };
    return { framePresent: true, sameNode: frame.dataset.probe === ${JSON.stringify(frameTag)}, display: getComputedStyle(frame).display };
  })()`);
  REPORT.backToInteractive = backState;
  if (!backState.framePresent || !backState.sameNode || backState.display === "none") {
    throw new Error(`returning to the interactive view lost the provider frame: ${JSON.stringify(backState)}`);
  }

  const runtimeErrors = session.events
    .filter((event) => event.method === "Runtime.exceptionThrown")
    .map((event) => ({ text: event.params?.exceptionDetails?.text ?? "unknown" }));
  REPORT.runtimeErrors = runtimeErrors;
  if (runtimeErrors.length) throw new Error(`Browser runtime errors: ${JSON.stringify(runtimeErrors)}`);

  writeFileSync(join(evidenceDir, "report.json"), `${JSON.stringify(REPORT, null, 2)}\n`);
  console.log("Noor projection smoke PASS");
  console.log(JSON.stringify(REPORT));
}
