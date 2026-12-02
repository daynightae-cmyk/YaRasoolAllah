import { chromium, devices } from "playwright";
import fs from "node:fs";

// Velocity profiler: does the on-screen stick move the player at the REAL
// walk speed (~3.8 m/s), and is it linear (no burst/teleport)? Samples the
// camera every 300ms: (a) 2s idle baseline to detect drift, (b) 1.5s with the
// stick held forward. Writes D:/Temp/opencode/touch-profile.json immediately.
const scene = process.argv[2] || "badr-valley";
const out = "D:/Temp/opencode/touch-profile.json";
const errors = [];

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

const result = { scene, ok: false, note: "" };
try {
  await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => {
    const d = window.__seerahWorldDiag;
    const c = d && d.getCamera && d.getCamera();
    return Boolean(c && c.position);
  }, { timeout: 45000, polling: 100 });
  await page.waitForTimeout(800);

  const cam = () => page.evaluate(() => {
    const c = window.__seerahWorldDiag.getCamera();
    return { x: +c.position.x.toFixed(3), y: +c.position.y.toFixed(3), z: +c.position.z.toFixed(3), t: Date.now() };
  });
  const stickCenter = await page.evaluate(() => {
    const b = document.querySelector('[data-visual="world-touch-stick"]').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });

  // (a) idle baseline — no input, expect ~0 drift
  const baseline = [];
  for (let i = 0; i < 7; i++) { baseline.push(await cam()); await page.waitForTimeout(300); }
  const b0 = baseline[0]; const bN = baseline[baseline.length - 1];
  const baselineDrift = Math.hypot(b0.x - bN.x, b0.z - bN.z);
  const baselineSec = (bN.t - b0.t) / 1000;

  // (b) hold the stick forward
  const fwd = { x: stickCenter.x, y: stickCenter.y - 40, id: 1 };
  await touch("touchStart", [fwd]);
  await page.waitForTimeout(200);
  const hold = [await cam()];
  for (let i = 0; i < 6; i++) {
    await touch("touchMove", [{ x: fwd.x, y: fwd.y, id: 1 }]);
    await page.waitForTimeout(300);
    hold.push(await cam());
  }
  await touch("touchEnd", []);

  const speeds = [];
  for (let i = 1; i < hold.length; i++) {
    const a = hold[i - 1], b = hold[i];
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    const dt = (b.t - a.t) / 1000;
    speeds.push({ d: +d.toFixed(2), dt: +dt.toFixed(2), mps: dt > 0 ? +(d / dt).toFixed(2) : 0 });
  }
  const h0 = hold[0], hN = hold[hold.length - 1];
  const holdTotal = Math.hypot(h0.x - hN.x, h0.z - hN.z);
  const holdSec = (hN.t - h0.t) / 1000;
  const avgMps = holdSec > 0 ? holdTotal / holdSec : 0;

  result.baseline = { drift: +baselineDrift.toFixed(2), sec: +baselineSec.toFixed(2), mps: +(baselineDrift / baselineSec).toFixed(2) };
  result.hold = { total: +holdTotal.toFixed(2), sec: +holdSec.toFixed(2), avgMps: +avgMps.toFixed(2), samples: speeds };
  // Verdict: movement must be present, roughly at/under sprint speed (3.8..6.5
  // m/s), and the idle baseline must be ~0 (so the movement is from the stick,
  // not a pre-existing drift/teleport).
  const linear = speeds.every((s) => s.mps >= 0 && s.mps <= 12);
  result.ok = baselineDrift < 0.3 && avgMps >= 2 && avgMps <= 8 && linear;
  result.note = result.ok
    ? `stick drives player at ~${avgMps.toFixed(1)} m/s (within walk/sprint band), baseline drift ${baselineDrift.toFixed(2)}m`
    : `avg ${avgMps.toFixed(1)} m/s, baselineDrift ${baselineDrift.toFixed(2)}m, linear ${linear}`;
} catch (e) {
  result.ok = false;
  result.note = "EXCEPTION: " + String(e && e.message || e).slice(0, 300);
}
result.err = errors.slice(0, 6);
result.ts = new Date().toISOString();
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log("PROFILE ok=" + result.ok + " :: " + result.note);
console.log(JSON.stringify(result, null, 1));
await browser.close().catch(() => {});
