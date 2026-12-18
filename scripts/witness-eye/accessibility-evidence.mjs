/**
 * Accessibility, reduced-motion, keyboard and touch evidence for the Living
 * Seerah World (QA stage 7) on the production build, with a real hardware GPU
 * (no SwiftShader flags; the WebGL renderer is verified before measuring).
 *
 * Verifies with real inputs:
 *  - desktop keyboard: Tab order, W movement, M mute toggle, Enter/Space dialog
 *    open/close, HUD sensory-reduced button, Escape pointer-lock release + exit
 *  - ARIA: regions/live regions/buttons names/pressed/expanded, canvas hidden,
 *    html lang/dir, focus restore/initial focus
 *  - axe-core WCAG audit + measured contrast for text on opaque backgrounds
 *  - prefers-reduced-motion: reduced runtime motion, no continuous loop,
 *    no entrance flight, discrete frame count
 *  - phone touch: visible handset controls, in-viewport/hit-test, real touch
 *    drag move + look, touch taps on sensory/mute/dock navigation
 *
 * Usage: node scripts/witness-eye/accessibility-evidence.mjs --base http://127.0.0.1:3205
 */
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const OUT = getArg("out", "docs/evidence/witness-eye-20261218/accessibility");
mkdirSync(OUT, { recursive: true });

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

// --- Hardware gate -----------------------------------------------------------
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
const rendererString = String(gpu.renderer ?? "");
if (!gpu.webgl || /swiftshader|llvmpipe|software|basic render/i.test(rendererString)) {
  await browser.close();
  throw new Error(`Refusing to run: no hardware GPU (${JSON.stringify(gpu)})`);
}
console.log(`GPU gate OK: ${gpu.renderer} | ${gpu.vendor} | ${gpu.version}`);

const FONT_RE = /fonts\.(googleapis|gstatic)\.com/;

async function trackedPage(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const bucket = { consoleErrors: [], pageErrors: [], requestFailures: [], externalFontFailures: [] };
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const src = `${msg.text()} ${msg.location()?.url ?? ""}`;
    if (FONT_RE.test(src)) bucket.externalFontFailures.push(msg.text().slice(0, 300));
    else bucket.consoleErrors.push(msg.text().slice(0, 400));
  });
  page.on("pageerror", (err) => bucket.pageErrors.push(String(err).slice(0, 400)));
  page.on("requestfailed", (req) => {
    const line = `${req.url()} :: ${req.failure()?.errorText ?? ""}`;
    if (FONT_RE.test(req.url())) bucket.externalFontFailures.push(line);
    else bucket.requestFailures.push(line);
  });
  return { page, bucket };
}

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
        scene: d?.getSceneConfig?.()?.id ?? null,
      };
    }).catch(() => null);
    if (last?.hasDiag && last?.hasHandle && last?.ambient === "ready" && last?.scene) return last;
    await page.waitForTimeout(400);
  }
  throw new Error(`world not ready (last=${JSON.stringify(last)})`);
}

const playerPos = (page) => page.evaluate(() => {
  const s = window.__seerahWorldDiag?.getHandle?.()?.getPlayerState?.();
  return s?.position ? { x: s.position.x, y: s.position.y, z: s.position.z, yaw: s.yaw ?? null } : null;
});
const dist = (a, b) => (a && b ? Math.hypot(b.x - a.x, b.z - a.z) : null);
const round = (v, d = 3) => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(d)) : v);

