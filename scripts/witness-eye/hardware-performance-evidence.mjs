/**
 * Hardware-GPU performance evidence for the Living Seerah World.
 *
 * Unlike the SwiftShader scripts (stage-evidence / responsive-evidence), this
 * harness refuses software rendering: it launches Chrome with the real GPU
 * (ANGLE/D3D11 on Windows), verifies WEBGL_debug_renderer_info does not report
 * SwiftShader / llvmpipe / software, and records per-scene frame pacing while
 * a real KeyW walk is held for the whole sampling window.
 *
 * For every profile × scene it stores:
 *  - renderer/vendor strings, canvas pixel size, resolved world graphics profile
 *  - rAF intervals (raw) and the app's own AmbientPerformanceBudget stats
 *  - runtime frameIntervals/frameWork/adaptiveScale and renderer.info counters
 *  - long tasks, JS heap, DOM nodes, 3D resource loads
 *  - player displacement during the sample (proof the walk input was real)
 *  - console/page/network errors and a JPEG screenshot
 *
 * Usage:
 *   node scripts/witness-eye/hardware-performance-evidence.mjs --base http://127.0.0.1:3205
 *   node scripts/witness-eye/hardware-performance-evidence.mjs --profiles desktop --scenes desert-camp
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const hasFlag = (name) => args.includes(`--${name}`);

const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT_DIR = getArg("out", "docs/evidence/witness-eye-20261218/performance");
const SAMPLE_MS = Number(getArg("sample-ms", "15000"));
const WARMUP_MS = Number(getArg("warmup-ms", "4000"));
const SHOTS = !hasFlag("no-screenshots");
const ONLY_SCENES = getArg("scenes", "").split(",").map((s) => s.trim()).filter(Boolean);
const ONLY_PROFILES = getArg("profiles", "desktop,tablet,phone").split(",").map((s) => s.trim()).filter(Boolean);
const TAG = getArg("tag", "hardware-gpu");

const ALL_SCENES = [
  "desert-camp", "badr-valley", "uhud-mountain", "khandaq-trench",
  "madinah-walk", "hira-cave", "hijrah-road", "khaybar-oasis",
  "hunayn-valley", "tabuk-plain", "makkah-fath", "makkah-dwellings",
  "makkah-lanes", "arafat-plain", "madinah-closing",
];

/**
 * Targets come from WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC §6:
 * desktop 60fps / 300 draw calls; mobile (tablet + phone) 30fps / 150 draws.
 */
const PROFILES = {
  desktop: {
    id: "desktop-1440x900",
    class: "desktop",
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    targetFps: 60,
    drawCallBudget: 300,
  },
  tablet: {
    id: "tablet-1024x768-dpr2",
    class: "mobile",
    context: { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    targetFps: 30,
    drawCallBudget: 150,
  },
  phone: {
    id: "phone-390x844-dpr3",
    class: "mobile",
    context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    targetFps: 30,
    drawCallBudget: 150,
  },
};

const scenes = ONLY_SCENES.length ? ALL_SCENES.filter((id) => ONLY_SCENES.includes(id)) : ALL_SCENES;
const profileKeys = Object.keys(PROFILES).filter((key) => ONLY_PROFILES.includes(key));
if (!scenes.length) throw new Error(`No known scenes selected: ${ONLY_SCENES.join(",")}`);
if (!profileKeys.length) throw new Error(`No known profiles selected: ${ONLY_PROFILES.join(",")}`);

mkdirSync(OUT_DIR, { recursive: true });
if (SHOTS) for (const key of profileKeys) mkdirSync(`${OUT_DIR}/screenshots/${PROFILES[key].id}`, { recursive: true });

const quantile = (sorted, q) => {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[Math.min(sorted.length - 1, base + 1)];
  return sorted[base] + (next - sorted[base]) * rest;
};
const round = (value, digits = 2) => (typeof value === "number" && Number.isFinite(value) ? Number(value.toFixed(digits)) : value);
const summarize = (values) => {
  const clean = values.filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0);
  if (!clean.length) return null;
  const sorted = clean.slice().sort((a, b) => a - b);
  const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
  return {
    count: clean.length,
    mean: round(mean),
    p50: round(quantile(sorted, 0.5)),
    p95: round(quantile(sorted, 0.95)),
    p99: round(quantile(sorted, 0.99)),
    max: round(sorted[sorted.length - 1]),
    min: round(sorted[0]),
  };
};

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--ignore-gpu-blocklist",
    "--use-angle=d3d11",
    "--enable-gpu",
    "--no-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--hide-scrollbars",
    "--mute-audio",
  ],
});

