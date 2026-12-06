/**
 * Visual reference parity audit (TRAE slice).
 *
 * For each approved/candidate reference (artifacts/visual-references/**), it
 * loads the reference's target route in the real app at the reference viewport
 * (1672x941), captures the live screenshot, and computes an objective, honest
 * comparison against the reference artwork:
 *
 *   - meanAbsDiff  : average per-channel absolute difference (0..255) on a
 *                    160x90 downscale; LOWER is closer.
 *   - similarity   : 100 * (1 - meanAbsDiff/255)  (%), a coarse signal only.
 *   - histMatch    : average per-channel histogram intersection (16 bins) 0..1.
 *   - avgRef / avgLive : average RGB of each.
 *
 * A reference is a *design target*, not a pixel-exact spec, so these numbers
 * are reported as a coarse signal alongside a side-by-side composite for human
 * judgement - never as a pixel-parity pass/fail.
 *
 * Evidence -> artifacts/visual-parity/ (report.json + <name>-compare.jpg).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH;
if (!chromePath) throw new Error("CHROME_PATH is required");
const refRoot = resolve("artifacts/visual-references");
const evidenceDir = resolve(process.env.PARITY_EVIDENCE_DIR ?? "artifacts/visual-parity");
const profileDir = mkdtempSync(join(tmpdir(), "yra-visual-parity-"));
const debuggingPort = Number(process.env.VISUAL_DEBUG_PORT ?? 9391);
const refPort = Number(process.env.PARITY_REF_PORT ?? 3210);
mkdirSync(evidenceDir, { recursive: true });

const W = 1672;
const H = 941;

const REFS = [
  { ref: "approved/01_home_living_seerah.png", route: "/", label: "home" },
  { ref: "approved/02_sources_archive.png", route: "/sources", label: "sources" },
  { ref: "approved/03_quran_chamber.png", route: "/quran", label: "quran" },
  { ref: "approved/04_hadith_hall.png", route: "/hadith", label: "hadith" },
  { ref: "approved/05_seerah_madinah.png", route: "/seerah", label: "seerah-madinah" },
  { ref: "approved/06_seerah_hijrah.png", route: "/seerah", label: "seerah-hijrah" },
  { ref: "approved/07_seerah_ghazawat.png", route: "/seerah", label: "seerah-ghazawat" },
  { ref: "approved/08_interactive_atlas.png", route: "/atlas", label: "atlas" },
  { ref: "approved/09_seerah_timeline.png", route: "/seerah", label: "seerah-timeline" },
  { ref: "approved/10_seerah_personalities.png", route: "/relationships", label: "personalities" },
  { ref: "approved/11_children_interactive_portal.png", route: "/kids", label: "kids" },
  { ref: "candidates/04_noor_media_theatre.png", route: "/noor", label: "noor" },
];

// --- tiny CORS static server for the reference images (so the canvas is not tainted) ---
const mime = { ".png": "image/png", ".json": "application/json" };
const refServer = createServer((req, res) => {
  try {
    const rel = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/+/, "");
    const full = join(refRoot, normalize(rel));
    if (!full.startsWith(refRoot) || !statSync(full).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": mime[extname(full)] ?? "application/octet-stream", "access-control-allow-origin": "*", "cache-control": "no-store" });
    createReadStream(full).pipe(res);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => refServer.listen(refPort, "127.0.0.1", r));

const child = spawn(chromePath, [
  "--headless=new", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--disable-extensions", "--hide-scrollbars",
  `--remote-debugging-port=${debuggingPort}`, `--user-data-dir=${profileDir}`, `${origin}/`,
], { stdio: ["ignore", "ignore", "inherit"] });

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForDebugger() {
  for (let i = 0; i < 240; i += 1) {
    try { const res = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`); const p = (await res.json()).find((x) => x.type === "page"); if (p?.webSocketDebuggerUrl) return p.webSocketDebuggerUrl; } catch {}
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}
class Session {
  constructor(url) { this.socket = new WebSocket(url); this.id = 1; this.pending = new Map(); }
  async open() { await new Promise((res, rej) => { this.socket.once("open", res); this.socket.once("error", rej); }); this.socket.on("message", (raw) => { const m = JSON.parse(raw.toString()); if (!m.id) return; const p = this.pending.get(m.id); if (!p) return; this.pending.delete(m.id); if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result); }); }
  send(method, params = {}) { const id = this.id++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.socket.send(JSON.stringify({ id, method, params })); }); }
  close() { this.socket.close(); }
}
async function evaluate(s, expression, awaitPromise = true) {
  const r = await s.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "eval failed");
  return r.result.value;
}
async function waitFor(s, expr, label, attempts = 200) { for (let i = 0; i < attempts; i += 1) { const v = await evaluate(s, expr); if (v) return v; await delay(150); } throw new Error(`Timed out waiting for ${label}`); }

/** Average RGB (rounded) of a screenshot data URL, computed in-page. */
async function screenshotAvg(s, dataUrl) {
  return evaluate(s, `(async () => {
    const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("avg load")); im.src = src; });
    const im = await load(${JSON.stringify(dataUrl)});
    const c = document.createElement("canvas"); c.width = 64; c.height = 36;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 64, 36);
    const d = x.getImageData(0, 0, 64, 36).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  })()`);
}

