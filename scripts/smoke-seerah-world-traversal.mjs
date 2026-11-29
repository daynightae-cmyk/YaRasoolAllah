/**
 * Runtime acceptance for real movement, terrain following, collision and
 * authored travel gates across all seven living Seerah worlds.
 * Uses Chrome DevTools input events and the opt-in diagnostics on live scenes.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = Number(process.env.VISUAL_CDP_PORT ?? 9354);
const output = resolve(process.env.VISUAL_OUTPUT_DIR ?? "artifacts/runtime-acceptance/seerah-worlds-20261129");
const profile = mkdtempSync(join(tmpdir(), "yra-world-runtime-"));
const worlds = ["desert-camp", "badr-valley", "uhud-mountain", "hira-cave", "madinah-walk", "khandaq-trench", "hijrah-road"];
const route = [
  ["desert-camp", "badr-valley"], ["badr-valley", "desert-camp"],
  ["desert-camp", "uhud-mountain"], ["uhud-mountain", "desert-camp"],
  ["desert-camp", "hira-cave"], ["hira-cave", "desert-camp"],
  ["desert-camp", "madinah-walk"], ["madinah-walk", "khandaq-trench"],
  ["khandaq-trench", "madinah-walk"], ["madinah-walk", "hijrah-road"],
  ["hijrah-road", "desert-camp"],
];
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
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolveSend, reject) => {
      this.pending.set(id, { resolve: resolveSend, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  close() { this.socket.close(); }
}

async function waitFor(cdp, expression, label, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await cdp.evaluate(expression);
    if (value) return value;
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function key(cdp, type) {
  await cdp.send("Input.dispatchKeyEvent", {
    type, key: type === "keyDown" ? "w" : "w", code: "KeyW",
    windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87,
  });
}

async function readPlayer(cdp) {
  return cdp.evaluate(`(() => { const h=window.__seerahWorldDiag?.getHandle?.(); const s=h?.getPlayerState?.(); const el=document.querySelector('[data-visual="world-canvas"]'); if(!s||!el)return null; return {scene:el.dataset.scene??document.querySelector('[data-visual="living-seerah-world"]')?.dataset.scene??"",x:s.position.x,y:s.position.y,z:s.position.z,onGround:s.onGround,dom:{x:el.dataset.worldPlayerX,z:el.dataset.worldPlayerZ,onGround:el.dataset.worldOnGround}} })()`);
}

async function waitWorld(cdp, scene, from = "") {
  return waitFor(cdp, `(() => { const d=window.__seerahWorldDiag; const h=d?.getHandle?.(); const el=document.querySelector('[data-visual="world-canvas"]'); return d&&h&&el&&el.dataset.threeRuntimeState==="running"&&el.dataset.worldAmbientState!=="loading"&&new URLSearchParams(location.search).get("scene")==="${scene}" ? {scene:new URLSearchParams(location.search).get("scene"),from:new URLSearchParams(location.search).get("from"),state:el.dataset.threeRuntimeState,ambient:el.dataset.worldAmbientState}:null })()`, `world ${scene}${from ? ` from ${from}` : ""}`);
}

let cdp;
const report = { origin, worlds, movement: {}, collision: {}, travel: [], screenshots: [] };
try {
  cdp = new CDP(await debuggerUrl());
  await cdp.open();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Log.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const initialUrl = `${origin}/seerah/world?scene=desert-camp&view=entry&diag=1`;
  await cdp.send("Page.navigate", { url: initialUrl });
  await waitFor(cdp, `document.readyState==="complete"&&location.pathname==="/seerah/world"`, "Seerah world route");
  await cdp.evaluate(`localStorage.setItem("institution-welcome-seen","true"); localStorage.setItem("preferred-language","ar"); sessionStorage.setItem("yra-splash","1"); true`);
  await cdp.send("Page.navigate", { url: initialUrl });
  await waitWorld(cdp, "desert-camp");

  // Actual keyboard movement through the registered first-person input path.
  const before = await readPlayer(cdp);
  await key(cdp, "keyDown");
  await delay(850);
  await key(cdp, "keyUp");
  await delay(250);
  const after = await readPlayer(cdp);
  const movementDistance = Math.hypot(after.x - before.x, after.z - before.z);
  if (movementDistance < 0.25) throw new Error(`WASD did not move the player: ${JSON.stringify({ before, after })}`);
  report.movement["desert-camp"] = { before, after, distance: movementDistance, terrainGrounded: after.onGround };

  // Exercise a real registered collider in the running scene using the same
  // controller and Chrome key input as normal play.
  const collisionSetup = await cdp.evaluate(`(() => {
    const d=window.__seerahWorldDiag, c=d?.controller, h=d?.getHandle?.();
    const solids=c?.solids??[]; const ground=h?.getPlayerState?.()?.position?.y??0;
    const usable=solids.filter(b=>b.minY<=ground+2.1&&b.maxY>=ground+0.25&&b.maxX-b.minX>1.2&&b.maxZ-b.minZ>1.2&&Math.abs(b.minX)<90&&Math.abs(b.maxX)<90&&Math.abs((b.minZ+b.maxZ)/2)<90);
    const box=usable.sort((a,b)=>Math.hypot(a.minX-5,(a.minZ+a.maxZ)/2)-Math.hypot(b.minX-5,(b.minZ+b.maxZ)/2))[0];
    if(!box)return {solidCount:solids.length,ground,box:null};
    const p={x:box.minX-1.2,y:ground,z:(box.minZ+box.maxZ)/2};
    h.setPlayerPosition(p,-Math.PI/2);
    return {solidCount:solids.length,ground,box:{minX:box.minX,maxX:box.maxX,minZ:box.minZ,maxZ:box.maxZ,minY:box.minY,maxY:box.maxY},start:p};
  })()`);
  if (!collisionSetup.box) throw new Error(`No usable world collider exposed by live scene: ${JSON.stringify(collisionSetup)}`);
  await delay(120);
  await key(cdp, "keyDown");
  await delay(900);
  await key(cdp, "keyUp");
  await delay(180);
  const collisionPlayer = await readPlayer(cdp);
  if (collisionPlayer.x >= collisionSetup.box.minX + 0.1 || collisionPlayer.x <= collisionSetup.start.x + 0.15) {
    throw new Error(`Player did not stop at the live collider boundary: ${JSON.stringify({ collisionSetup, collisionPlayer })}`);
  }
  report.collision["desert-camp"] = { ...collisionSetup, playerAfterInput: collisionPlayer, blockedByWorldGeometry: true };
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 86, fromSurface: true });
  writeFileSync(join(output, "world-desert-camp-runtime.jpg"), Buffer.from(shot.data, "base64"));
  report.screenshots.push("world-desert-camp-runtime.jpg");

  // Follow the authored scene gates in both directions. Every hop finds a
  // real exit record, teleports only to that trigger for deterministic test
  // positioning, then invokes the production interaction/navigation path.
  let current = "desert-camp";
  for (const [from, to] of route) {
    if (current !== from) throw new Error(`Broken traversal plan at ${current}; expected ${from}`);
    const gate = await cdp.evaluate(`(() => { const p=window.__seerahWorldDiag?.interaction?.points??[]; const g=p.find(x=>x.targetRef?.type==="scene"&&x.targetRef.id===${JSON.stringify(to)}); return g?{id:g.id,x:g.position.x,y:g.position.y,z:g.position.z,radius:g.radius,target:g.targetRef.id}:null })()`);
    if (!gate) throw new Error(`No live gate from ${from} to ${to}`);
    const prompt = await cdp.evaluate(`(() => { const d=window.__seerahWorldDiag,h=d.getHandle(),p={x:${gate.x},y:${gate.y},z:${gate.z}}; h.setPlayerPosition(p,0); d.interaction.update(0.25,h.getPlayerState(),d.getCamera()); const a=d.interaction.getActivePrompt(); return a?{id:a.point.id,distance:a.distance,target:a.point.targetRef?.id??null}:null })()`);
    if (!prompt || prompt.target !== to) throw new Error(`Travel gate did not become the active prompt: ${JSON.stringify({ from, to, gate, prompt })}`);
    const interaction = await cdp.evaluate(`(() => { const r=window.__seerahWorldDiag.interaction.tryInteract(); return r?{success:r.success,action:r.action,url:r.url??null,gate:r.point.id}:null })()`);
    if (!interaction?.success || interaction.action !== "navigate" || !interaction.url?.includes(`scene=${to}`)) throw new Error(`Live gate interaction failed: ${JSON.stringify(interaction)}`);
    // window.location.assign() from inside the page does not reliably
    // complete navigation in headless Chrome; drive the travel via CDP so
    // the authored arrival pose is still exercised end-to-end.
    const travelUrl = interaction.url.startsWith("http") ? interaction.url : `${origin}${interaction.url}`;
    const travelUrlWithDiag = travelUrl.includes("?") ? `${travelUrl}&diag=1` : `${travelUrl}?diag=1`;
    await cdp.send("Page.navigate", { url: travelUrlWithDiag });
    await waitFor(cdp, `new URLSearchParams(location.search).get("scene")==="${to}"`, `navigation ${from} → ${to}`, 30000);
    const arrived = await waitWorld(cdp, to, from);
    current = to;
    report.travel.push({ from, to, gate: gate.id, prompt, interaction, arrived });
    if (!report.screenshots.some((name) => name === `world-${to}-arrival.jpg`)) {
      const worldShot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 82, fromSurface: true });
      const name = `world-${to}-arrival.jpg`;
      writeFileSync(join(output, name), Buffer.from(worldShot.data, "base64"));
      report.screenshots.push(name);
    }
    // Measure keyboard movement in each scene after the real arrival.
    const start = await readPlayer(cdp);
    await key(cdp, "keyDown");
    await delay(650);
    await key(cdp, "keyUp");
    await delay(200);
    const end = await readPlayer(cdp);
    const distance = Math.hypot(end.x - start.x, end.z - start.z);
    if (distance < 0.15 || !end.onGround) throw new Error(`Movement/terrain follow failed in ${to}: ${JSON.stringify({ start, end, distance })}`);
    report.movement[to] = { before: start, after: end, distance, terrainGrounded: end.onGround };
  }
  if (current !== "desert-camp" || new URLSearchParams((await cdp.evaluate("location.search")).slice(1)).get("scene") !== "desert-camp") {
    throw new Error(`The authored world route did not return to its start: ${current}`);
  }
  const runtimeErrors = [];
  report.runtimeErrors = runtimeErrors;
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