// --- Hardware gate: refuse software WebGL before measuring anything. ---
const gateContext = await browser.newContext();
const gatePage = await gateContext.newPage();
const gpu = await gatePage.evaluate(() => {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return { webgl: false };
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    webgl: true,
    version: gl.getParameter(gl.VERSION),
    shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
  };
});
await gateContext.close();
const rendererString = String(gpu.renderer ?? "");
if (!gpu.webgl || /swiftshader|llvmpipe|software|basic render/i.test(rendererString)) {
  await browser.close();
  throw new Error(`Refusing to measure: no hardware GPU (${JSON.stringify(gpu)})`);
}
console.log(`GPU gate OK: ${gpu.renderer} | ${gpu.vendor} | ${gpu.version}`);

const sleep = (page, ms) => page.waitForTimeout(ms);
async function waitReady(page, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      return {
        hasDiag: Boolean(d),
        hasHandle: Boolean(d?.getHandle?.()),
        ambient: typeof d?.getAmbientState === "function" ? d.getAmbientState() : null,
        hasProfile: Boolean(document.querySelector("[data-world-profile-tier]")),
      };
    }).catch(() => null);
    if (last?.hasDiag && last?.hasHandle && last?.ambient === "ready" && last?.hasProfile) return true;
    await sleep(page, 500);
  }
  throw new Error(`world not ready after ${timeoutMs}ms (last=${JSON.stringify(last)})`);
}

const runs = [];
const startedAt = new Date().toISOString();

