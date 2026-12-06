// Al-Aws page runtime smoke.
//
// Proves the dedicated قبيلة الأوس page actually renders from the governed
// Seerah records (not just that a component exists): it mounts, shows the
// recorded leaders/events/sources, links every event back into the Seerah
// database, states its honest limits, and raises no runtime error.
//
//   CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe" \
//     VISUAL_BASE_URL=http://127.0.0.1:4331 node scripts/smoke-seerah-aws.mjs
// Evidence lands in artifacts/seerah-aws/.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH;
if (!chromePath) throw new Error("CHROME_PATH is required for the Al-Aws smoke");

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const evidenceDir = resolve(root, "artifacts", "seerah-aws");
const profileDir = mkdtempSync(join(tmpdir(), "yra-aws-smoke-"));
const debuggingPort = Number(process.env.AWS_DEBUG_PORT ?? 9347);
mkdirSync(evidenceDir, { recursive: true });

try {
  const probe = await fetch(`http://127.0.0.1:${debuggingPort}/json/version`, { signal: AbortSignal.timeout(800) });
  if (probe.ok) throw new Error(`CDP port ${debuggingPort} is already in use; set AWS_DEBUG_PORT to a free port.`);
} catch (error) {
  if (error instanceof Error && error.message.includes("already in use")) throw error;
}

const chrome = spawn(chromePath, [
  "--headless", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
  "--no-first-run", "--no-default-browser-check", "--remote-debugging-address=127.0.0.1",
  "--disable-background-networking", "--disable-default-apps", "--disable-extensions", "--disable-sync",
  "--hide-scrollbars", `--remote-debugging-port=${debuggingPort}`, `--user-data-dir=${profileDir}`, "about:blank",
], { stdio: "ignore" });

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)).json();
      const page = pages.find((item) => item.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* starting */ }
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class Session {
  constructor(url) { this.socket = new WebSocket(url); this.nextId = 1; this.pending = new Map(); this.events = []; }
  async open() {
    await new Promise((res, rej) => { this.socket.once("open", res); this.socket.once("error", rej); });
    this.socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.id) { const p = this.pending.get(message.id); if (!p) return; this.pending.delete(message.id); if (message.error) p.reject(new Error(message.error.message)); else p.resolve(message.result); return; }
      this.events.push(message);
    });
  }
  send(method, params = {}) { const id = this.nextId++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.socket.send(JSON.stringify({ id, method, params })); }); }
  close() { this.socket.close(); }
}

async function evaluate(session, expression, awaitPromise = false) {
  const result = await session.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "evaluation failed");
  return result.result.value;
}

async function waitFor(session, expression, label, attempts = 120, delayMs = 200) {
  for (let i = 0; i < attempts; i += 1) {
    if (await evaluate(session, expression, true)) return true;
    await delay(delayMs);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

const REPORT = { origin };
let session;
try { await main(); }
catch (error) { REPORT.failure = String(error?.stack ?? error); try { writeFileSync(join(evidenceDir, "report.json"), `${JSON.stringify(REPORT, null, 2)}\n`); } catch { /* best effort */ } console.error("Al-Aws smoke FAIL"); console.error(REPORT.failure); process.exitCode = 1; }
finally { session?.close(); chrome.kill("SIGKILL"); }

async function main() {
  session = new Session(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  await session.send("Page.navigate", { url: `${origin}/` });
  await waitFor(session, "document.readyState === 'complete'", "initial page");
  await evaluate(session, `localStorage.setItem("institution-welcome-seen", "true");
    localStorage.setItem("preferred-language", "ar");
    localStorage.setItem("divine-mode", "heaven");
    localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ theme: "dark", lang: "ar" }));
    sessionStorage.setItem("yra-splash", "1"); true;`);

  await session.send("Page.navigate", { url: `${origin}/seerah/aws` });
  await waitFor(session, `document.querySelector('[data-visual="seerah-aws"]') !== null`, "Al-Aws page mount", 240, 250);

  const state = await evaluate(session, `(() => {
    const root = document.querySelector('[data-visual="seerah-aws"]');
    const text = root ? (root.textContent || "") : "";
    return {
      people: Number(root?.getAttribute("data-aws-people-count")),
      brother: Number(root?.getAttribute("data-aws-brother-tribe-count")),
      events: Number(root?.getAttribute("data-aws-event-count")),
      sources: Number(root?.getAttribute("data-aws-source-count")),
      places: Number(root?.getAttribute("data-aws-place-count")),
      limits: Number(root?.getAttribute("data-aws-honest-limits")),
      hasSaadMuadh: text.includes("سعد بن معاذ"),
      hasSaadUbadah: text.includes("سعد بن عبادة"),
      hasAqabah: text.includes("بيعة العقبة الثانية"),
      hasQurayzah: text.includes("بني قريظة"),
      hasHonestNull: text.includes("لا تسجّل هذه القاعدة نسبًا"),
      eventLinks: root ? root.querySelectorAll('a[href*="/seerah/database?event="]').length : 0,
      errorBoundary: /حدث خطأ|Something went wrong/i.test(document.body.innerText || ""),
      documentWidth: document.documentElement.scrollWidth,
      viewport: innerWidth,
    };
  })()`);
  REPORT.page = state;

  const fail = (msg) => { throw new Error(msg); };
  if (!(state.people >= 1)) fail(`no recorded Al-Aws leader rendered: ${JSON.stringify(state)}`);
  if (!(state.events >= 1)) fail(`no linked event rendered: ${JSON.stringify(state)}`);
  if (!(state.sources >= 1)) fail(`no governed source rendered: ${JSON.stringify(state)}`);
  if (!state.hasSaadMuadh) fail("the recorded «سعد بن معاذ» leader is missing");
  if (!state.hasAqabah) fail("the Aqabah pledge event is missing");
  if (!state.hasHonestNull) fail("the honest-limits statement is missing");
  if (!(state.eventLinks >= 1)) fail("events do not deep-link into the Seerah database");
  if (state.errorBoundary) fail("the page rendered an error boundary");
  if (state.documentWidth > state.viewport + 1) fail(`horizontal overflow: ${state.documentWidth} > ${state.viewport}`);

  const shot = await session.send("Page.captureScreenshot", { format: "jpeg", quality: 82, fromSurface: true, captureBeyondViewport: false });
  writeFileSync(join(evidenceDir, "seerah-aws.jpg"), Buffer.from(shot.data, "base64"));

  const runtimeErrors = session.events
    .filter((event) => event.method === "Runtime.exceptionThrown")
    .map((event) => ({ text: event.params?.exceptionDetails?.text ?? "unknown" }));
  REPORT.runtimeErrors = runtimeErrors;
  if (runtimeErrors.length) fail(`browser runtime errors: ${JSON.stringify(runtimeErrors)}`);

  writeFileSync(join(evidenceDir, "report.json"), `${JSON.stringify(REPORT, null, 2)}\n`);
  console.log("Al-Aws smoke PASS");
  console.log(JSON.stringify(REPORT));
}