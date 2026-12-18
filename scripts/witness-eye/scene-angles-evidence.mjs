/**
 * Three-angle visual evidence per Seerah scene, driven only by real user input:
 *   1. entry frame
 *   2. after holding Shift+W until the player actually moves ~50 m
 *   3. after drag-looking until the view turns ~180 degrees
 *
 * Usage: node scripts/witness-eye/scene-angles-evidence.mjs --base http://127.0.0.1:3205 [--only scene-id]
 */
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = getArg("base", "http://127.0.0.1:3205");
const ONLY = getArg("only", "").split(",").filter(Boolean);
const OUT_DIR = "docs/evidence/witness-eye-20261218/angles";
const SHOT_DIR = `${OUT_DIR}/screenshots`;
const SUMMARY_PATH = `${OUT_DIR}/scene-angles-summary.json`;
mkdirSync(SHOT_DIR, { recursive: true });

const TARGET_METERS = 50;
const TARGET_TURN_RAD = Math.PI;
const DRAG_SENSITIVITY = 0.0042; // FirstPersonController DRAG_LOOK_SENSITIVITY
const TURN_TOLERANCE_RAD = (12 * Math.PI) / 180;

// Optional opening look-drag per scene (signed pixels for the real left-button
// drag helper; positive drags left and turns the view counter-clockwise).
// hira-cave: the cave massif blocks the straight northern approach ~39 m in.
// Turning east first with a real drag follows the open valley floor so the
// 50 m point and its reverse 180° view both stay inside the lit scene.
const INITIAL_LOOK_DRAG_PX = { "hira-cave": -374 };

const facts = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"));
const sceneIds = facts.scenes.map((s) => s.id).filter((id) => ONLY.length === 0 || ONLY.includes(id));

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
      };
    }).catch(() => null);
    if (last?.hasDiag && last?.hasHandle && last?.ambient === "ready") return true;
    await page.waitForTimeout(1000);
  }
  throw new Error(`world not ready after ${timeoutMs}ms (last=${JSON.stringify(last)})`);
}