for (const profileKey of profileKeys) {
  const profile = PROFILES[profileKey];
  const context = await browser.newContext(profile.context);
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  let bucket = { consoleErrors: [], pageErrors: [], requestFailures: [] };
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.consoleErrors.push(msg.text().slice(0, 400));
  });
  page.on("pageerror", (err) => bucket.pageErrors.push(String(err).slice(0, 400)));
  page.on("requestfailed", (req) => bucket.requestFailures.push(`${req.url()} :: ${req.failure()?.errorText ?? ""}`));

  for (const sceneId of scenes) {
    bucket = { consoleErrors: [], pageErrors: [], requestFailures: [] };
    const url = `${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`;
    const wallStart = Date.now();
    let record;
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitReady(page);
      const loadMs = Date.now() - wallStart;
      await sleep(page, WARMUP_MS);

      // Real user input: hold W before the sampling evaluate starts, release after.
      await page.keyboard.down("KeyW");
      const raw = await page.evaluate(async (sampleMs) => {
        const d = window.__seerahWorldDiag;
        const r = d.runtime;
        const handle = d.getHandle();
        const canvas = [...document.querySelectorAll("canvas")]
          .sort((a, b) => (b.width * b.height) - (a.width * a.height))[0] ?? null;
        const gl = canvas?.getContext("webgl2") || canvas?.getContext("webgl");
        const ext = gl?.getExtension("WEBGL_debug_renderer_info") ?? null;
        const profileHost = document.querySelector("[data-world-profile-tier]");
        const hostDataset = profileHost ? { ...profileHost.dataset } : {};
        const host = {};
        for (const [k, v] of Object.entries(hostDataset)) {
          if (/worldProfile|worldAmbient|worldDisposed/i.test(k)) host[k] = v;
        }
        const signals = {
          coarsePointer: matchMedia("(pointer: coarse)").matches,
          hardwareConcurrency: navigator.hardwareConcurrency ?? null,
          deviceMemory: navigator.deviceMemory ?? null,
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          dpr: window.devicePixelRatio,
          viewport: { width: window.innerWidth, height: window.innerHeight },
          screen: { width: screen.width, height: screen.height },
        };

        const longTasks = [];
        let observer = null;
        try {
          observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) longTasks.push({ start: Math.round(entry.startTime), duration: Math.round(entry.duration * 10) / 10 });
          });
          observer.observe({ entryTypes: ["longtask"] });
        } catch { observer = null; }

        const startState = handle?.getPlayerState?.();
        const startPos = startState?.position ? { x: startState.position.x, y: startState.position.y, z: startState.position.z } : null;

        const statSamples = [];
        const t0 = performance.now();
        const timer = setInterval(() => {
          const s = d.getAmbientStats?.();
          statSamples.push({
            tMs: Math.round(performance.now() - t0),
            fps: s?.fps ?? null,
            frameTimeMs: s?.frameTimeMs ?? null,
            drawCalls: s?.drawCalls ?? null,
            triangles: s?.triangles ?? null,
            qualityTier: s?.qualityTier ?? null,
            visibleEntities: s?.visibleEntities ?? null,
            activeEntities: s?.activeEntities ?? null,
          });
        }, 500);

        const rafIntervals = [];
        let last = performance.now();
        await new Promise((resolve) => {
          const tick = (now) => {
            rafIntervals.push(now - last);
            last = now;
            if (now - t0 < sampleMs) requestAnimationFrame(tick);
            else resolve();
          };
          requestAnimationFrame(tick);
        });
        clearInterval(timer);
        observer?.disconnect();
        const elapsedMs = performance.now() - t0;

        const endState = handle?.getPlayerState?.();
        const endPos = endState?.position ? { x: endState.position.x, y: endState.position.y, z: endState.position.z } : null;
        const finalStats = d.getAmbientStats?.() ?? null;
        const renderer = r?.renderer ?? null;
        const resources = performance.getEntriesByType("resource").map((entry) => ({
          name: entry.name,
          initiatorType: entry.initiatorType,
          transferSize: entry.transferSize ?? 0,
          decodedBodySize: entry.decodedBodySize ?? 0,
        }));
        const asset3d = resources.filter((entry) => /\/assets\/3d\//.test(entry.name));
        return {
          sampledAt: new Date().toISOString(),
          renderer: {
            renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : null),
            vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : (gl ? gl.getParameter(gl.VENDOR) : null),
            rendererInfo: renderer ? {
              render: { ...renderer.info.render },
              memory: { ...renderer.info.memory },
              programs: renderer.info.programs?.length ?? null,
            } : null,
          },
          canvas: canvas ? {
            width: canvas.width, height: canvas.height,
            clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight,
          } : null,
          host,
          signals,
          elapsedMs,
          rafIntervals,
          statSamples,
          finalStats,
          runtime: {
            frameIntervals: (r?.frameIntervals ?? []).slice(-45),
            frameWork: (r?.frameWork ?? []).slice(-45),
            adaptiveScale: typeof r?.adaptiveScale === "number" ? r.adaptiveScale : null,
            pixelRatio: typeof r?.pixelRatio === "function" ? r.pixelRatio() : (r?.pixelRatio ?? null),
            motion: r?.motion ?? null,
            graphicsTier: r?.graphicsTier ?? null,
          },
          player: {
            start: startPos,
            end: endPos,
            distance: startPos && endPos
              ? Math.hypot(endPos.x - startPos.x, endPos.z - startPos.z)
              : null,
            yawStart: startState?.yaw ?? null,
            yawEnd: endState?.yaw ?? null,
          },
          longTasks,
          domNodes: document.querySelectorAll("*").length,
          perfMemory: performance.memory ? {
            usedJSHeapSize: performance.memory.usedJSHeapSize,
            totalJSHeapSize: performance.memory.totalJSHeapSize,
            jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
          } : null,
          resources: {
            total: resources.length,
            transferBytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
            asset3dCount: asset3d.length,
            asset3dTransferBytes: asset3d.reduce((sum, entry) => sum + entry.transferSize, 0),
            asset3dDecodedBytes: asset3d.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
          },
        };
      }, SAMPLE_MS);
      await page.keyboard.up("KeyW").catch(() => {});

      if (SHOTS) {
        await page.screenshot({
          path: `${OUT_DIR}/screenshots/${profile.id}/${sceneId}.jpg`,
          type: "jpeg",
          quality: 60,
          timeout: 30000,
        }).catch(() => {});
      }

      const rafSummary = summarize(raw.rafIntervals);
      const runtimeFrameSummary = summarize(raw.runtime.frameIntervals);
      const runtimeWorkSummary = summarize(raw.runtime.frameWork);
      const statFps = raw.statSamples.map((sample) => sample.fps).filter((v) => typeof v === "number");
      const statDraws = raw.statSamples.map((sample) => sample.drawCalls).filter((v) => typeof v === "number");
      const statTriangles = raw.statSamples.map((sample) => sample.triangles).filter((v) => typeof v === "number");
      const statFpsSorted = statFps.slice().sort((a, b) => a - b);
      const steadySamples = raw.statSamples.filter((sample) => typeof sample.fps === "number" && sample.tMs >= (SAMPLE_MS - 5000));
      const steadyFpsValues = steadySamples.map((sample) => sample.fps).sort((a, b) => a - b);
      const rafFps = rafSummary ? 1000 / rafSummary.mean : null;
      const runtimeRenderedFps = runtimeFrameSummary ? 1000 / runtimeFrameSummary.mean : null;
      const windowMedianFps = statFpsSorted.length ? quantile(statFpsSorted, 0.5) : (raw.finalStats?.fps ?? null);
      const steadyMedianFps = steadyFpsValues.length ? quantile(steadyFpsValues, 0.5) : (raw.finalStats?.fps ?? null);
      const appFinalFps = raw.finalStats?.fps ?? null;
      // Primary delivered-FPS metric: the world's own AmbientPerformanceBudget
      // moving average (rendered frame intervals), median over the final 5s of
      // the 15s window (steady state after lazy assets and shaders settle). The
      // full-window median is kept alongside it.
      const deliveredFps = steadyMedianFps ?? runtimeRenderedFps ?? rafFps;
      const drawCalls = raw.finalStats?.drawCalls ?? raw.renderer.rendererInfo?.render?.calls ?? null;
      const maxDrawCalls = statDraws.length ? Math.max(...statDraws) : drawCalls;
      const triangles = raw.finalStats?.triangles ?? raw.renderer.rendererInfo?.render?.triangles ?? null;
      const p95FrameMs = rafSummary?.p95 ?? null;
      const budgetMs = 1000 / profile.targetFps;
      const missedFramesOverBudget = raw.rafIntervals.filter((ms) => ms > budgetMs * 1.5).length;
      const verdict = {
        fpsTarget: profile.targetFps,
        drawCallBudget: profile.drawCallBudget,
        fpsTargetMet: typeof deliveredFps === "number" ? deliveredFps >= profile.targetFps : false,
        drawCallsWithinBudget: typeof drawCalls === "number" ? drawCalls <= profile.drawCallBudget : false,
      };
      verdict.bothMet = verdict.fpsTargetMet && verdict.drawCallsWithinBudget;

      record = {
        sceneId,
        profileKey,
        profileId: profile.id,
        profileClass: profile.class,
        ok: true,
        error: null,
        url,
        loadMs,
        sampleMs: SAMPLE_MS,
        warmupMs: WARMUP_MS,
        walkInputHeld: "KeyW",
        ...raw,
        summary: {
          raf: rafSummary,
          runtimeFrameIntervals: runtimeFrameSummary,
          runtimeFrameWork: runtimeWorkSummary,
          appStatsFps: summarize(statFps),
          appStatsDrawCalls: summarize(statDraws),
          appStatsTriangles: summarize(statTriangles),
          rafFps: round(rafFps),
          runtimeRenderedFps: round(runtimeRenderedFps),
          windowMedianFps: round(windowMedianFps),
          steadyMedianFps: round(steadyMedianFps),
          appFinalFps: round(appFinalFps),
          deliveredFps: round(deliveredFps),
          drawCalls,
          maxDrawCalls,
          triangles,
          p95FrameMs: round(p95FrameMs),
          frameBudgetMs: round(budgetMs),
          missedFramesOverBudget,
          missedFramesPct: round(raw.rafIntervals.length ? (missedFramesOverBudget / raw.rafIntervals.length) * 100 : null),
          longTaskCount: raw.longTasks.length,
          longTaskTotalMs: round(raw.longTasks.reduce((sum, task) => sum + task.duration, 0)),
          longTaskMaxMs: raw.longTasks.length ? round(Math.max(...raw.longTasks.map((task) => task.duration))) : 0,
          playerDistanceM: round(raw.player.distance),
          verdict,
        },
      };
    } catch (error) {
      try { await page.keyboard.up("KeyW").catch(() => {}); } catch { /* ignore */ }
      record = {
        sceneId,
        profileKey,
        profileId: profile.id,
        profileClass: profile.class,
        ok: false,
        error: String(error),
        url,
        loadMs: Date.now() - wallStart,
        sampleMs: SAMPLE_MS,
        warmupMs: WARMUP_MS,
        longTasks: [],
      };
    }
    record.consoleErrors = [...bucket.consoleErrors];
    record.pageErrors = [...bucket.pageErrors];
    record.requestFailures = [...bucket.requestFailures];
    runs.push(record);
    const s = record.summary;
    console.log(
      `${profile.id} | ${sceneId} | ${record.ok ? "ok" : `FAIL ${record.error}`}` +
      (s ? ` | deliveredFps=${s.deliveredFps} (windowMedian=${s.windowMedianFps}, rafFps=${s.rafFps}, runtimeFps=${s.runtimeRenderedFps}, appFinal=${s.appFinalFps})` +
        ` | p95=${s.p95FrameMs}ms | draws=${s.drawCalls} (max ${s.maxDrawCalls}) | tris=${s.triangles}` +
        ` | tier=${record.finalStats?.qualityTier} | entities=${record.finalStats?.visibleEntities}/${record.finalStats?.activeEntities}` +
        ` | walk=${s.playerDistanceM}m | longTasks=${s.longTaskCount}` +
        ` | target=${s.verdict.bothMet ? "MET" : "MISS"}` : "") +
      ` | errs=${record.consoleErrors.length + record.pageErrors.length + record.requestFailures.length}`,
    );
  }
  await context.close();
}