// =============================================================================
// A. Desktop: semantics, axe, contrast, keyboard, dialogs, pointer lock, Exit
// =============================================================================
const desktopResults = { ok: false };
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const { page, bucket } = await trackedPage(context);
  await page.goto(`${BASE}/seerah/world?scene=madinah-walk&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitReady(page);
  await page.waitForTimeout(4200);

  const semantics = await page.evaluate(() => {
    const describe = (el) => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        dataVisual: el.getAttribute("data-visual"),
        role: el.getAttribute("role"),
        ariaLabel: el.getAttribute("aria-label"),
        text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      };
    };
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const buttons = [...document.querySelectorAll("button")].filter(visible).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 50),
        ariaLabel: el.getAttribute("aria-label"),
        ariaPressed: el.getAttribute("aria-pressed"),
        ariaExpanded: el.getAttribute("aria-expanded"),
        type: el.getAttribute("type"),
        inHud: Boolean(el.closest('[data-visual="world-hud"]')),
        inTouch: Boolean(el.closest('[data-visual="world-touch-controls"]')),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        sizeOk24: r.width >= 24 && r.height >= 24,
      };
    });
    const regions = [...document.querySelectorAll("[role]")].filter(visible).map((el) => ({
      role: el.getAttribute("role"),
      ariaLabel: el.getAttribute("aria-label"),
      ariaLive: el.getAttribute("aria-live"),
      dataVisual: el.getAttribute("data-visual"),
    }));
    const canvas = [...document.querySelectorAll("canvas")].sort((a, b) => (b.width * b.height) - (a.width * a.height))[0] ?? null;
    const root = document.querySelector('[data-visual="living-seerah-world"]');
    const host = document.querySelector('[data-visual="world-canvas"]');
    const active = document.activeElement;
    return {
      html: { lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title },
      root: root ? {
        tag: root.tagName.toLowerCase(), ariaLabel: root.getAttribute("aria-label"),
        tabIndex: root.getAttribute("tabindex"), dataMotion: root.getAttribute("data-motion"),
        dataTier: root.getAttribute("data-tier"), className: root.className,
      } : null,
      hostDataset: host ? Object.fromEntries(Object.entries({ ...host.dataset }).filter(([k]) => /three|worldProfile/.test(k))) : null,
      canvas: canvas ? {
        ariaHidden: canvas.getAttribute("aria-hidden"), width: canvas.width, height: canvas.height,
        role: canvas.getAttribute("role"), tabIndex: canvas.getAttribute("tabindex"),
      } : null,
      activeElement: describe(active),
      buttons,
      regions,
      statusLiveCount: regions.filter((r) => r.role === "status" && r.ariaLive === "polite").length,
      buttonsWithoutAccessibleName: buttons.filter((b) => !(b.ariaLabel || b.text)).length,
      hudButtonCount: buttons.filter((b) => b.inHud).length,
    };
  });

  // --- axe-core audit ---------------------------------------------------------
  let axe = null;
  try {
    const raw = await new AxeBuilder({ page }).analyze();
    axe = {
      violations: raw.violations.map((v) => ({
        id: v.id, impact: v.impact, help: v.help, tags: v.tags,
        nodes: v.nodes.slice(0, 8).map((n) => ({ target: n.target, html: n.html.slice(0, 180), failureSummary: (n.failureSummary ?? "").slice(0, 300) })),
      })),
      incomplete: raw.incomplete.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      passes: raw.passes.length,
      inapplicable: raw.inapplicable.length,
    };
  } catch (error) {
    axe = { error: String(error) };
  }

  // --- contrast on opaque backgrounds (measured from computed styles) ---------
  const contrast = await page.evaluate(() => {
    const parse = (c) => {
      const m = /rgba?\(([^)]+)\)/.exec(c || "");
      if (!m) return null;
      const parts = m[1].split(",").map((x) => parseFloat(x));
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    };
    const lum = ({ r, g, b }) => {
      const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    // Resolve effective background over the opaque page/canvas guard.
    const effectiveBg = (el) => {
      const layers = [];
      let node = el;
      while (node && node !== document.documentElement) {
        const cs = getComputedStyle(node);
        const bg = parse(cs.backgroundColor);
        if (bg && bg.a > 0) {
          layers.push(bg);
          if (bg.a >= 0.999) break;
        }
        node = node.parentElement;
      }
      if (!layers.length) return null;
      let bottom = layers[layers.length - 1];
      if (bottom.a < 0.999) return null; // translucent over the WebGL canvas: not measurable from CSS
      let acc = bottom;
      for (let i = layers.length - 2; i >= 0; i -= 1) acc = blend(layers[i], acc);
      return acc;
    };
    const hud = document.querySelector('[data-visual="world-hud"]');
    if (!hud) return { error: "no HUD" };
    const samples = [];
    const walker = document.createTreeWalker(hud, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent ?? "").trim();
      if (!text) continue;
      const el = walker.currentNode.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!(rect.width > 0 && rect.height > 0) || cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.05) continue;
      const fg = parse(cs.color);
      const bg = effectiveBg(el);
      const fontSize = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
      samples.push({
        text: text.slice(0, 40),
        dataVisual: el.closest("[data-visual]")?.getAttribute("data-visual") ?? null,
        color: cs.color,
        bg: bg ? `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})` : null,
        fontSize, weight,
        ratio: bg && fg ? Number(ratio(fg.a >= 0.999 ? fg : blend(fg, bg), bg).toFixed(2)) : null,
        large,
      });
    }
    return {
      measured: samples.filter((s) => s.ratio !== null).length,
      unmeasurableOverCanvas: samples.filter((s) => s.ratio === null).length,
      failing: samples.filter((s) => s.ratio !== null && s.ratio < (s.large ? 3 : 4.5)),
      minRatio: samples.filter((s) => s.ratio !== null).reduce((m, s) => Math.min(m, s.ratio), Infinity),
      samples: samples.slice(0, 60),
    };
  });

  // --- keyboard: focus order ---------------------------------------------------
  const tabOrder = [];
  await page.evaluate(() => { document.activeElement?.blur?.(); document.body.focus?.(); });
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    tabOrder.push(await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      return {
        tag: el.tagName.toLowerCase(),
        dataVisual: el.getAttribute("data-visual"),
        ariaLabel: el.getAttribute("aria-label"),
        text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
        focusVisible: el.matches?.(":focus-visible") ?? null,
        inViewport: (() => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; })(),
      };
    }));
  }

  // --- keyboard: W movement ----------------------------------------------------
  const pos0 = await playerPos(page);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(150);
  const pos1 = await playerPos(page);

  // --- keyboard: M mute toggle -------------------------------------------------
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(150);
  const mutedAfterM = await page.evaluate(() => window.__seerahWorldDiag?.audio?.isMuted?.() ?? null);
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(150);
  const mutedAfterM2 = await page.evaluate(() => window.__seerahWorldDiag?.audio?.isMuted?.() ?? null);

  // --- HUD button: sensory reduced ---------------------------------------------
  const sensoryBtn = page.locator('[data-visual="world-sensory-reduced"]');
  const sensoryBefore = await page.evaluate(() => {
    const d = window.__seerahWorldDiag;
    return { pressed: document.querySelector('[data-visual="world-sensory-reduced"]')?.getAttribute("aria-pressed"), state: d?.getAudioState?.() ?? null, layers: d?.getAudioLayers?.()?.length ?? null };
  });
  await sensoryBtn.click();
  await page.waitForTimeout(300);
  const sensoryOn = await page.evaluate(() => {
    const d = window.__seerahWorldDiag;
    return { pressed: document.querySelector('[data-visual="world-sensory-reduced"]')?.getAttribute("aria-pressed"), state: d?.getAudioState?.() ?? null, layers: d?.getAudioLayers?.()?.length ?? null };
  });
  await sensoryBtn.click();
  await page.waitForTimeout(200);
  const sensoryOff = await page.evaluate(() => ({
    pressed: document.querySelector('[data-visual="world-sensory-reduced"]')?.getAttribute("aria-pressed"),
    sensoryReduced: window.__seerahWorldDiag?.getAudioState?.()?.sensoryReduced ?? null,
  }));

  // --- keyboard: modal stations dialog via Enter + close via keyboard ----------
  const stationsBtn = page.locator('button[aria-label="سجل المحطات"]');
  await stationsBtn.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const dialog = await page.evaluate(() => {
    const el = document.querySelector('[role="dialog"]');
    if (!el) return null;
    return {
      ariaLabel: el.getAttribute("aria-label"),
      ariaModal: el.getAttribute("aria-modal"),
      buttons: el.querySelectorAll("button").length,
      closeButton: Boolean(el.querySelector('button[aria-label="إغلاق سجل المحطات"]')),
    };
  });
  let closedByKeyboard = false;
  if (dialog) {
    const closeBtn = page.locator('[role="dialog"] button[aria-label="إغلاق سجل المحطات"]');
    await closeBtn.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(350);
    closedByKeyboard = !(await page.locator('[role="dialog"]').count());
  }

  await page.screenshot({ path: `${OUT}/desktop-1440x900-hud.jpg`, type: "jpeg", quality: 70, timeout: 30000 }).catch(() => {});

  // --- Escape + pointer lock ---------------------------------------------------
  const urlBefore = page.url();
  await page.mouse.click(720, 450);
  await page.waitForTimeout(500);
  const lockedAfterClick = await page.evaluate(() => ({
    pointerLocked: Boolean(document.pointerLockElement),
    lockedTag: document.pointerLockElement?.tagName ?? null,
  }));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const afterEsc1 = { url: page.url(), ...(await page.evaluate(() => ({ pointerLocked: Boolean(document.pointerLockElement), stillWorld: Boolean(document.querySelector('[data-visual="living-seerah-world"]')) }))) };
  let afterEsc2 = null;
  if (afterEsc1.stillWorld) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(900);
    afterEsc2 = { url: page.url(), stillWorld: await page.locator('[data-visual="living-seerah-world"]').count().then((c) => c > 0).catch(() => false) };
  }

  desktopResults.ok = true;
  Object.assign(desktopResults, {
    url: `${BASE}/seerah/world?scene=madinah-walk&diag=1`,
    viewport: { width: 1440, height: 900, dpr: 1, hasTouch: false },
    semantics, axe, contrast, tabOrder,
    keyboard: {
      movement: { start: pos0, end: pos1, distanceM: round(dist(pos0, pos1)) },
      muteKey: { mutedAfterM, mutedAfterM2, toggled: mutedAfterM === true && mutedAfterM2 === false },
    },
    sensoryReduced: { before: sensoryBefore, on: sensoryOn, off: sensoryOff },
    stationsDialog: { dialog, closedByKeyboard },
    escape: { urlBefore, lockedAfterClick, afterEsc1, afterEsc2 },
    errors: bucket,
  });
  const errCount = bucket.consoleErrors.length + bucket.pageErrors.length + bucket.requestFailures.length;
  const escWorks = afterEsc1.stillWorld ? Boolean(afterEsc2 && !afterEsc2.stillWorld) : true;
  const escUnlocks = lockedAfterClick.pointerLocked ? !afterEsc1.pointerLocked && afterEsc1.stillWorld : null;
  desktopResults.verdict = {
    langDirOk: semantics.html.lang === "ar" && semantics.html.dir === "rtl",
    canvasHidden: semantics.canvas?.ariaHidden === "true",
    buttonsNamed: semantics.buttonsWithoutAccessibleName === 0,
    axeViolations: axe?.violations?.length ?? -1,
    axeSeriousCritical: (axe?.violations ?? []).filter((v) => ["serious", "critical"].includes(v.impact)).length,
    contrastFailingOnOpaque: contrast.failing?.length ?? -1,
    keyboardMoved: (dist(pos0, pos1) ?? 0) > 0.5,
    muteKeyToggled: mutedAfterM === true && mutedAfterM2 === false,
    sensoryToggleWorks: sensoryOn.pressed === "true" && sensoryOn.state?.sensoryReduced === true && sensoryOff.sensoryReduced === false,
    dialogKeyboardWorks: Boolean(dialog) && closedByKeyboard,
    focusReachedControls: tabOrder.some((t) => t?.ariaLabel || t?.text),
    // A focus trap shows up as the same element holding focus over and over.
    focusTrapDetected: (() => {
      let run = 1;
      for (let i = 1; i < tabOrder.length; i += 1) {
        const a = tabOrder[i - 1];
        const b = tabOrder[i];
        const same = a && b && a.tag === b.tag && (a.ariaLabel ?? a.text) === (b.ariaLabel ?? b.text);
        run = same ? run + 1 : 1;
        if (run >= 4) return true;
      }
      return false;
    })(),
    escapeWorks: escWorks,
    escapeReleasesPointerLock: escUnlocks,
    errorCount: errCount,
  };
  console.log(
    `desktop: axe=${axe?.violations?.length ?? "ERR"} (serious/critical=${desktopResults.verdict.axeSeriousCritical}) ` +
      `contrastFail=${desktopResults.verdict.contrastFailingOnOpaque} (measured=${contrast.measured}, overCanvas=${contrast.unmeasurableOverCanvas}) ` +
      `W=${desktopResults.keyboard.movement.distanceM}m M=${desktopResults.verdict.muteKeyToggled} sensory=${desktopResults.verdict.sensoryToggleWorks} ` +
      `dialog=${desktopResults.verdict.dialogKeyboardWorks} lock=${lockedAfterClick.pointerLocked} esc=${escWorks} escUnlock=${escUnlocks} errors=${errCount}`,
  );
  await context.close();
}

// =============================================================================
// B. Reduced motion
// =============================================================================
const reducedResults = { ok: false };
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const { page, bucket } = await trackedPage(context);
  await page.goto(`${BASE}/seerah/world?scene=khandaq-trench&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitReady(page);
  await page.waitForTimeout(2500);
  const readState = () => page.evaluate(() => {
    const d = window.__seerahWorldDiag;
    const root = document.querySelector('[data-visual="living-seerah-world"]');
    const host = document.querySelector('[data-visual="world-canvas"]');
    const hud = document.querySelector('[data-visual="world-hud"]');
    const hudBtn = hud?.querySelector("button");
    const r = d?.runtime;
    const renderer = r?.renderer ?? null;
    return {
      reducedMotionMedia: matchMedia("(prefers-reduced-motion: reduce)").matches,
      root: root ? {
        dataMotion: root.getAttribute("data-motion"),
        dataTier: root.getAttribute("data-tier"),
        className: root.className,
        reducedMotionClass: /reducedMotion/i.test(root.className),
      } : null,
      hostDataset: host ? Object.fromEntries(Object.entries({ ...host.dataset }).filter(([k]) => /three|worldProfile|worldEntryFlight/.test(k))) : null,
      entrance: Boolean(document.querySelector('[data-visual="world-entrance"]')),
      hud: hud && hudBtn ? {
        className: hud.className,
        buttonAnimation: getComputedStyle(hudBtn).animationName,
        buttonTransition: getComputedStyle(hudBtn).transitionDuration,
      } : null,
      runtime: r ? {
        motion: r.motion,
        state: r.state,
        graphicsTier: r.graphicsTier,
        adaptiveScale: r.adaptiveScale,
        pixelRatio: typeof r.pixelRatio === "function" ? r.pixelRatio() : null,
        frameIntervalMs: typeof r.frameInterval === "function" ? r.frameInterval() : null,
        frameIntervalsLength: Array.isArray(r.frameIntervals) ? r.frameIntervals.length : null,
        frameId: r.frameId ?? null,
        renderFrame: renderer ? renderer.info.render.frame : null,
        renderCalls: renderer ? renderer.info.render.calls : null,
      } : null,
      stats: d?.getAmbientStats?.() ?? null,
    };
  });
  const stateA = await readState();
  await page.waitForTimeout(2600);
  const stateB = await readState();
  await page.screenshot({ path: `${OUT}/reduced-motion-khandaq-trench.jpg`, type: "jpeg", quality: 70, timeout: 30000 }).catch(() => {});
  const errCount = bucket.consoleErrors.length + bucket.pageErrors.length + bucket.requestFailures.length;
  Object.assign(reducedResults, {
    ok: true,
    url: `${BASE}/seerah/world?scene=khandaq-trench&diag=1`,
    viewport: { width: 1440, height: 900, dpr: 1, reducedMotion: "reduce" },
    stateA, stateB,
    frameDeltaOver2_6s: (stateB.runtime?.renderFrame ?? 0) - (stateA.runtime?.renderFrame ?? 0),
    renderedIntervalsLogged: stateB.runtime?.frameIntervalsLength,
    errors: bucket,
    verdict: {
      mediaMatches: stateA.reducedMotionMedia === true,
      sectionMotionReduced: stateA.root?.dataMotion === "reduced",
      runtimeMotionReduced: stateA.runtime?.motion === "reduced",
      tierLow: stateA.hostDataset?.threeGraphicsTier === "low" && stateA.hostDataset?.worldProfileTier === "low",
      noContinuousLoop: stateB.runtime?.frameIntervalsLength === 0,
      // A continuous loop at the 30fps reduced-motion budget would draw ~78
      // frames in 2.6s; discrete-only rendering stays in single digits.
      discreteFramesOnly: ((stateB.runtime?.renderFrame ?? 0) - (stateA.runtime?.renderFrame ?? 0)) <= 8,
      entranceSkipped: stateA.entrance === false,
      errorCount: errCount,
    },
  });
  console.log(
    `reduced-motion: media=${reducedResults.verdict.mediaMatches} section=${stateA.root?.dataMotion} runtime=${stateA.runtime?.motion} ` +
      `tier=${stateA.hostDataset?.threeGraphicsTier}/${stateA.hostDataset?.worldProfileTier} framesOver2.6s=${reducedResults.frameDeltaOver2_6s} ` +
      `frameIntervals=${stateB.runtime?.frameIntervalsLength} errors=${errCount}`,
  );
  await context.close();
}