/**
 * Capture only once the page is visually stable: two consecutive frames whose
 * average RGB agree within 3/255 per channel. This makes the comparison
 * independent of per-page entrance animations (a still-animating overlay would
 * otherwise be caught mid-flight and read as a false dark/low-parity page).
 */
async function stableScreenshot(s) {
  let prev = null, shot = null;
  for (let i = 0; i < 8; i += 1) {
    shot = await s.send("Page.captureScreenshot", { format: "jpeg", quality: 78 });
    const avg = await screenshotAvg(s, `data:image/jpeg;base64,${shot.data}`);
    if (prev && Math.max(Math.abs(avg[0] - prev[0]), Math.abs(avg[1] - prev[1]), Math.abs(avg[2] - prev[2])) <= 3) return shot;
    prev = avg; await delay(600);
  }
  return shot;
}

const report = { origin, viewport: { W, H }, generatedAt: new Date().toISOString(), items: [] };
let session;
try {
  session = new Session(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Page.navigate", { url: `${origin}/` });
  await waitFor(session, `location.origin === ${JSON.stringify(new URL(origin).origin)} && document.readyState === "complete"`, "initial");
  await evaluate(session, 'sessionStorage.setItem("yra-splash","1")');
  await session.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await session.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });

  for (const item of REFS) {
    const refUrl = `http://127.0.0.1:${refPort}/${item.ref}`;
    await evaluate(session, `(() => { const k="yra-visual-golden-v1"; const s=JSON.parse(localStorage.getItem(k)||"{}"); localStorage.setItem(k, JSON.stringify({ ...s, theme: "dark", lang: "ar" })); ${item.route === "/quran" ? 'localStorage.setItem("quran-last-position-v1", JSON.stringify({surah:1,ayah:1}));' : ""} })()`);
    await session.send("Page.navigate", { url: `${origin}${item.route}` });
    await waitFor(session, `document.readyState === "complete" && (document.querySelector(".vg-shell main")?.innerText || "").trim().length > 0`, item.route, 300).catch(() => {});
    // Let cinematic entrance overlays clear and every plate/artwork image decode
    // before capturing, so the comparison reflects the settled resting state.
    // A still-loading plate behind a dark veil would otherwise read as a very
    // dark, low-parity page — an artifact of capture timing, not of the design.
    await waitFor(session, `!document.querySelector('[data-visual="world-entrance"]')`, "entrance-cleared", 40).catch(() => {});
    await waitFor(session, `Array.from(document.images).every((im) => im.complete && im.naturalWidth > 0)`, "images-decoded", 40).catch(() => {});
    await waitFor(session, `document.fonts && document.fonts.status === "loaded"`, "fonts", 20).catch(() => {});
    await delay(400);
    const shot = await stableScreenshot(session);
    const dataUrl = `data:image/jpeg;base64,${shot.data}`;
    const result = await evaluate(session, `(async () => {
      const load = (src, cors) => new Promise((res, rej) => { const im = new Image(); if (cors) im.crossOrigin = "anonymous"; im.onload = () => res(im); im.onerror = () => rej(new Error("img " + src.slice(0,40))); im.src = src; });
      const [ref, live] = await Promise.all([ load(${JSON.stringify(refUrl)}, true), load(${JSON.stringify(dataUrl)}, false) ]);
      const sw = 160, sh = 90;
      const px = (im) => { const c = document.createElement("canvas"); c.width = sw; c.height = sh; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, sw, sh); return x.getImageData(0, 0, sw, sh).data; };
      const a = px(ref), b = px(live);
      let diff = 0, ar=[0,0,0], al=[0,0,0]; const bins = 16; const hr=[[],[],[]], hl=[[],[],[]];
      for (const ch of [0,1,2]) { hr[ch] = new Array(bins).fill(0); hl[ch] = new Array(bins).fill(0); }
      const n = sw*sh;
      for (let i=0;i<n;i++){ const o=i*4; for (const ch of [0,1,2]){ const rv=a[o+ch], lv=b[o+ch]; diff += Math.abs(rv-lv); ar[ch]+=rv; al[ch]+=lv; hr[ch][Math.min(bins-1, rv>>4)]++; hl[ch][Math.min(bins-1, lv>>4)]++; } }
      const meanAbsDiff = diff/(n*3); ar=ar.map(v=>Math.round(v/n)); al=al.map(v=>Math.round(v/n));
      let hist=0; for (const ch of [0,1,2]) for (let k=0;k<bins;k++) hist += Math.min(hr[ch][k], hl[ch][k]); const histMatch = hist/(3*n);
      // composite: ref left, live right, at reference size
      const cw=${W}, ch2=${H}; const cc=document.createElement("canvas"); cc.width=cw*2+8; cc.height=ch2; const cx=cc.getContext("2d");
      cx.fillStyle="#111"; cx.fillRect(0,0,cc.width,cc.height);
      cx.drawImage(ref, 0, 0, cw, ch2); cx.drawImage(live, cw+8, 0, cw, ch2);
      return { meanAbsDiff: Number(meanAbsDiff.toFixed(2)), similarity: Number((100*(1-meanAbsDiff/255)).toFixed(1)), histMatch: Number(histMatch.toFixed(3)), avgRef: ar, avgLive: al, composite: cc.toDataURL("image/jpeg", 0.72) };
    })()`);
    writeFileSync(join(evidenceDir, `${item.label}-compare.jpg`), Buffer.from(result.composite.split(",")[1], "base64"));
    delete result.composite;
    const metrics = result;
    report.items.push({ ...item, ...metrics, compare: `${item.label}-compare.jpg`, ok: true });
    console.log(`${item.label}: sim=${metrics.similarity}% hist=${metrics.histMatch} avgRef=${metrics.avgRef.join(",")} avgLive=${metrics.avgLive.join(",")}`);
  }
  report.ok = true;
} catch (error) {
  report.ok = false;
  report.error = String(error?.message ?? error);
  console.error("PARITY ERROR:", report.error);
} finally {
  writeFileSync(join(evidenceDir, "report.json"), JSON.stringify(report, null, 2));
  try { session?.close(); } catch {}
  child.kill();
  refServer.close();
}
console.log(JSON.stringify({ ok: report.ok, compared: report.items.length }));
process.exit(report.ok ? 0 : 1);
