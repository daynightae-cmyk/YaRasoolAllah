/**
 * Visual & responsive audit matrix (TRAE slice).
 *
 * Captures and measures the real application across:
 *   - viewports:  360 / 390 / 768 / 1024 / 1440 / 1920
 *   - direction:  RTL (ar) and LTR (en)
 *   - theme:      dark and light
 *
 * For each cell it records the hydrated direction/theme/lang, the document
 * width vs viewport (horizontal overflow), the body font family, heading count
 * and whether the shell rendered content — then writes a screenshot and a
 * JSON report to artifacts/visual-audit/.
 *
 * This is evidence for the reference/responsive/RTL/dark-light audit. It does
 * not assert pixel parity with the approved references; it proves the layout
 * hydrates correctly and does not overflow at any tested size.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import WebSocket from "ws";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath = process.env.CHROME_PATH;
if (!chromePath) throw new Error("CHROME_PATH is required");
const evidenceDir = resolve(process.env.VISUAL_EVIDENCE_DIR ?? "artifacts/visual-audit");
const profileDir = mkdtempSync(join(tmpdir(), "yra-visual-matrix-"));
const debuggingPort = Number(process.env.VISUAL_DEBUG_PORT ?? 9371);
mkdirSync(evidenceDir, { recursive: true });

const CORE = ["/", "/library", "/quran", "/seerah"];
const ROUTES = ["/", "/library", "/quran", "/hadith", "/seerah", "/atlas", "/sources", "/relationships"];

const pathFilter = (process.env.MATRIX_PATHS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const want = (p) => pathFilter.length === 0 || pathFilter.includes(p);

const cases = [];
for (const path of ROUTES) {
  if (!want(path)) continue;
  for (const width of [1440, 390]) {
    for (const theme of ["dark", "light"]) {
      for (const lang of ["ar", "en"]) {
        cases.push({ path, width, height: width <= 500 ? 844 : 1000, theme, lang });
      }
    }
  }
}
for (const path of CORE) {
  if (!want(path)) continue;
  for (const width of [360, 768, 1024, 1920]) {
    cases.push({ path, width, height: width <= 500 ? 844 : 1000, theme: "dark", lang: "ar" });
  }
}

const name = (c) => `${c.path === "/" ? "home" : c.path.replace(/\//g, "")}-${c.width}-${c.theme}-${c.lang}.jpg`;

const child = spawn(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--no-first-run",
  "--no-default-browser-check",
  "--remote-debugging-address=127.0.0.1",
  "--disable-background-networking",
  "--disable-extensions",
  "--hide-scrollbars",
  `--remote-debugging-port=${debuggingPort}`,
  `--user-data-dir=${profileDir}`,
  `${origin}/`,
], { stdio: ["ignore", "ignore", "inherit"] });

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDebugger() {
  for (let i = 0; i < 240; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
      const pages = await res.json();
      const page = pages.find((p) => p.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* starting */ }
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class Session {
  constructor(url) { this.socket = new WebSocket(url); this.id = 1; this.pending = new Map(); }
  async open() {
    await new Promise((res, rej) => { this.socket.once("open", res); this.socket.once("error", rej); });
    this.socket.on("message", (raw) => {
      const m = JSON.parse(raw.toString());
      if (!m.id) return;
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.socket.send(JSON.stringify({ id, method, params })); });
  }
  close() { this.socket.close(); }
}

async function evaluate(session, expression, awaitPromise = false) {
  const r = await session.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "eval failed");
  return r.result.value;
}
async function waitFor(session, expr, label, attempts = 80) {
  for (let i = 0; i < attempts; i += 1) { const v = await evaluate(session, expr, true); if (v) return v; await delay(150); }
  throw new Error(`Timed out waiting for ${label}`);
}

let session;
const report = { origin, generatedAt: new Date().toISOString(), cases: [] };
try {
  session = new Session(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Page.navigate", { url: `${origin}/` });
  await waitFor(session, `location.origin === ${JSON.stringify(new URL(origin).origin)} && document.readyState === "complete"`, "initial");
  await evaluate(session, 'sessionStorage.setItem("yra-splash", "1")');
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  });

  for (const c of cases) {
    await evaluate(session, `(() => {
      const key = "yra-visual-golden-v1";
      const saved = JSON.parse(localStorage.getItem(key) || "{}");
      localStorage.setItem(key, JSON.stringify({ ...saved, theme: ${JSON.stringify(c.theme)}, lang: ${JSON.stringify(c.lang)} }));
      ${c.path === "/quran" ? 'localStorage.setItem("quran-last-position-v1", JSON.stringify({ surah: 1, ayah: 1 }));' : ""}
    })()`);
    await session.send("Emulation.setDeviceMetricsOverride", {
      width: c.width, height: c.height, deviceScaleFactor: 1, mobile: c.width < 500,
    });
    await session.send("Page.navigate", { url: `${origin}${c.path}` });
    await waitFor(session, `document.readyState === "complete" && (document.querySelector(".vg-shell main")?.innerText || "").trim().length > 0`, c.path, 300);
    await delay(350);
    const geometry = await evaluate(session, `(() => {
      const shell = document.querySelector(".vg-shell");
      const main = shell?.querySelector("main");
      return {
        dir: shell?.getAttribute("dir") ?? null,
        theme: shell?.getAttribute("data-theme") ?? null,
        lang: shell?.getAttribute("data-lang") ?? null,
        viewport: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyFont: getComputedStyle(document.body).fontFamily,
        h1Count: document.querySelectorAll("h1").length,
        h1Texts: [...document.querySelectorAll("h1")].map((h) => {
          const chain = [];
          let el = h.parentElement;
          for (let i = 0; i < 5 && el; i += 1) { chain.push(el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : "")); el = el.parentElement; }
          return { t: (h.innerText || "").slice(0, 28), inMain: !!h.closest("main"), chain: chain.join(" < ") };
        }),
        textLen: (main?.innerText || "").trim().length,
      };
    })()`);
    const shot = await session.send("Page.captureScreenshot", { format: "jpeg", quality: 70 });
    writeFileSync(join(evidenceDir, name(c)), Buffer.from(shot.data, "base64"));
    const expectedLang = c.lang;
    const expectedDir = c.lang === "ar" ? "rtl" : "ltr";
    const entry = {
      ...c, file: name(c),
      overflow: geometry.documentWidth > geometry.viewport + 1,
      hydratedCorrectly: geometry.lang === expectedLang && geometry.theme === c.theme && geometry.dir === expectedDir,
      geometry,
    };
    report.cases.push(entry);
    if (!entry.hydratedCorrectly) throw new Error(`${name(c)} did not hydrate: ${JSON.stringify(geometry)}`);
    if (entry.overflow) throw new Error(`${name(c)} overflows horizontally: ${geometry.documentWidth} > ${geometry.viewport}`);
  }
  report.ok = true;
} catch (error) {
  report.ok = false;
  report.error = String(error?.message ?? error);
} finally {
  writeFileSync(join(evidenceDir, "report.json"), JSON.stringify(report, null, 2));
  try { session?.close(); } catch { /* ignore */ }
  child.kill();
}
console.log(JSON.stringify({ ok: report.ok, captured: report.cases.length, error: report.error ?? null, evidenceDir }));
process.exit(report.ok ? 0 : 1);