// =============================================================================
// C. Phone touch: layout, hit targets, real touch drag move/look/navigation
// =============================================================================
const phoneResults = { ok: false };
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const { page, bucket } = await trackedPage(context);
  const cdp = await context.newCDPSession(page);
  const touch = async (type, points) => {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1, radiusX: 6, radiusY: 6, force: 1 })),
    });
  };
  await page.goto(`${BASE}/seerah/world?scene=madinah-walk&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitReady(page);
  await page.waitForTimeout(4200);

  const layout = await page.evaluate(() => {
    const info = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      return {
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) },
        visible: r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden",
        inViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
        centerHit: hit ? (el === hit || el.contains(hit)) : false,
        hitTag: hit ? `${hit.tagName.toLowerCase()}${hit.getAttribute("data-visual") ? `[${hit.getAttribute("data-visual")}]` : ""}` : null,
      };
    };
    const buttons = [...document.querySelectorAll('[data-visual="world-touch-controls"] button, [data-visual="world-hud"] button')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          label: el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().slice(0, 30),
          dataVisual: el.getAttribute("data-visual"),
          inTouch: Boolean(el.closest('[data-visual="world-touch-controls"]')),
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) },
          inViewport: r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
        };
      });
    const host = document.querySelector('[data-visual="world-canvas"]');
    const root = document.querySelector('[data-visual="living-seerah-world"]');
    return {
      innerWidth, innerHeight, dpr: devicePixelRatio,
      scrollWidth: document.documentElement.scrollWidth,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      coarsePointer: matchMedia("(pointer: coarse)").matches,
      touchControls: info('[data-visual="world-touch-controls"]'),
      stick: info('[data-visual="world-touch-stick"]'),
      look: info('[data-visual="world-touch-look"]'),
      sprint: info('[data-visual="world-touch-sprint"]'),
      jump: info('[data-visual="world-touch-jump"]'),
      envToggle: info('[data-visual="world-environment"] button'),
      sensory: info('[data-visual="world-sensory-reduced"]'),
      mute: info('[data-visual="world-hud"] button[aria-pressed]'),
      hostDataset: host ? Object.fromEntries(Object.entries({ ...host.dataset }).filter(([k]) => /worldProfile|threeMotion|threeGraphicsTier/.test(k))) : null,
      root: root ? { dataMotion: root.getAttribute("data-motion"), dataTier: root.getAttribute("data-tier") } : null,
      buttons,
    };
  });

  // --- Real touch: drag the movement stick (hold 1.3s) -------------------------
  const stick = layout.stick?.rect;
  const posStart = await playerPos(page);
  if (stick) {
    const cx = stick.x + stick.w / 2;
    const cy = stick.y + stick.h / 2;
    await touch("touchStart", [{ x: cx, y: cy }]);
    await touch("touchMove", [{ x: cx, y: cy - 42 }]);
    await page.waitForTimeout(1300);
    await touch("touchEnd", []);
  }
  await page.waitForTimeout(200);
  const posAfterStick = await playerPos(page);

  // --- Real touch: drag the look surface ---------------------------------------
  const look = layout.look?.rect;
  const yawBefore = posAfterStick?.yaw ?? null;
  let lookTouchInfo = null;
  if (look) {
    // A point in the lower-right area of the look surface, clear of the action cluster.
    const lx = look.x + look.w * 0.5;
    const ly = look.y + look.h * 0.75;
    const hit = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return el ? { tag: el.tagName.toLowerCase(), dataVisual: el.closest("[data-visual]")?.getAttribute("data-visual") ?? null } : null;
    }, [lx, ly]);
    lookTouchInfo = { point: { x: Math.round(lx), y: Math.round(ly) }, hit };
    await touch("touchStart", [{ x: lx, y: ly }]);
    await touch("touchMove", [{ x: lx + 46, y: ly + 8 }]);
    await page.waitForTimeout(120);
    await touch("touchMove", [{ x: lx + 90, y: ly + 14 }]);
    await page.waitForTimeout(120);
    await touch("touchEnd", []);
    await page.waitForTimeout(300);
  }
  const posAfterLook = await playerPos(page);

  // --- Real touch taps on HUD controls -----------------------------------------
  const tapCenter = async (sel) => {
    const box = await page.locator(sel).boundingBox();
    if (!box) return null;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(350);
    return { x: Math.round(x), y: Math.round(y) };
  };
  const sensoryTapPoint = await tapCenter('[data-visual="world-sensory-reduced"]');
  const sensoryPressed = await page.evaluate(() => ({
    pressed: document.querySelector('[data-visual="world-sensory-reduced"]')?.getAttribute("aria-pressed"),
    sensoryReduced: window.__seerahWorldDiag?.getAudioState?.()?.sensoryReduced ?? null,
  }));
  await tapCenter('[data-visual="world-sensory-reduced"]');
  const sensoryRestored = await page.evaluate(() => window.__seerahWorldDiag?.getAudioState?.()?.sensoryReduced ?? null);

  const mutedBefore = await page.evaluate(() => window.__seerahWorldDiag?.audio?.isMuted?.() ?? null);
  const muteTap = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-visual="world-hud"] button')].find((b) => (b.getAttribute("aria-label") ?? "").startsWith("كتم الصوت"));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  });
  let mutedAfterTap = null;
  if (muteTap) {
    await page.touchscreen.tap(muteTap.x, muteTap.y);
    await page.waitForTimeout(350);
    mutedAfterTap = await page.evaluate(() => window.__seerahWorldDiag?.audio?.isMuted?.() ?? null);
  }

  await page.screenshot({ path: `${OUT}/phone-390x844-touch.jpg`, type: "jpeg", quality: 70, timeout: 30000 }).catch(() => {});

  // --- Real touch tap on the rendered scene dock -------------------------------
  const sceneBefore = await page.evaluate(() => window.__seerahWorldDiag?.getSceneConfig?.()?.id ?? null);
  const dockTarget = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('nav[data-world-dock="true"] button:not([data-visual="world-viewpoint"])')];
    const current = buttons.findIndex((b) => b.getAttribute("aria-current") === "true");
    const idx = buttons.findIndex((b, i) => i !== current && b.getAttribute("aria-current") !== "true");
    if (idx < 0) return null;
    const b = buttons[idx];
    const r = b.getBoundingClientRect();
    return { index: idx, total: buttons.length, title: b.getAttribute("title") ?? (b.textContent ?? "").trim().slice(0, 30), rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2) };
  });
  let dockAfter = null;
  if (dockTarget) {
    const inView = await page.evaluate(({ cx, cy }) => {
      window.scrollTo(0, 0);
      const el = document.elementFromPoint(cx, cy);
      return { hitVisual: el?.closest("[data-visual]")?.getAttribute("data-visual") ?? null, hitTag: el?.tagName?.toLowerCase() ?? null, isDockButton: Boolean(el?.closest('nav[data-world-dock="true"]')) };
    }, dockTarget);
    await page.touchscreen.tap(dockTarget.cx, dockTarget.cy);
    const deadline = Date.now() + 45000;
    let arrived = null;
    while (Date.now() < deadline) {
      arrived = await page.evaluate(() => {
        const d = window.__seerahWorldDiag;
        return { scene: d?.getSceneConfig?.()?.id ?? null, ambient: d?.getAmbientState?.() ?? null, url: location.pathname + location.search };
      }).catch(() => null);
      if (arrived?.scene && arrived.scene !== sceneBefore && arrived.ambient === "ready") break;
      await page.waitForTimeout(400);
    }
    dockAfter = { ...arrived, hit: inView, changed: Boolean(arrived?.scene && arrived.scene !== sceneBefore) };
  }

  const errCount = bucket.consoleErrors.length + bucket.pageErrors.length + bucket.requestFailures.length;
  const buttonsInView = layout.buttons.filter((b) => b.inViewport).length;
  const touchDragMoved = (dist(posStart, posAfterStick) ?? 0) > 0.5;
  const lookChanged = yawBefore !== null && posAfterLook?.yaw !== null && Math.abs(posAfterLook.yaw - yawBefore) > 0.02;
  const touchTapWorks = sensoryPressed.sensoryReduced === true && sensoryRestored === false;
  const dockWorks = Boolean(dockAfter?.changed);
  Object.assign(phoneResults, {
    ok: true,
    url: `${BASE}/seerah/world?scene=madinah-walk&diag=1`,
    viewport: { width: 390, height: 844, dpr: 3, isMobile: true, hasTouch: true },
    layout,
    touch: {
      stickDrag: { start: posStart, after: posAfterStick, distanceM: round(dist(posStart, posAfterStick)) },
      lookDrag: { yawBefore, yawAfter: posAfterLook?.yaw ?? null, info: lookTouchInfo },
      sensoryTap: { point: sensoryTapPoint, pressed: sensoryPressed, restored: sensoryRestored },
      muteTap: { point: muteTap, mutedBefore, mutedAfter: mutedAfterTap, toggled: mutedBefore !== mutedAfterTap },
      dockTap: { sceneBefore, target: dockTarget, after: dockAfter },
    },
    errors: bucket,
    verdict: {
      touchControlsVisible: Boolean(layout.touchControls?.visible && layout.stick?.visible && layout.look?.visible),
      noHorizontalOverflow: layout.horizontalOverflow === false,
      buttonsInViewport: `${buttonsInView}/${layout.buttons.length}`,
      allButtonsInViewport: buttonsInView === layout.buttons.length,
      buttonsSized: layout.buttons.every((b) => b.rect.w >= 36 && b.rect.h >= 36),
      hitTestsOk: Boolean(layout.stick?.centerHit && layout.sprint?.centerHit && layout.jump?.centerHit),
      touchDragMoved,
      lookChanged,
      touchTapWorks,
      muteTapToggled: mutedBefore !== mutedAfterTap,
      dockTouchNavigation: dockWorks,
      errorCount: errCount,
    },
  });
  console.log(
    `phone: controls=${phoneResults.verdict.touchControlsVisible} overflow=${layout.horizontalOverflow} buttonsInView=${buttonsInView}/${layout.buttons.length} ` +
      `stickMoved=${phoneResults.touch.stickDrag.distanceM}m lookYaw=${round(yawBefore)}->${round(posAfterLook?.yaw)} sensoryTap=${touchTapWorks} ` +
      `muteTap=${mutedBefore}->${mutedAfterTap} dock=${sceneBefore}->${dockAfter?.scene ?? "n/a"} errors=${errCount}`,
  );
  await context.close();
}

await browser.close();

const totalErrors = [desktopResults, reducedResults, phoneResults].reduce((sum, r) => {
  const e = r.errors ?? {};
  return sum + (e.consoleErrors?.length ?? 0) + (e.pageErrors?.length ?? 0) + (e.requestFailures?.length ?? 0);
}, 0);
const output = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  gpu,
  protocol: {
    browser: "Playwright chromium channel=chrome, headless new mode",
    gpuArgs: ["--ignore-gpu-blocklist", "--use-angle=d3d11", "--enable-gpu", "--no-sandbox"],
    softwareRenderingAllowed: false,
    inputs: "Playwright keyboard/mouse for desktop; CDP Input.dispatchTouchEvent + touchscreen.tap for real touch sequences on phone",
    axe: "@axe-core/playwright default ruleset",
  },
  desktop: desktopResults,
  reducedMotion: reducedResults,
  phone: phoneResults,
  summary: {
    desktopOk: Boolean(desktopResults.ok),
    reducedMotionOk: Boolean(reducedResults.ok),
    phoneOk: Boolean(phoneResults.ok),
    totalAppErrors: totalErrors,
  },
};
writeFileSync(`${OUT}/accessibility-summary.json`, `${JSON.stringify(output, null, 2)}\n`, "utf8");

const failedChecks = [];
for (const [section, obj] of [["desktop", desktopResults], ["reducedMotion", reducedResults], ["phone", phoneResults]]) {
  for (const [key, value] of Object.entries(obj.verdict ?? {})) {
    if (value === false) failedChecks.push(`${section}.${key}`);
  }
}
console.log(`\nWrote ${OUT}/accessibility-summary.json | appErrors=${totalErrors} | failedChecks=${failedChecks.join(", ") || "none"}`);
process.exit(failedChecks.length === 0 && totalErrors === 0 ? 0 : 1);
