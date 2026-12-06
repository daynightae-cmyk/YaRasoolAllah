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
  // CDP releases the points named in the touchEnd payload. Sending an empty
  // array leaves the finger logically down, and the next gesture is then
  // read as a second finger instead of a fresh one.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id: 0, x: Math.round(marker.x), y: Math.round(marker.y), force: 1 }] });
  const selected = await waitFor(cdp, `(() => { const m=document.querySelector('[data-marker="${marker.id}"]'); return m?.getAttribute('aria-pressed') === 'true' ? {id:m.dataset.marker,ariaPressed:m.getAttribute('aria-pressed')} : null })()`, "tapped marker selection", 5000);
  report.steps.markerTap = { tapped: marker.id, result: selected };

  const transform = () => cdp.evaluate(`document.querySelector('[role="region"]')?.firstElementChild?.style.transform ?? ""`);
  const startTransform = await transform();
  const pinchLeft = { x: midX - 30, y: midY };
  const pinchRight = { x: midX + 30, y: midY };
  const pinchSpreadLeft = { x: midX - 64, y: midY - 7 };
  const pinchSpreadRight = { x: midX + 64, y: midY + 7 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 0, ...pinchLeft }, { id: 1, ...pinchRight }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ id: 0, ...pinchSpreadLeft }, { id: 1, ...pinchSpreadRight }] });
  await delay(160);
  const pinched = await transform();
  if (pinched === startTransform) throw new Error(`Two-finger pinch did not change map transform: ${pinched}`);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id: 0, ...pinchSpreadLeft }, { id: 1, ...pinchSpreadRight }] });
  report.steps.pinch = { before: startTransform, after: pinched };

  // A fresh single finger after pinch end must pan from the current transform.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 0, x: midX, y: midY }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ id: 0, x: midX + 24, y: midY + 13 }] });
  await delay(100);
  const panned = await transform();
  if (panned === pinched) throw new Error(`One-finger pan after pinch did not update the map: ${pinched}`);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id: 0, x: midX + 24, y: midY + 13 }] });
  report.steps.panAfterPinch = { before: pinched, after: panned };

  // ---- The place table the Seerah world exit asks for --------------------
  // `/atlas?table=open` used to be an inert parameter: the reader landed in
  // the campaign theatre with no idea what was asked for. It must now open
  // the schematic place table, paint every documented pin, and declare the
  // stations that span several places instead of dropping them.
  await cdp.send("Page.navigate", { url: `${origin}/atlas?table=open` });
  await waitFor(cdp, `!!document.querySelector('[data-mode="places"]')`, "atlas place table");
  // The institutional shell scrolls inside its own content column, and the
  // stage card is taller than a phone. The map itself is the element that
  // must be brought into the reader's view.
  await cdp.evaluate(`document.querySelector('[data-mode="places"] [role="region"]')?.scrollIntoView({ block: "center", behavior: "instant" }); true`);
  await delay(250);
  const table = await cdp.evaluate(`(() => {
    const stage = document.querySelector('[data-mode="places"]');
    const ledger = document.querySelector('[aria-label="أعداد الأطلس المسجلة"] strong');
    const routes = document.querySelector('[data-visual="atlas-composite-routes"]');
    const region = stage.querySelector('[role="region"]');
    // The visible box is the scrolling column of the shell, not the window.
    let scroller = region?.parentElement;
    while (scroller) {
      const style = getComputedStyle(scroller);
      if (/(auto|scroll)/.test(style.overflowY) && scroller.scrollHeight > scroller.clientHeight) break;
      scroller = scroller.parentElement;
    }
    const box = (scroller ?? document.scrollingElement).getBoundingClientRect();
    return {
      pins: [...stage.querySelectorAll('[data-marker]')].map((pin) => pin.dataset.marker),
      ledger: ledger ? ledger.textContent.trim() : "",
      routeCount: routes ? routes.querySelectorAll(':scope > ul > li').length : 0,
      routeLinks: routes ? [...routes.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [],
      routeNote: routes ? routes.querySelector('p')?.textContent?.trim() ?? "" : "",
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      // true = the document fits the viewport (no horizontal overflow).
      fitsViewport: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      visible: { top: Math.round(box.top), bottom: Math.round(box.bottom) },
    };
  })()`);
  const toNumber = (text) =>
    Number(
      String(text)
        .replace(/[^٠-٩0-9]/g, "")
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)),
    );
  const ledgerNumber = toNumber(table.ledger);
  if (!ledgerNumber) throw new Error(`The atlas ledger does not state a pin count: ${JSON.stringify(table)}`);
  if (table.pins.length !== ledgerNumber) {
    throw new Error(`The place table paints ${table.pins.length} pins while the ledger states ${ledgerNumber}`);
  }
  if (table.pins.length < 12) {
    throw new Error(`The place table lost the documented stations: ${table.pins.length} pins`);
  }
  if (table.routeCount < 1) throw new Error("The stations that span several places are not declared");
  // The page itself states the coverage: the declared routes and the painted
  // pins must account for every station the chapters record — nothing may be
  // painted twice, and nothing may disappear between the two lists.
  const statedRoutes = toNumber(table.routeNote.split("من أصل")[0]);
  const statedTotal = toNumber(table.routeNote.split("من أصل")[1] ?? "");
  if (statedRoutes !== table.routeCount) {
    throw new Error(`The route board states ${statedRoutes} routes while it lists ${table.routeCount}`);
  }
  if (statedTotal !== table.pins.length + table.routeCount) {
    throw new Error(
      `The route board states ${statedTotal} stations while the page shows ${table.pins.length} pins and ${table.routeCount} routes`,
    );
  }
  if (!table.routeLinks.every((href) => href && href.startsWith("/seerah?chapter="))) {
    throw new Error(`A declared route does not open its station: ${JSON.stringify(table.routeLinks)}`);
  }
  if (!table.fitsViewport) {
    throw new Error(`The place table overflows the phone viewport: ${JSON.stringify({ scrollWidth: table.scrollWidth, clientWidth: table.clientWidth })}`);
  }
  report.steps.placeTable = table;

  // A pin of the place table must be really tappable on a phone.
  const tablePin = await cdp.evaluate(`(() => {
    const stage = document.querySelector('[data-mode="places"]');
    const region = stage.querySelector('[role="region"]');
    let scroller = region?.parentElement;
    while (scroller) {
      const style = getComputedStyle(scroller);
      if (/(auto|scroll)/.test(style.overflowY) && scroller.scrollHeight > scroller.clientHeight) break;
      scroller = scroller.parentElement;
    }
    const box = (scroller ?? document.scrollingElement).getBoundingClientRect();
    const candidates = [...stage.querySelectorAll('[data-marker]')].filter((pin) => {
      const rect = pin.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom;
    });
    for (const pin of candidates) {
      const rect = pin.getBoundingClientRect();
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      const top = document.elementFromPoint(x, y);
      const owner = top && top.closest ? top.closest('[data-marker]') : null;
      if (owner === pin) return { id: pin.dataset.marker, x, y };
    }
    return null;
  })()`);
  if (!tablePin) throw new Error("No place-table pin is directly hittable on the phone");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 0, x: Math.round(tablePin.x), y: Math.round(tablePin.y), force: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id: 0, x: Math.round(tablePin.x), y: Math.round(tablePin.y), force: 1 }] });
  const tableSelection = await waitFor(
    cdp,
    `(() => { const pin = document.querySelector('[data-marker="${tablePin.id}"]'); const card = document.querySelector('[data-visual="atlas-place-evidence"]'); return pin?.getAttribute('aria-pressed') === 'true' && card ? { id: pin.dataset.marker, card: card.innerText.split('\\n')[1] ?? '' } : null; })()`,
    "place-table pin selection",
    8000,
  );
  report.steps.placeTablePin = tableSelection;
  const tableShot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true });
  writeFileSync(join(output, "atlas-mobile-place-table.jpg"), Buffer.from(tableShot.data, "base64"));

  // ---- The narrative walk: a real touch on "المحطة التالية" --------------
  // The header controls live below the plate in the phone flow, so the walk
  // must be brought into the reader's view before it can be tapped.
  await cdp.evaluate(`document.querySelector('[data-visual="atlas-narrative-walk"]')?.scrollIntoView({ block: "center", behavior: "instant" }); true`);
  await delay(250);
  const walkStep = await cdp.evaluate(`(() => {
    const walk = document.querySelector('[data-visual="atlas-narrative-walk"]');
    if (!walk) return null;
    const status = walk.querySelector('[data-visual="atlas-narrative-position"]');
    const buttons = [...walk.querySelectorAll('button')];
    const next = buttons[buttons.length - 1];
    if (!next || next.disabled) return null;
    const rect = next.getBoundingClientRect();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const top = document.elementFromPoint(x, y);
    const hittable = Boolean(top && top.closest('button') === next);
    return { text: status ? status.textContent.trim() : '', x, y, hittable };
  })()`);
  if (!walkStep) throw new Error("The narrative walk is missing or offers no next station on the phone");
  if (!walkStep.hittable) throw new Error("The narrative walk's next control is not hittable on the phone");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 0, x: Math.round(walkStep.x), y: Math.round(walkStep.y), force: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id: 0, x: Math.round(walkStep.x), y: Math.round(walkStep.y), force: 1 }] });
  const walkAfter = await waitFor(
    cdp,
    `(() => {
      const walk = document.querySelector('[data-visual="atlas-narrative-walk"]');
      const status = walk?.querySelector('[data-visual="atlas-narrative-position"]');
      const selected = document.querySelector('[data-marker][aria-pressed="true"]');
      const params = new URLSearchParams(location.search);
      const next = { text: status ? status.textContent.trim() : '', pin: selected ? selected.dataset.marker : '', place: params.get('place') ?? '' };
      return next.text && next.text !== ${JSON.stringify(walkStep.text)} ? next : null;
    })()`,
    "the narrative walk moved to the next station",
    8000,
  );
  if (!walkAfter.pin) throw new Error("The narrative walk moved without selecting a station");
  if (!walkAfter.place) throw new Error("The narrative walk did not write the station into the address");
  report.steps.narrativeWalk = { before: walkStep.text, after: walkAfter.text, pin: walkAfter.pin, place: walkAfter.place };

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
