/**
 * capture-world-evidence.mjs — CDP screenshot harness for the living Seerah worlds.
 *
 * Drives Chrome through the Chrome DevTools Protocol and captures one JPEG per
 * (world, viewpoint, viewport) combination. Worlds are rendered by Three.js on
 * `http://127.0.0.1:3000/seerah/world?scene=<id>&view=<view>`, where the `view`
 * query (`entry | road | landmark | landscape`) places the camera at an authored
 * vantage point, so no per-shot camera injection is needed.
 *
 * Environment variables:
 *   VISUAL_BASE_URL   origin of the dev server (default http://127.0.0.1:3000)
 *   VISUAL_OUTPUT_DIR dated evidence directory (default artifacts/visual-evidence/<date>-<time>)
 *   VISUAL_CASES      regex filter on case name (default: all world cases)
 *   CHROME_PATH       path to chrome.exe (default C:\Program Files\Google\Chrome\Application\chrome.exe)
 *   VISUAL_CDP_PORT   remote debugging port (default 9337)
 *
 * Output:
 *   <outputDir>/world-<scene>-<view>-<WxH>-<theme>.jpg   one screenshot per case
 *   <outputDir>/world-evidence-report.json               per-case diagnostics
 *
 * The harness is intentionally dependency-light: Node's built-in `ws` client
 * talks CDP; no Playwright, no Puppeteer.
 */

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const baseUrl = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath =
  process.env.CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const cdpPort = Number(process.env.VISUAL_CDP_PORT ?? 9337);
const stamp = new Date()
  .toISOString()
  .replace(/[:-]/g, "")
  .slice(0, 13);
const defaultOutputDir = resolve(
  "artifacts",
  `visual-evidence`,
  `worlds-${stamp}`,
);
const outputDir = resolve(process.env.VISUAL_OUTPUT_DIR ?? defaultOutputDir);
const caseFilter = process.env.VISUAL_CASES
  ? new RegExp(process.env.VISUAL_CASES, "i")
  : null;

// Seven Seerah worlds, each with its scene id.
const WORLDS = [
  "desert-camp",
  "badr-valley",
  "uhud-mountain",
  "khandaq-trench",
  "madinah-walk",
  "hira-cave",
  "hijrah-road",
];

// Authored vantage points (WorldViewpoints: entry, road, landmark, landscape).
const VIEWS = ["entry", "road", "landmark", "landscape"];

// Viewports: desktop / tablet / mobile (CSS pixels, deviceScaleFactor 1).
const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
];

const THEMES = ["dark"];

const cases = [];
for (const scene of WORLDS) {
  for (const view of VIEWS) {
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        cases.push({
          name: `world-${scene}-${view}-${vp.name}-${theme}`,
          scene,
          view,
          width: vp.width,
          height: vp.height,
          theme,
          path: `/seerah/world?scene=${scene}&view=${view}`,
        });
      }
    }
  }
}

// The Madinah courtyard is a real scene feature and deserves close visual
// acceptance at every target viewport, not just a data or source assertion.
for (const vp of VIEWPORTS) {
  cases.push({
    name: `world-madinah-walk-courtyard-${vp.name}-dark`,
    scene: "madinah-walk",
    view: "courtyard",
    width: vp.width,
    height: vp.height,
    theme: "dark",
    path: "/seerah/world?scene=madinah-walk&view=courtyard",
  });
}

