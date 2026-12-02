import { chromium, devices } from "playwright";
import fs from "node:fs";

// One short, INDEPENDENT functional touch test per invocation.
// Usage: node scripts/_tmp-touch-one.mjs <1|2|3|4> [scene]
//   1 stick-moves   — hold the analog stick forward; player must displace.
//   2 release-stops — hold then release; player must NOT keep sliding.
//   3 look-turns    — drag the look pad; camera direction must change.
//   4 multitouch    — stick + look at once; both must act simultaneously.
// Each run writes its measured result to D:/Temp/opencode/touch-t<N>.json
// IMMEDIATELY after measuring (before any screenshot), so a host restart or
// a slow/failed screenshot can never lose the measurement. No git, no
// cleanup, no writes outside D:/Temp/opencode. Read-only against the app.
const which = process.argv[2] || "1";
const scene = process.argv[3] || "badr-valley";
const out = `D:/Temp/opencode/touch-t${which}.json`;
const shot = `D:/Temp/opencode/touch-t${which}.png`;
const errors = [];

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

const result = { which, scene, ok: false, note: "" };
try {
  await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });

  // Wait for the runtime to be ready (diag camera non-null) instead of a
  // blind fixed sleep — faster when warm, still bounded.
  await page.waitForFunction(() => {
    const d = window.__seerahWorldDiag;
    const c = d && d.getCamera && d.getCamera();
    return Boolean(c && c.position);
  }, { timeout: 45000, polling: 100 });
  await page.waitForTimeout(600); // one settle frame

  const cam = () => page.evaluate(() => {
    const c = window.__seerahWorldDiag.getCamera();
    return { x: +c.position.x.toFixed(3), y: +c.position.y.toFixed(3), z: +c.position.z.toFixed(3) };
  });
  const dir = () => page.evaluate(() => {
    const d = window.__seerahWorldDiag;
    const c = d.getCamera();
    const v = new (d.getTHREE().Vector3)();
    c.getWorldDirection(v);
    return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3) };
  });
  const stickCenter = await page.evaluate(() => {
    const b = document.querySelector('[data-visual="world-touch-stick"]').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  const lookZone = await page.evaluate(() => {
    const b = document.querySelector('[data-visual="world-touch-look"]').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });

  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  if (which === "1") {
    const p0 = await cam();
    const fwd = { x: stickCenter.x, y: stickCenter.y - 40, id: 1 };
    await touch("touchStart", [fwd]);
    for (let i = 0; i < 6; i++) { await touch("touchMove", [{ x: fwd.x, y: fwd.y - i * 0.5, id: 1 }]); await page.waitForTimeout(250); }
    const p1 = await cam();
    await touch("touchEnd", []);
    const moved = dist(p0, p1);
    result.p0 = p0; result.p1 = p1; result.movedWhileHeld = +moved.toFixed(2);
    result.ok = moved > 0.5;
    result.note = moved > 0.5 ? "player advanced while stick held" : "no/insufficient displacement";
  } else if (which === "2") {
    const fwd = { x: stickCenter.x, y: stickCenter.y - 40, id: 1 };
    await touch("touchStart", [fwd]);
    for (let i = 0; i < 5; i++) { await touch("touchMove", [{ x: fwd.x, y: fwd.y, id: 1 }]); await page.waitForTimeout(220); }
    await touch("touchEnd", []);
    await page.waitForTimeout(350);
    const q0 = await cam();
    await page.waitForTimeout(2000); // grace: must be at rest
    const q1 = await cam();
    const drift = dist(q0, q1);
    result.atRest = q0; result.after2s = q1; result.driftAfterRelease = +drift.toFixed(2);
    result.ok = drift < 0.15;
    result.note = drift < 0.15 ? "player stopped on release" : "player kept sliding after release";
  } else if (which === "3") {
    const y0 = await dir();
    const lp = { x: lookZone.x, y: lookZone.y, id: 2 };
    await touch("touchStart", [lp]);
    for (let i = 1; i <= 8; i++) { await touch("touchMove", [{ x: lookZone.x + i * 20, y: lookZone.y, id: 2 }]); await page.waitForTimeout(120); }
    await touch("touchEnd", []);
    await page.waitForTimeout(300);
    const y1 = await dir();
    const turned = Math.hypot(y0.x - y1.x, y0.z - y1.z);
    result.y0 = y0; result.y1 = y1; result.turned = +turned.toFixed(3);
    result.ok = turned > 0.01;
    result.note = turned > 0.01 ? "camera direction changed on look drag" : "no camera turn";
  } else if (which === "4") {
    const m0 = await cam();
    const d0 = await dir();
    const s = { x: stickCenter.x, y: stickCenter.y - 40, id: 1 };
    const l = { x: lookZone.x, y: lookZone.y, id: 2 };
    await touch("touchStart", [s, l]);
    for (let i = 1; i <= 6; i++) {
      await touch("touchMove", [
        { x: s.x, y: s.y - i * 0.5, id: 1 },
        { x: l.x + i * 12, y: l.y, id: 2 },
      ]);
      await page.waitForTimeout(220);
    }
    await touch("touchEnd", []);
    await page.waitForTimeout(300);
    const m1 = await cam();
    const d1 = await dir();
    const moved = Math.hypot(m0.x - m1.x, m0.z - m1.z);
    const turned = Math.hypot(d0.x - d1.x, d0.z - d1.z);
    result.moved = +moved.toFixed(2); result.turned = +turned.toFixed(3);
    result.ok = moved > 0.5 && turned > 0.01;
    result.note = result.ok ? "move + look acted simultaneously" : (moved > 0.5 ? "moved only" : "looked only / neither");
  } else {
    result.note = "unknown test id";
  }
} catch (e) {
  result.ok = false;
  result.note = "EXCEPTION: " + String(e && e.message || e).slice(0, 300);
}

result.err = errors.slice(0, 6);
result.ts = new Date().toISOString();
// Save the measurement IMMEDIATELY — before the screenshot, which is the
// part that can time out under SwiftShader.
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log("RESULT " + which + " ok=" + result.ok + " :: " + result.note);
console.log(JSON.stringify(result));

// Screenshot is best-effort evidence; never let it lose the measurement.
try {
  await page.screenshot({ path: shot, timeout: 60000 });
  console.log("SHOT " + shot);
} catch (e) {
  console.log("SHOT_FAILED " + String(e && e.message || e).slice(0, 120));
}
await browser.close().catch(() => {});