async function readState(page) {
  return page.evaluate(() => {
    const d = window.__seerahWorldDiag;
    const handle = d?.getHandle?.();
    const st = handle?.getPlayerState?.();
    const stats = typeof d?.getAmbientStats === "function" ? d.getAmbientStats() : null;
    return {
      x: st?.position?.x ?? null,
      y: st?.position?.y ?? null,
      z: st?.position?.z ?? null,
      yaw: st?.yaw ?? null,
      pitch: st?.pitch ?? null,
      drawCalls: stats?.drawCalls ?? null,
      visibleEntities: stats?.visibleEntities ?? null,
      humans: stats?.humans ?? null,
    };
  });
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

async function dragLook(page, pixels) {
  await page.evaluate(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  });
  await page.mouse.move(640, 420);
  await page.mouse.down();
  await page.mouse.move(640 - pixels, 420, { steps: 14 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=user-gesture-required"],
});

const results = [];
for (const sceneId of sceneIds) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const externalFontRequests = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const source = `${msg.text()} ${msg.location()?.url ?? ""}`;
    if (/fonts\.(googleapis|gstatic)\.com/.test(source)) return;
    consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    const line = `${req.url()} :: ${req.failure()?.errorText ?? ""}`;
    if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) externalFontRequests.push(line);
    else failedRequests.push(line);
  });

  const started = Date.now();
  let error = null;
  let entry = null;
  let afterMove = null;
  let afterTurn = null;
  let movement = null;
  let rotation = null;
  const shots = {};
  try {
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(sceneId)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(page);
    // Let the entrance title card fade and the first lit frames settle.
    await page.waitForTimeout(4500);
    entry = await readState(page);
    shots.entry = `${SHOT_DIR}/${sceneId}-angle-1-entry.png`;
    await page.screenshot({ path: shots.entry, timeout: 60000 });

    // ---- Movement: real Shift+W keystrokes until ~50 m are actually covered.
    const sx = entry.x;
    const sz = entry.z;
    const movedMeters = async () => {
      const s = await readState(page);
      return Math.hypot(s.x - sx, s.z - sz);
    };
    const initialLookDragPx = INITIAL_LOOK_DRAG_PX[sceneId] ?? 0;
    if (initialLookDragPx !== 0) await dragLook(page, initialLookDragPx);
    await page.keyboard.down("ShiftLeft");
    await page.keyboard.down("KeyW");
    let elapsedMs = 0;
    let stalledTicks = 0;
    let lastMoved = 0;
    let sidesteps = 0;
    let escapeSide = "KeyD";
    let failedEscapes = 0;
    let turnFallbacks = 0;
    while (elapsedMs < 360000) {
      await page.waitForTimeout(1200);
      elapsedMs += 1200;
      const moved = await movedMeters();
      if (moved >= TARGET_METERS) break;
      if (moved - lastMoved < 0.35) stalledTicks += 1;
      else {
        stalledTicks = 0;
        failedEscapes = 0;
      }
      lastMoved = moved;
      if (stalledTicks >= 3) {
        // Blocked by a solid: strafe with real keys. Keep the same side while
        // it makes progress so repeated attempts slide around the obstacle
        // instead of cancelling each other out.
        await page.keyboard.up("KeyW");
        const before = await movedMeters();
        await page.keyboard.down(escapeSide);
        await page.waitForTimeout(3200);
        await page.keyboard.up(escapeSide);
        const after = await movedMeters();
        sidesteps += 1;
        if (after - before < 0.2) {
          failedEscapes += 1;
          if (failedEscapes >= 2) {
            // Both sides are blocked; turn the view with a real drag and
            // explore a new heading instead of grinding against the wall.
            escapeSide = escapeSide === "KeyD" ? "KeyA" : "KeyD";
            await dragLook(page, 374);
            failedEscapes = 0;
            turnFallbacks += 1;
          } else {
            escapeSide = escapeSide === "KeyD" ? "KeyA" : "KeyD";
          }
        } else {
          failedEscapes = 0;
        }
        stalledTicks = 0;
        lastMoved = await movedMeters();
        await page.keyboard.down("KeyW");
      }
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ShiftLeft");
    await page.waitForTimeout(700);
    afterMove = await readState(page);
    const displacement = Math.hypot(afterMove.x - sx, afterMove.z - sz);
    movement = {
      displacementMeters: Number(displacement.toFixed(2)),
      wallMs: elapsedMs,
      sidesteps,
      turnFallbacks,
      ...(initialLookDragPx ? { initialLookDragPx } : {}),
      reachedTarget: displacement >= TARGET_METERS - 2,
    };
    shots.move50 = `${SHOT_DIR}/${sceneId}-angle-2-move50.png`;
    await page.screenshot({ path: shots.move50, timeout: 60000 });

    // ---- Rotation: real left-button drags until the view turns ~180 degrees.
    const yawBefore = afterMove.yaw;
    let cumulativeTurn = 0;
    let prevYaw = yawBefore;
    let drags = 0;
    const cx = 640;
    const cy = 420;
    while (Math.abs(cumulativeTurn) < TARGET_TURN_RAD - TURN_TOLERANCE_RAD && drags < 14) {
      const remaining = TARGET_TURN_RAD - Math.abs(cumulativeTurn);
      const px = Math.max(60, Math.min(520, Math.round(remaining / DRAG_SENSITIVITY)));
      // Drag right-to-left: yaw -= dx * sensitivity, so negative dx turns the view positively.
      await page.evaluate(() => {
        if (document.pointerLockElement) document.exitPointerLock();
      });
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - px, cy, { steps: 14 });
      await page.mouse.up();
      await page.waitForTimeout(350);
      const s = await readState(page);
      cumulativeTurn += wrapAngle(s.yaw - prevYaw);
      prevYaw = s.yaw;
      drags += 1;
    }
    afterTurn = await readState(page);
    rotation = {
      yawDeltaDegrees: Number(((Math.abs(cumulativeTurn) * 180) / Math.PI).toFixed(1)),
      drags,
      reachedTarget: Math.abs(cumulativeTurn) >= TARGET_TURN_RAD - TURN_TOLERANCE_RAD,
    };
    shots.turn180 = `${SHOT_DIR}/${sceneId}-angle-3-turn180.png`;
    await page.screenshot({ path: shots.turn180, timeout: 60000 });
  } catch (e) {
    error = String(e);
  }

  const errorsTotal = consoleErrors.length + pageErrors.length + failedRequests.length;
  const rec = {
    sceneId,
    ok: !error && errorsTotal === 0 && Boolean(movement?.reachedTarget) && Boolean(rotation?.reachedTarget),
    error,
    loadMs: Date.now() - started,
    entry,
    afterMove,
    afterTurn,
    movement,
    rotation,
    screenshots: shots,
    consoleErrors,
    pageErrors,
    failedRequests,
    externalFontRequests: [...new Set(externalFontRequests)],
  };
  results.push(rec);
  console.log(
    `${sceneId}: ${rec.ok ? "ok" : "FAIL"} moved=${movement?.displacementMeters ?? "n/a"}m ` +
      `turned=${rotation?.yawDeltaDegrees ?? "n/a"}deg drags=${rotation?.drags ?? "n/a"} ` +
      `draws=${afterTurn?.drawCalls ?? "n/a"} errs=${errorsTotal}${error ? ` err=${error}` : ""}`,
  );
  // Persist after every scene so a late interruption never loses captured evidence.
  const byScene = new Map();
  if (existsSync(SUMMARY_PATH)) {
    try {
      for (const r of JSON.parse(readFileSync(SUMMARY_PATH, "utf8")).results ?? []) byScene.set(r.sceneId, r);
    } catch {
      // Rebuild from this run when the previous report is unreadable.
    }
  }
  for (const r of results) byScene.set(r.sceneId, r);
  const merged = [...byScene.values()].sort((a, b) => String(a.sceneId).localeCompare(String(b.sceneId)));
  writeFileSync(
    SUMMARY_PATH,
    JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, renderer: "Chrome headless + SwiftShader (visual/layout only)", results: merged }, null, 2),
    "utf8",
  );
  await context.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`SUMMARY scenes=${results.length} ok=${results.length - failed.length} failed=${failed.length}`);
process.exit(failed.length ? 1 : 0);
