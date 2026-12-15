#!/usr/bin/env node
/**
 * seerah-universe-bench.mjs — P02a benchmark harness skeleton.
 *
 * Measures the merged universe shell on a fixed scene and protocol. It is a
 * harness, not a performance claim: the numbers it prints describe exactly one
 * machine, one browser build, one viewport and one GL path. No FPS or memory
 * target is asserted here; targets are governed by
 * docs/seerah-universe/benchmarks/targets.md and may only be set from
 * reproducible hardware measurements (v0.2 §27, REQ-26).
 *
 * What it records:
 *   - frame interval percentiles (p50/p95/p99/min/max) over a fixed sample;
 *   - draw calls, triangles, geometry/texture counts and JS heap samples;
 *   - WebGL vendor/renderer/version, viewport, DPR, browser and host machine;
 *   - a composited screenshot of the measured frame.
 *
 * Environment:
 *   BASE_URL         server origin (default http://127.0.0.1:3200)
 *   OUT_DIR          report + screenshot directory (default artifacts/seerah-universe-bench)
 *   BENCH_SCENE      scene id (default badr-valley)
 *   BENCH_WARMUP     warmup frames (default 30)
 *   BENCH_FRAMES     measured frames (default 120)
 *   SEERAH_TOUR_GL   "swiftshader" (default) or "hardware"
 *   CHROME_PATH      optional Chrome/Chromium executable
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3200 OUT_DIR=artifacts/seerah-universe-bench \
 *     node scripts/seerah-universe-bench.mjs
 */
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, totalmem, platform, release } from "node:os";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/seerah-universe-bench");
const SCENE = process.env.BENCH_SCENE ?? "badr-valley";
const WARMUP_FRAMES = Number(process.env.BENCH_WARMUP ?? 30);
const SAMPLE_FRAMES = Number(process.env.BENCH_FRAMES ?? 120);
const GL_MODE = process.env.SEERAH_TOUR_GL ?? "swiftshader";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const VIEWPORT = { width: 1440, height: 900 };
const DEVICE_SCALE_FACTOR = 1;
const ROUTE = `/seerah/universe?universe=1&scene=${encodeURIComponent(SCENE)}&view=entry&diag=1`;
const READY_TIMEOUT_MS = 120000;

mkdirSync(OUT, { recursive: true });

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function stats(values) {
  const finite = values.filter((value) => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (finite.length === 0) return { count: 0, min: null, p50: null, p95: null, p99: null, max: null, mean: null };
  const at = (percentile) => finite[Math.min(finite.length - 1, Math.max(0, Math.ceil((percentile / 100) * finite.length) - 1))];
  const sum = finite.reduce((total, value) => total + value, 0);
  return {
    count: finite.length,
    min: Number(finite[0].toFixed(3)),
    p50: Number(at(50).toFixed(3)),
    p95: Number(at(95).toFixed(3)),
    p99: Number(at(99).toFixed(3)),
    max: Number(finite[finite.length - 1].toFixed(3)),
    mean: Number((sum / finite.length).toFixed(3)),
  };
}

const launchArgs = [
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--hide-scrollbars",
];
if (process.env.CI) launchArgs.push("--no-sandbox", "--disable-dev-shm-usage");
if (GL_MODE === "swiftshader") {
  launchArgs.push("--use-gl=swiftshader", "--enable-unsafe-swiftshader");
}

const browser = await chromium.launch({ executablePath: CHROME_PATH, args: launchArgs });
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: DEVICE_SCALE_FACTOR,
  locale: "ar",
  timezoneId: "Asia/Riyadh",
  colorScheme: "dark",
});
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text().slice(0, 400));
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${String(error).slice(0, 400)}`));
page.on("requestfailed", (request) => {
  failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ""}`);
});
page.on("response", (response) => {
  if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
});

