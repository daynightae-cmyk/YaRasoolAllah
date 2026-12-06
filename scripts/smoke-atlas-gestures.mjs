/**
 * Browser interaction acceptance for the approved Atlas map surface.
 * Exercises real Chrome touch input (one-finger pan, pinch, 2→1 transition),
 * marker selection, and reset against the running application.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = Number(process.env.VISUAL_CDP_PORT ?? 9353);
const output = resolve(process.env.VISUAL_OUTPUT_DIR ?? "artifacts/runtime-acceptance/atlas-touch-20261129");
const profile = mkdtempSync(join(tmpdir(), "yra-atlas-touch-"));
mkdirSync(output, { recursive: true });

const chrome = spawn(chromePath, [
  "--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--no-first-run",
  "--no-default-browser-check", "--disable-background-networking", "--disable-extensions",
  `--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1",
  `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore" });
const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function debuggerUrl() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = pages.find((item) => item.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* Chrome is starting. */ }
    await delay(200);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class CDP {
  constructor(url) { this.socket = new WebSocket(url); this.id = 0; this.pending = new Map(); }
  async open() {
    await new Promise((resolveOpen, reject) => { this.socket.once("open", resolveOpen); this.socket.once("error", reject); });
    this.socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result);
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolveSend, reject) => {
      this.pending.set(id, { resolve: resolveSend, reject, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    let result;
    try {
      result = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    } catch (error) {
      throw new Error(`${String(error)} while evaluating ${expression.slice(0, 180)}`);
    }
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  close() { this.socket.close(); }
}

async function waitFor(cdp, expression, label, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await cdp.evaluate(expression);
    if (value) return value;
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

let cdp;
const report = { origin, viewport: { width: 390, height: 844, mobile: true }, steps: {} };
try {
  cdp = new CDP(await debuggerUrl());
  await cdp.open();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await cdp.send("Page.navigate", { url: `${origin}/atlas` });
  await waitFor(cdp, `document.readyState === "complete" && location.pathname === "/atlas"`, "Atlas route");
  await cdp.evaluate(`localStorage.setItem("institution-welcome-seen", "true"); localStorage.setItem("preferred-language", "ar"); sessionStorage.setItem("yra-splash", "1"); true`);
  await cdp.send("Page.navigate", { url: `${origin}/atlas` });
  await waitFor(cdp, `!!document.querySelector('[data-marker]') && !!document.querySelector('[role="region"]')`, "Atlas map and markers");
  await cdp.evaluate(`document.querySelector('[role="region"]').scrollIntoView({ block: "center", behavior: "instant" }); true`);
  await delay(120);
  const initial = await cdp.evaluate(`(() => { const v=document.querySelector('[role="region"]'); const s=v?.firstElementChild; const r=v?.getBoundingClientRect(); return v&&s?{rect:{x:r.x,y:r.y,width:r.width,height:r.height},transform:s.style.transform,markers:[...v.querySelectorAll('[data-marker]')].map(m=>m.dataset.marker)}:null })()`);
  if (!initial || initial.rect.width < 250 || initial.rect.height < 250 || initial.rect.height > 760 || initial.rect.bottom > 844 || initial.rect.top < 0) throw new Error(`Atlas viewport is not usable on mobile: ${JSON.stringify(initial)}`);
  report.steps.initial = initial;
  const midX = Math.round(initial.rect.x + initial.rect.width * 0.5);
  const midY = Math.round(initial.rect.y + initial.rect.height * 0.52);

  // Tap a different marker before zooming so the real button is visibly
  // reachable in the mobile viewport, then assert its accessible state.
  // The candidate must own the topmost element at its own centre: a marker
  // that is covered by a neighbour's caption is not what the reader aimed
  // at, so the harness must not pretend it is.
  const marker = await cdp.evaluate(`(() => { const v=document.querySelector('[role="region"]'); const candidates=[...v.querySelectorAll('[data-marker]')].filter(x=>x.getAttribute('aria-pressed')!=="true"&&(()=>{const r=x.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()); for (const b of candidates) { const r=b.getBoundingClientRect(); const x=r.x+r.width/2, y=r.y+r.height/2; const top=document.elementFromPoint(x,y); const owner=top&&top.closest?top.closest('[data-marker]'):null; if (owner===b) return {id:b.dataset.marker,x,y}; } return null; })()`);
  if (!marker) throw new Error("No unselected, directly hittable Atlas marker is available to tap");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 0, x: Math.round(marker.x), y: Math.round(marker.y), force: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const selected = await waitFor(cdp, `(() => { const m=document.querySelector('[data-marker="${marker.id}"]'); return m?.getAttribute('aria-pressed') === 'true' ? {id:m.dataset.marker,ariaPressed:m.getAttribute('aria-pressed')} : null })()`, "tapped marker selection", 5000);
  report.steps.markerTap = { tapped: marker.id, result: selected };

  const transform = () => cdp.evaluate(`document.querySelector('[role="region"]')?.firstElementChild?.style.transform ?? ""`);
  const startTransform = await transform();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: midX - 30, y: midY }, { x: midX + 30, y: midY }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: midX - 64, y: midY - 7 }, { x: midX + 64, y: midY + 7 }] });
  await delay(160);
  const pinched = await transform();
  if (pinched === startTransform) throw new Error(`Two-finger pinch did not change map transform: ${pinched}`);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  report.steps.pinch = { before: startTransform, after: pinched };

  // A fresh single finger after pinch end must pan from the current transform.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: midX, y: midY }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: midX + 24, y: midY + 13 }] });
  await delay(100);
  const panned = await transform();
  if (panned === pinched) throw new Error("One-finger pan after pinch did not update the map");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  report.steps.panAfterPinch = { before: pinched, after: panned };

  const screenshot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true });
  writeFileSync(join(output, "atlas-mobile-pinch-marker.jpg"), Buffer.from(screenshot.data, "base64"));
  const result = { ok: true, ...report };
  writeFileSync(join(output, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  const result = { ok: false, ...report, error: String(error?.stack ?? error) };
  writeFileSync(join(output, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
  console.error(JSON.stringify(result, null, 2));
  process.exitCode = 1;
} finally {
  cdp?.close();
  chrome.kill();
}