await browser.close();

const profilesSummary = {};
for (const profileKey of profileKeys) {
  const profile = PROFILES[profileKey];
  const rows = runs.filter((run) => run.profileKey === profileKey);
  const okRows = rows.filter((run) => run.ok && run.summary);
  const deliveredFps = okRows.map((run) => run.summary.deliveredFps).filter((v) => typeof v === "number");
  const drawCalls = okRows.map((run) => run.summary.drawCalls).filter((v) => typeof v === "number");
  profilesSummary[profile.id] = {
    profileKey,
    class: profile.class,
    context: profile.context,
    targets: { fps: profile.targetFps, drawCalls: profile.drawCallBudget },
    scenesTotal: scenes.length,
    scenesMeasured: okRows.length,
    scenesFailed: rows.length - okRows.length,
    fpsTargetMetScenes: okRows.filter((run) => run.summary.verdict.fpsTargetMet).length,
    drawBudgetMetScenes: okRows.filter((run) => run.summary.verdict.drawCallsWithinBudget).length,
    bothTargetsMetScenes: okRows.filter((run) => run.summary.verdict.bothMet).length,
    deliveredFps: summarize(deliveredFps),
    drawCalls: summarize(drawCalls),
    verdict: okRows.length === scenes.length && okRows.every((run) => run.summary.verdict.bothMet) ? "PASS" : "FAIL_TARGET",
  };
}