/** Minimal CDP client over a raw WebSocket. */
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
      if (message.id !== undefined) {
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
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForDebugger(port) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const pages = await response.json();
      const page = pages.find((item) => item.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome has not finished opening the debugger endpoint yet.
    }
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

/** Poll until the world reports itself running and ambient population ready. */
async function waitForWorldRunning(session, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const probe = await session.send(
      "Runtime.evaluate",
      {
        expression: `(() => {
          const host = document.querySelector('[data-visual="world-canvas"]');
          if (!host) return { ready: false, reason: "no-host" };
          return {
            ready:
              host.dataset.threeRuntimeState === "running" &&
              (host.dataset.worldAmbientState === "ready" ||
                host.dataset.worldAmbientState === "isolated-error"),
            viewpoint: host.dataset.worldViewpoint ?? null,
            roadCount: host.dataset.worldRoadCount ?? null,
            roadLength: host.dataset.worldRoadLength ?? null,
            landmarkCount: host.dataset.worldLandmarkCount ?? null,
            pixelRatio: host.dataset.threePixelRatio ?? null,
            adaptiveScale: host.dataset.threeAdaptiveScale ?? null,
            motion: host.dataset.threeMotion ?? null,
            tier: host.dataset.threeGraphicsTier ?? null,
            url: location.href,
          };
        })()`,
        returnByValue: true,
      },
    );
    const value = probe.result?.value;
    if (value?.ready) return value;
    await delay(250);
  }
  throw new Error("World did not reach the running state in time");
}

/** Wait for presentation overlays to leave the captured frame after the WebGL scene is ready. */
async function waitForWorldPresentation(session, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const probe = await session.send("Runtime.evaluate", {
      expression: `(() => {
        const visible = (selector) => [...document.querySelectorAll(selector)].some((node) => {
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          return style.display !== "none" && style.visibility !== "hidden" &&
            Number(style.opacity) > 0.02 && rect.width > 0 && rect.height > 0;
        });
        return {
          clear: !visible('[data-visual="world-loading"], [data-visual="world-entrance"], [data-visual="world-travel-transition"]'),
          loading: visible('[data-visual="world-loading"]'),
          entrance: visible('[data-visual="world-entrance"]'),
          travel: visible('[data-visual="world-travel-transition"]'),
        };
      })()`,
      returnByValue: true,
    });
    const value = probe.result?.value;
    if (value?.clear) {
      // Let the newly uncovered canvas paint at least one stable frame.
      await delay(300);
      return value;
    }
    await delay(100);
  }
  throw new Error("World presentation overlays did not clear before screenshot capture");
}

async function collectDiagnostics(session) {
  const probe = await session.send("Runtime.evaluate", {
    expression: `(() => {
      const host = document.querySelector('[data-visual="world-canvas"]');
      return host ? {
        viewpoint: host.dataset.worldViewpoint ?? null,
        roadCount: Number(host.dataset.worldRoadCount) ?? 0,
        roadLength: Number(host.dataset.worldRoadLength) ?? 0,
        landmarkCount: Number(host.dataset.worldLandmarkCount) ?? 0,
        pixelRatio: host.dataset.threePixelRatio ?? null,
        adaptiveScale: host.dataset.threeAdaptiveScale ?? null,
        tier: host.dataset.threeGraphicsTier ?? null,
        motion: host.dataset.threeMotion ?? null,
      } : null;
    })()`,
    returnByValue: true,
  });
  return probe.result?.value ?? null;
}

const report = [];
let session;

