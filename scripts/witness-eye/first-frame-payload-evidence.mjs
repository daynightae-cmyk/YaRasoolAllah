/**
 * First-frame / payload evidence for QA stage 7 (time to first interactive
 * frame, DOM, JS heap, loaded assets, transfer weights) for the §10 viewports:
 *   desktop 1440x900 DPR1, laptop 1280x720 DPR1,
 *   phone 390x844 DPR3 touch, android 360x800 DPR2 touch + CPU 4x throttle.
 *
 * Every scene loads with browser cache disabled and a real hardware GPU (GPU
 * gate refuses SwiftShader/llvmpipe). Measures:
 *   - time to world ready (new MutationObserver on host data-world-ambient-state);
 *   - time to first animation frame after ready (first interactive frame);
 *   - FCP / DOMContentLoaded / loadEventEnd from the navigation timeline;
 *   - resource payload (transferSize + decodedBodySize) split into 3D assets;
 *   - host-reported imported/living props, ambient entities, DOM nodes, heap.
 *
 * Usage: node scripts/witness-eye/first-frame-payload-evidence.mjs --base http://127.0.0.1:3205
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/witness-eye-20261218/performance");
const ONLY_PROFILES = getArg("profiles", "desktop,laptop,phone,android").split(",").map((s) => s.trim()).filter(Boolean);
const ONLY_SCENES = getArg("scenes", "").split(",").map((s) => s.trim()).filter(Boolean);
mkdirSync(OUT, { recursive: true });

const ALL_SCENES = [
  "desert-camp", "badr-valley", "uhud-mountain", "khandaq-trench",
  "madinah-walk", "hira-cave", "hijrah-road", "khaybar-oasis",
  "hunayn-valley", "tabuk-plain", "makkah-fath", "makkah-dwellings",
  "makkah-lanes", "arafat-plain", "madinah-closing",
];
const scenes = ONLY_SCENES.length ? ALL_SCENES.filter((s) => ONLY_SCENES.includes(s)) : ALL_SCENES;

const PROFILES = {
  desktop: { id: "desktop-1440x900", context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, throttle: 1, budgetClass: "desktop" },
  laptop: { id: "laptop-1280x720", context: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, throttle: 1, budgetClass: "desktop" },
  phone: { id: "phone-390x844-dpr3", context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, throttle: 1, budgetClass: "mobile" },
  android: { id: "android-360x800-dpr2-cpu4x", context: { viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, throttle: 4, budgetClass: "mobile" },
};
const profileKeys = Object.keys(PROFILES).filter((k) => ONLY_PROFILES.includes(k));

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

const gateCtx = await browser.newContext();
const gatePage = await gateCtx.newPage();
const gpu = await gatePage.evaluate(() => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return { webgl: false };
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    webgl: true,
    version: gl.getParameter(gl.VERSION),
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
  };
});
await gateCtx.close();
if (!gpu.webgl || /swiftshader|llvmpipe|software|basic render/i.test(String(gpu.renderer ?? ""))) {
  await browser.close();
  throw new Error(`Refusing to run: no hardware GPU (${JSON.stringify(gpu)})`);
}
console.log(`GPU gate OK: ${gpu.renderer} | ${gpu.vendor}`);

const INIT_SCRIPT = () => {
  window.__firstFrame = { readyAt: null, firstFrameAfterReady: null };
  const check = () => {
    const host = document.querySelector('[data-visual="world-canvas"][data-world-ambient-state="ready"]');
    if (host && window.__firstFrame.readyAt === null) {
      window.__firstFrame.readyAt = performance.now();
      requestAnimationFrame(() => {
        window.__firstFrame.firstFrameAfterReady = performance.now();
      });
      observer.disconnect();
    }
  };
  const observer = new MutationObserver(check);
  observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-world-ambient-state"] });
  document.addEventListener("DOMContentLoaded", check, { once: true });
};

const round = (v, d = 1) => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(d)) : v);
const FONT_RE = /fonts\.(googleapis|gstatic)\.com/;

const runs = [];
for (const profileKey of profileKeys) {
  const profile = PROFILES[profileKey];
  const context = await browser.newContext(profile.context);
  for (const sceneId of scenes) {
    const page = await context.newPage();
    page.setDefaultTimeout(120000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    if (profile.throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.throttle });
    await page.addInitScript(INIT_SCRIPT);
    const errors = { console: [], page: [], request: [], externalFont: [] };
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const src = `${msg.text()} ${msg.location()?.url ?? ""}`;
      if (FONT_RE.test(src)) errors.externalFont.push(msg.text().slice(0, 200));
      else errors.console.push(msg.text().slice(0, 300));
    });
    page.on("pageerror", (err) => errors.page.push(String(err).slice(0, 300)));
    page.on("requestfailed", (req) => {
      const line = `${req.url()} :: ${req.failure()?.errorText ?? ""}`;
      if (FONT_RE.test(req.url())) errors.externalFont.push(line);
      else errors.request.push(line);
    });

    const url = `${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`;
    const wallStart = Date.now();
    let record;
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.waitForFunction(() => {
        const d = window.__seerahWorldDiag;
        return Boolean(d?.getHandle?.()) && d?.getAmbientState?.() === "ready" && document.querySelector('[data-visual="world-canvas"][data-world-ambient-state="ready"]');
      }, undefined, { timeout: 120000 });
      await page.waitForFunction(() => window.__firstFrame?.firstFrameAfterReady !== null, undefined, { timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(600);
      const raw = await page.evaluate(() => {
        const d = window.__seerahWorldDiag;
        const nav = performance.getEntriesByType("navigation")[0];
        const paints = Object.fromEntries(performance.getEntriesByType("paint").map((p) => [p.name, Math.round(p.startTime * 10) / 10]));
        const resources = performance.getEntriesByType("resource").map((r) => ({
          name: r.name,
          initiatorType: r.initiatorType,
          transferSize: r.transferSize ?? 0,
          decodedBodySize: r.decodedBodySize ?? 0,
        }));
        const asset3d = resources.filter((r) => /\/assets\/3d\//.test(r.name));
        const scripts = resources.filter((r) => r.initiatorType === "script");
        const host = document.querySelector('[data-visual="world-canvas"]');
        const ds = host ? { ...host.dataset } : {};
        const keep = {};
        for (const [k, v] of Object.entries(ds)) {
          if (/^(worldProfile|worldImportedProps|worldLivingProps|worldAmbientState|threeMotion|threeGraphicsTier|threePixelRatio|threeAdaptiveScale|threeFrameIntervalMs)/.test(k)) keep[k] = v;
        }
        const canvas = [...document.querySelectorAll("canvas")].sort((a, b) => (b.width * b.height) - (a.width * a.height))[0] ?? null;
        const stats = d?.getAmbientStats?.() ?? null;
        return {
          firstFrame: window.__firstFrame ?? null,
          timing: nav ? {
            responseEnd: Math.round(nav.responseEnd),
            domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
            loadEventEnd: Math.round(nav.loadEventEnd),
            transferSize: nav.transferSize ?? 0,
            decodedBodySize: nav.decodedBodySize ?? 0,
          } : null,
          paints,
          resources: {
            count: resources.length,
            transferBytes: resources.reduce((s, r) => s + r.transferSize, 0),
            decodedBytes: resources.reduce((s, r) => s + r.decodedBodySize, 0),
            scriptTransferBytes: scripts.reduce((s, r) => s + r.transferSize, 0),
            scriptDecodedBytes: scripts.reduce((s, r) => s + r.decodedBodySize, 0),
            asset3dCount: asset3d.length,
            asset3dTransferBytes: asset3d.reduce((s, r) => s + r.transferSize, 0),
            asset3dDecodedBytes: asset3d.reduce((s, r) => s + r.decodedBodySize, 0),
            asset3dInitiated: asset3d.filter((r) => r.initiatorType !== "performance-entry").map((r) => r.name.split("/assets/3d/")[1] ?? r.name),
          },
          host: keep,
          hostTotalBytes: Math.round((performance.memory?.usedJSHeapSize ?? 0)),
          heap: performance.memory ? {
            usedJSHeapSize: performance.memory.usedJSHeapSize,
            totalJSHeapSize: performance.memory.totalJSHeapSize,
            jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
          } : null,
          domNodes: document.querySelectorAll("*").length,
          canvas: canvas ? { width: canvas.width, height: canvas.height } : null,
          stats: stats ? {
            visibleEntities: stats.visibleEntities, activeEntities: stats.activeEntities,
            humans: stats.humans, animals: stats.animals, drawCalls: stats.drawCalls, triangles: stats.triangles,
            qualityTier: stats.qualityTier, assetFailures: stats.assetFailures,
          } : null,
          signals: { dpr: devicePixelRatio, innerWidth, innerHeight, coarsePointer: matchMedia("(pointer: coarse)").matches, cores: navigator.hardwareConcurrency ?? null, memory: navigator.deviceMemory ?? null },
        };
      });
      const readyMs = raw.firstFrame?.readyAt ?? null;
      const firstFrameMs = raw.firstFrame?.firstFrameAfterReady ?? null;
      const loadMs = (raw.timing?.loadEventEnd ?? 0) > 0 ? raw.timing.loadEventEnd : null;
      record = {
        sceneId, profileKey, profileId: profile.id, ok: true, url,
        wallLoadMs: Date.now() - wallStart,
        readyMs: round(readyMs), firstInteractiveFrameMs: round(firstFrameMs), loadEventEndMs: loadMs,
        fcpMs: raw.paints["first-contentful-paint"] ?? null,
        ...raw,
        errors,
      };
    } catch (error) {
      record = { sceneId, profileKey, profileId: profile.id, ok: false, error: String(error), url, wallLoadMs: Date.now() - wallStart, errors };
    }
    runs.push(record);
    if (record.ok) {
      console.log(
        `${profile.id} | ${sceneId} | ready=${record.readyMs}ms firstFrame=${record.firstInteractiveFrameMs}ms FCP=${record.fcpMs}ms load=${record.loadEventEndMs}ms` +
          ` | transfer=${(record.resources.transferBytes / 1048576).toFixed(2)}MB decoded=${(record.resources.decodedBytes / 1048576).toFixed(2)}MB` +
          ` | 3d=${record.resources.asset3dCount} files ${(record.resources.asset3dDecodedBytes / 1048576).toFixed(2)}MB` +
          ` | dom=${record.domNodes} heap=${record.heap ? (record.heap.usedJSHeapSize / 1048576).toFixed(1) : "n/a"}MB` +
          ` | tier=${record.stats?.qualityTier ?? "?"} entities=${record.stats?.visibleEntities ?? "?"} errs=${errors.console.length + errors.page.length + errors.request.length}`,
      );
    } else {
      console.log(`${profile.id} | ${sceneId} | FAIL ${record.error}`);
    }
    await page.close();
  }
  await context.close();
}
await browser.close();

const MB = (bytes) => round(bytes / 1048576, 2);
const profilesSummary = {};
for (const profileKey of profileKeys) {
  const profile = PROFILES[profileKey];
  const rows = runs.filter((r) => r.profileKey === profileKey && r.ok);
  const nums = (fn) => rows.map(fn).filter((v) => typeof v === "number" && Number.isFinite(v));
  const median = (arr) => {
    if (!arr.length) return null;
    const s = arr.slice().sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) / 2)];
  };
  const max = (arr) => (arr.length ? Math.max(...arr) : null);
  profilesSummary[profile.id] = {
    profileKey, budgetClass: profile.budgetClass, throttle: profile.throttle, context: profile.context,
    scenesMeasured: rows.length, scenesTotal: scenes.filter((s) => runs.some((r) => r.profileKey === profileKey && r.sceneId === s)).length,
    scenesFailed: runs.filter((r) => r.profileKey === profileKey && !r.ok).length,
    timeToReadyMs: { median: median(nums((r) => r.readyMs)), max: max(nums((r) => r.readyMs)) },
    firstInteractiveFrameMs: { median: median(nums((r) => r.firstInteractiveFrameMs)), max: max(nums((r) => r.firstInteractiveFrameMs)) },
    fcpMs: { median: median(nums((r) => r.fcpMs)), max: max(nums((r) => r.fcpMs)) },
    loadEventEndMs: { median: median(nums((r) => r.loadEventEndMs)), max: max(nums((r) => r.loadEventEndMs)) },
    payloadTransferMB: { median: median(nums((r) => r.resources.transferBytes).map(MB)), max: max(nums((r) => r.resources.transferBytes).map(MB)) },
    payloadDecodedMB: { median: median(nums((r) => r.resources.decodedBytes).map(MB)), max: max(nums((r) => r.resources.decodedBytes).map(MB)) },
    asset3dDecodedMB: { median: median(nums((r) => r.resources.asset3dDecodedBytes).map(MB)), max: max(nums((r) => r.resources.asset3dDecodedBytes).map(MB)) },
    domNodes: { median: median(nums((r) => r.domNodes)), max: max(nums((r) => r.domNodes)) },
    jsHeapUsedMB: { median: median(nums((r) => r.heap?.usedJSHeapSize).map(MB)), max: max(nums((r) => r.heap?.usedJSHeapSize).map(MB)) },
    // §6 asks for a first-scene mobile payload under 25MB. Report the network
    // transfer (what the device actually downloads) and the decoded size
    // separately instead of collapsing them into one optimistic verdict.
    mobileFirstScenePayloadUnder25MBTransfer: profile.budgetClass !== "mobile" ? null : rows.every((r) => r.resources.transferBytes < 25 * 1048576),
    mobileFirstScenePayloadUnder25MBDecoded: profile.budgetClass !== "mobile" ? null : rows.every((r) => r.resources.decodedBytes < 25 * 1048576),
    scenesOver25MBTransfer: rows.filter((r) => r.resources.transferBytes >= 25 * 1048576).map((r) => r.sceneId),
    scenesOver25MBDecoded: rows.filter((r) => r.resources.decodedBytes >= 25 * 1048576).map((r) => r.sceneId),
    appErrors: rows.reduce((s, r) => s + r.errors.console.length + r.errors.page.length + r.errors.request.length, 0),
  };
}

const output = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  gpu,
  protocol: {
    browser: "Playwright chromium channel=chrome headless new mode",
    launchArgs: ["--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--no-sandbox"],
    cache: "Network.setCacheDisabled(true) for every navigation (full payload measured)",
    network: "localhost preview server (no WAN latency; fonts.googleapis.com blocked by isolated sandbox)",
    throttle: "android profile runs under CDP Emulation.setCPUThrottlingRate(4); others 1x",
    interaction: "no user input during load; firstInteractiveFrame = first requestAnimationFrame after host data-world-ambient-state=ready",
    payloadTarget: "mobile first-load world payload < 25MB (WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC §6)",
  },
  profiles: profilesSummary,
  runs,
};
writeFileSync(`${OUT}/first-frame-payload.json`, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log("\n=== SUMMARY ===");
for (const [id, s] of Object.entries(profilesSummary)) {
  console.log(
    `${id}: measured=${s.scenesMeasured}/${s.scenesTotal} failed=${s.scenesFailed} | ready median=${s.timeToReadyMs.median}ms max=${s.timeToReadyMs.max}ms` +
      ` | firstFrame median=${s.firstInteractiveFrameMs.median}ms max=${s.firstInteractiveFrameMs.max}ms` +
      ` | payload transfer median=${s.payloadTransferMB.median}MB max=${s.payloadTransferMB.max}MB decoded max=${s.payloadDecodedMB.max}MB` +
      ` | 3d max=${s.asset3dDecodedMB.max}MB | dom max=${s.domNodes.max} heap max=${s.jsHeapUsedMB.max}MB` +
      ` | <25MB transfer=${s.mobileFirstScenePayloadUnder25MBTransfer ?? "n/a"} decoded=${s.mobileFirstScenePayloadUnder25MBDecoded ?? "n/a"}` +
      ` over25Transfer=${s.scenesOver25MBTransfer.join(",") || "none"} over25Decoded=${s.scenesOver25MBDecoded.join(",") || "none"} errors=${s.appErrors}`,
  );
}
process.exit(runs.every((r) => r.ok) ? 0 : 1);