const startedAt = new Date().toISOString();
const t0 = Date.now();
const report = {
  schemaVersion: "1.0.0",
  kind: "seerah-universe-benchmark",
  base: BASE,
  route: ROUTE,
  startedAt,
  protocol: {
    scene: SCENE,
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    warmupFrames: WARMUP_FRAMES,
    sampleFrames: SAMPLE_FRAMES,
    glMode: GL_MODE,
    colorScheme: "dark",
    locale: "ar",
    timezoneId: "Asia/Riyadh",
    notes: [
      "Frame intervals are wall-clock requestAnimationFrame deltas, not GPU timestamps.",
      "SwiftShader is a software rasterizer: these numbers are a harness baseline, not a device FPS claim.",
      "No target is asserted by this script; see docs/seerah-universe/benchmarks/targets.md.",
    ],
  },
  host: {
    platform: platform(),
    release: release(),
    cpu: cpus()[0]?.model ?? null,
    logicalCores: cpus().length,
    totalMemoryBytes: totalmem(),
    nodeVersion: process.version,
  },
  measurements: null,
  consoleErrors,
  failedRequests,
  screenshot: null,
  fatal: null,
  passed: false,
};

try {
  await page.goto(`${BASE}${ROUTE}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  report.environment = {
    userAgent: await page.evaluate(() => navigator.userAgent),
    browserVersion: browser.version(),
    hardwareConcurrency: await page.evaluate(() => navigator.hardwareConcurrency ?? null),
    deviceMemoryGb: await page.evaluate(() => navigator.deviceMemory ?? null),
  };
  await page.waitForFunction(
    (scene) => {
      const snapshot = globalThis.__seerahUniverseP02?.snapshot?.();
      return snapshot?.phase === "ready" && snapshot?.sceneId === scene;
    },
    SCENE,
    { timeout: READY_TIMEOUT_MS, polling: 250 },
  );
  await page.waitForTimeout(1000);

  const raw = await page.evaluate(
    async ({ warmup, sample }) => {
      const runtime = globalThis.__seerahWorldDiag?.runtime;
      const renderer = runtime?.renderer;
      const gl = renderer?.getContext?.();
      let glInfo = null;
      if (gl) {
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        glInfo = {
          vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
          renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
          shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
          isWebGL2: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext,
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        };
      }
      const samples = [];
      let last = performance.now();
      let index = -warmup;
      await new Promise((resolveSample) => {
        // If the host throttles rAF entirely (occluded/backgrounded window),
        // fail the measurement instead of hanging the job forever.
        const watchdog = setTimeout(() => resolveSample(false), 180000);
        const tick = (now) => {
          if (index >= 0) {
            const info = renderer?.info;
            samples.push({
              intervalMs: now - last,
              drawCalls: info?.render?.calls ?? null,
              triangles: info?.render?.triangles ?? null,
              geometries: info?.memory?.geometries ?? null,
              textures: info?.memory?.textures ?? null,
              programs: info?.programs?.length ?? null,
              heapBytes: performance.memory?.usedJSHeapSize ?? null,
            });
          }
          index += 1;
          last = now;
          if (index < sample) {
            requestAnimationFrame(tick);
          } else {
            clearTimeout(watchdog);
            resolveSample(true);
          }
        };
        requestAnimationFrame(tick);
      });
      return {
        samples,
        glInfo,
        renderer: renderer
          ? {
              pixelRatio: renderer.getPixelRatio?.() ?? null,
              // Drawing-buffer dimensions, not a Vector2 getSize() call:
              // getSize() requires a THREE.Vector2 and would throw here.
              width: renderer.domElement?.width ?? null,
              height: renderer.domElement?.height ?? null,
              shadowMapEnabled: renderer.shadowMap?.enabled ?? null,
              memory: renderer.info?.memory ?? null,
              programs: renderer.info?.programs?.length ?? null,
            }
          : null,
        heap: performance.memory
          ? {
              used: performance.memory.usedJSHeapSize,
              total: performance.memory.totalJSHeapSize,
              limit: performance.memory.jsHeapSizeLimit,
            }
          : null,
        finalOrigin: globalThis.__seerahUniverseP02?.snapshot?.()?.origin ?? null,
      };
    },
    { warmup: WARMUP_FRAMES, sample: SAMPLE_FRAMES },
  );

  const intervals = raw.samples.map((sample) => sample.intervalMs);
  const pipeline = (key) => stats(raw.samples.map((sample) => sample[key]));
  const heapSamples = raw.samples.map((sample) => sample.heapBytes).filter((value) => Number.isFinite(value));
  report.measurements = {
    frameIntervalMs: stats(intervals),
    fpsEstimateFromMedian: stats(intervals).p50 ? Number((1000 / stats(intervals).p50).toFixed(2)) : null,
    drawCalls: pipeline("drawCalls"),
    triangles: pipeline("triangles"),
    geometries: pipeline("geometries"),
    textures: pipeline("textures"),
    programs: pipeline("programs"),
    jsHeapBytes: { start: heapSamples[0] ?? null, end: heapSamples[heapSamples.length - 1] ?? null, stats: stats(heapSamples) },
    glInfo: raw.glInfo,
    renderer: raw.renderer,
    heap: raw.heap,
    finalOrigin: raw.finalOrigin,
    samples: raw.samples,
  };

  const { data } = await context.newCDPSession(page).then((session) => session.send("Page.captureScreenshot", { format: "png" }));
  const buffer = Buffer.from(data, "base64");
  const file = `bench-${SCENE}.png`;
  writeFileSync(resolve(OUT, file), buffer);
  report.screenshot = { file, bytes: buffer.length, sha256: sha256(buffer) };

  const minimumSamples = Math.max(10, Math.floor(SAMPLE_FRAMES * 0.5));
  report.passed =
    report.measurements.frameIntervalMs.count >= minimumSamples &&
    raw.samples.length > 0 &&
    report.measurements.glInfo !== null &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0;
  if (!report.passed) {
    report.fatal = `Measurement incomplete: ${raw.samples.length}/${SAMPLE_FRAMES} frames, GL info ${raw.glInfo ? "present" : "missing"}, ${consoleErrors.length} console errors, ${failedRequests.length} failed requests.`;
  }
} catch (error) {
  report.fatal = String(error).slice(0, 1200);
} finally {
  report.finishedAt = new Date().toISOString();
  report.durationMs = Date.now() - t0;
  writeFileSync(resolve(OUT, "bench.json"), JSON.stringify(report, null, 2));
  await Promise.race([browser.close(), new Promise((resolveClose) => setTimeout(resolveClose, 15000))]);
}

if (report.measurements) {
  const { frameIntervalMs, fpsEstimateFromMedian, glInfo, drawCalls, triangles } = report.measurements;
  console.log(`MEASUREMENT ONLY — ${GL_MODE} GL, no target asserted`);
  console.log(`scene: ${SCENE} · viewport: ${VIEWPORT.width}x${VIEWPORT.height} · frames: ${frameIntervalMs.count}`);
  console.log(`frame interval ms: p50 ${frameIntervalMs.p50} · p95 ${frameIntervalMs.p95} · p99 ${frameIntervalMs.p99} · max ${frameIntervalMs.max}`);
  console.log(`fps estimate from p50: ${fpsEstimateFromMedian} (diagnostic only)`);
  console.log(`draw calls p50/max: ${drawCalls.p50}/${drawCalls.max} · triangles p50/max: ${triangles.p50}/${triangles.max}`);
  console.log(`GL renderer: ${glInfo?.renderer ?? "unknown"}`);
  console.log(`console errors: ${report.consoleErrors.length}; failed requests: ${report.failedRequests.length}`);
} else {
  console.log(`MEASUREMENT FAILED: ${report.fatal}`);
}
console.log(`report: ${resolve(OUT, "bench.json")}`);
process.exit(report.passed ? 0 : 1);