// Aggregate runtime details by scene so the report can list every scene once.
const sceneSummary = scenes.map((sceneId) => {
  const row = { sceneId };
  for (const profileKey of profileKeys) {
    const run = runs.find((item) => item.sceneId === sceneId && item.profileKey === profileKey);
    const s = run?.summary;
    row[profileKey] = run?.ok && s ? {
      deliveredFps: s.deliveredFps,
      rafFps: s.rafFps,
      p95FrameMs: s.p95FrameMs,
      drawCalls: s.drawCalls,
      maxDrawCalls: s.maxDrawCalls,
      triangles: s.triangles,
      qualityTier: run.finalStats?.qualityTier ?? null,
      visibleEntities: run.finalStats?.visibleEntities ?? null,
      activeEntities: run.finalStats?.activeEntities ?? null,
      profileTier: run.host?.worldProfileTier ?? null,
      handheld: run.host?.worldProfileHandheld ?? null,
      tablet: run.host?.worldProfileTablet ?? null,
      coarsePointer: run.signals?.coarsePointer ?? null,
      adaptiveScale: run.runtime?.adaptiveScale ?? null,
      pixelRatio: run.runtime?.pixelRatio ?? null,
      canvas: run.canvas ? { width: run.canvas.width, height: run.canvas.height } : null,
      asset3dCount: run.resources?.asset3dCount ?? null,
      asset3dDecodedBytes: run.resources?.asset3dDecodedBytes ?? null,
      longTasks: s.longTaskCount,
      walkDistanceM: s.playerDistanceM,
      verdict: s.verdict,
    } : { error: run?.error ?? "missing" };
  }
  return row;
});