async function main() {
  mkdirSync(outputDir, { recursive: true });
  const profileDir = mkdtempSync(join(tmpdir(), "yra-world-evidence-"));

  const chrome = spawn(chromePath, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--hide-scrollbars",
    "--disable-background-networking",
    "--disable-default-apps",
    "--disable-extensions",
    "--disable-sync",
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    baseUrl,
  ], { stdio: "ignore", windowsHide: true });

  try {
    session = new DevToolsSession(await waitForDebugger(cdpPort));
    await session.open();
    await session.send("Page.enable");
    await session.send("Runtime.enable");
    await session.send("Log.enable");

    for (const testCase of cases) {
      if (caseFilter && !caseFilter.test(testCase.name)) continue;

      // Viewport + reduced-motion off (continuous render keeps the canvas live).
      await session.send("Emulation.setDeviceMetricsOverride", {
        width: testCase.width,
        height: testCase.height,
        deviceScaleFactor: 1,
        mobile: testCase.width <= 414,
        screenWidth: testCase.width,
        screenHeight: testCase.height,
      });
      await session.send("Emulation.setEmulatedMedia", {
        media: "screen",
        features: [
          { name: "prefers-color-scheme", value: testCase.theme },
        ],
      });

      // Persist theme + RTL (worlds are Arabic/RTL) in the app's store key.
      await session.send("Runtime.evaluate", {
        expression: `(() => {
          const key = "yra-visual-golden-v1";
          let saved = {};
          try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch { saved = {}; }
          localStorage.setItem(key, JSON.stringify({
            ...saved, theme: ${JSON.stringify(testCase.theme)},
            lang: "ar",
          }));
        })()`,
      });

      const eventStart = session.events.length;
      await session.send("Page.navigate", { url: baseUrl + testCase.path });

      // Wait for route + world runtime.
      for (let attempt = 0; attempt < 200; attempt += 1) {
        const state = await session.send("Runtime.evaluate", {
          expression: "({ readyState: document.readyState, pathname: location.pathname })",
          returnByValue: true,
        });
        const value = state.result.value;
        if (value.readyState === "complete" && value.pathname === "/seerah/world") break;
        await delay(125);
      }

      const ready = await waitForWorldRunning(session);
      const presentation = await waitForWorldPresentation(session);
      const diagnostics = await collectDiagnostics(session);

      // Runtime errors/warnings observed during this case window.
      const newEvents = session.events.slice(eventStart);
      const runtimeErrors = newEvents
        .filter(
          (event) =>
            event.method === "Runtime.exceptionThrown" ||
            (event.method === "Log.entryAdded" &&
              ["error", "warning"].includes(event.params.entry.level)) ||
            (event.method === "Runtime.consoleAPICalled" &&
              event.params.type === "error"),
        )
        .map((event) => ({
          method: event.method,
          text:
            event.params?.entry?.text ??
            event.params?.exceptionDetails?.text ??
            event.params?.type ??
            "unknown",
          url:
            event.params?.entry?.url ??
            event.params?.exceptionDetails?.url ??
            null,
        }));

      const screenshot = await session.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 88,
        fromSurface: true,
        captureBeyondViewport: false,
      });
      const screenshotPath = join(outputDir, `${testCase.name}.jpg`);
      writeFileSync(screenshotPath, Buffer.from(screenshot.data, "base64"));

      report.push({
        ...testCase,
        screenshot: screenshotPath.replaceAll("\\", "/"),
        ...(ready ?? {}),
        ...(diagnostics ?? {}),
        presentation,
        runtimeErrors,
        readyMs: null,
      });

      process.stdout.write(
        `captured ${testCase.name} (roads=${diagnostics?.roadCount ?? "?"}, landmarks=${diagnostics?.landmarkCount ?? "?"}, dpr=${diagnostics?.pixelRatio ?? "?"})\n`,
      );
    }

    const reportPath = join(outputDir, "world-evidence-report.json");
    writeFileSync(
      reportPath,
      `${JSON.stringify(
        {
          origin: baseUrl,
          outputDir,
          total: report.length,
          cases: report,
          generatedAt: new Date().toISOString(),
        },
        null,
        2,
      )}\n`,
    );

    const errored = report.filter((item) => item.runtimeErrors.length > 0);
    console.log(`World evidence captured: ${report.length} cases.`);
    console.log(`Evidence directory: ${outputDir}`);
    console.log(`Cases with runtime errors: ${errored.length}`);
    if (errored.length) {
      console.log(
        `Review required: ${errored.map((item) => item.name).join(", ")}`,
      );
      process.exitCode = 1;
    }
  } finally {
    session?.close();
    chrome.kill();
  }
}

const invokedDirectly = process.argv[1] === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  void main().catch((error) => {
    console.error("World evidence capture failed:", error);
    process.exitCode = 1;
  });
}