const output = {
  tag: TAG,
  generatedAt: new Date().toISOString(),
  startedAt,
  base: BASE,
  protocol: {
    browser: "Playwright chromium channel=chrome, headless new mode",
    launchArgs: [
      "--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--no-sandbox",
      "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
      "--hide-scrollbars", "--mute-audio",
    ],
    softwareRenderingAllowed: false,
    sampleMs: SAMPLE_MS,
    warmupMs: WARMUP_MS,
    walkInput: "KeyW held for the whole sample window",
    fpsMetric: "AmbientPerformanceBudget moving-average FPS (rendered frame intervals), median of 500ms samples; compared with rAF rate, runtime frameIntervals and final stats",
    targetsSource: "WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC_20261216 §6",
    viewportNote: "tablet/phone use Playwright touch viewport emulation (hasTouch + isMobile + coarse pointer) on the same physical desktop GPU; they are not physical handset measurements",
  },
  gpu,
  profiles: Object.fromEntries(profileKeys.map((key) => [key, { id: PROFILES[key].id, context: PROFILES[key].context, targetFps: PROFILES[key].targetFps, drawCallBudget: PROFILES[key].drawCallBudget }])),
  summary: {
    profiles: profilesSummary,
    scenes: sceneSummary,
    totalRuns: runs.length,
    okRuns: runs.filter((run) => run.ok).length,
    failedRuns: runs.filter((run) => !run.ok).length,
  },
  runs,
};

const rawPath = `${OUT_DIR}/${TAG}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(rawPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
writeFileSync(`${OUT_DIR}/${TAG}-latest.json`, `${JSON.stringify(output, null, 2)}\n`, "utf8");

console.log("\n=== SUMMARY ===");
for (const [id, summary] of Object.entries(profilesSummary)) {
  console.log(`${id}: ${summary.verdict} | measured=${summary.scenesMeasured}/${summary.scenesTotal}` +
    ` | fps>=${summary.targets.fps}: ${summary.fpsTargetMetScenes}/${summary.scenesMeasured}` +
    ` | draws<=${summary.targets.drawCalls}: ${summary.drawBudgetMetScenes}/${summary.scenesMeasured}` +
    ` | fps median=${summary.deliveredFps?.p50} (min ${summary.deliveredFps?.min}, max ${summary.deliveredFps?.max})` +
    ` | draws median=${summary.drawCalls?.p50} (max ${summary.drawCalls?.max})`);
}
console.log(`Wrote ${rawPath}`);
process.exit(runs.every((run) => run.ok) ? 0 : 1);
