import { chromium, devices } from "playwright";

// Functional touch test: does the on-screen stick ACTUALLY move the player,
// stop on release, and does the look pad turn the camera — via REAL touch
// events (CDP) that Chromium converts to pointer events with valid pointerId
// + pointer capture. Not a stub, not a screenshot — measured camera deltas.
const scene = process.argv[2] || "badr-valley";
const errors = [];

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(`http://127.0.0.1:3000/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(14000);

const cam = () => page.evaluate(() => {
  const d = window.__seerahWorldDiag;
  const c = d && d.getCamera && d.getCamera();
  if (!c) return null;
  return { x: +c.position.x.toFixed(3), y: +c.position.y.toFixed(3), z: +c.position.z.toFixed(3) };
});

const stickCenter = await page.evaluate(() => {
  const s = document.querySelector('[data-visual="world-touch-stick"]');
  const b = s.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
});

const lookZone = await page.evaluate(() => {
  const z = document.querySelector('[data-visual="world-touch-look"]');
  const b = z.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
});

const cdp = await context.newCDPSession(page);
const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });

// ---- TEST 1: hold the stick up (forward) -> player advances, then stops on release
const p0 = await cam();
// Push the knob UP (forward = -y on screen = negative dy).
const fwd = { x: stickCenter.x, y: stickCenter.y - 40, id: 1 };
await touch("touchStart", [fwd]);
await page.waitForTimeout(300);
// Keep the finger held (tiny jitter to ensure move events fire).
for (let i = 0; i < 8; i++) {
  await touch("touchMove", [{ x: fwd.x, y: fwd.y - i * 0.5, id: 1 }]);
  await page.waitForTimeout(200);
}
const p1 = await cam();          // while held -> should have moved
await touch("touchEnd", []);     // release
await page.waitForTimeout(400);
const p2 = await cam();          // just after release
await page.waitForTimeout(2500); // grace: must NOT keep sliding
const p3 = await cam();

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const movedWhileHeld = dist(p0, p1);
const movedAfterRelease = dist(p2, p3);
console.log("STICK", JSON.stringify({ p0, p1, p2, p3, movedWhileHeld: +movedWhileHeld.toFixed(2), movedAfterRelease: +movedAfterRelease.toFixed(2) }));

// ---- TEST 2: look pad drag turns the camera
const yaw = () => page.evaluate(() => {
  const d = window.__seerahWorldDiag;
  const c = d && d.getCamera && d.getCamera();
  if (!c) return null;
  const dir = c.getWorldDirection();
  return { x: +dir.x.toFixed(3), z: +dir.z.toFixed(3) };
});
const y0 = await yaw();
const lp = { x: lookZone.x, y: lookZone.y, id: 2 };
await touch("touchStart", [lp]);
for (let i = 0; i < 6; i++) {
  await touch("touchMove", [{ x: lookZone.x + i * 18, y: lookZone.y, id: 2 }]);
  await page.waitForTimeout(120);
}
await touch("touchEnd", []);
await page.waitForTimeout(300);
const y1 = await yaw();
const lookTurned = Math.hypot(y0.x - y1.x, y0.z - y1.z);
console.log("LOOK", JSON.stringify({ y0, y1, turned: +lookTurned.toFixed(3) }));

// ---- TEST 3: multi-touch — stick (id 1) + look (id 2) held at once
const m0 = await cam();
await touch("touchStart", [
  { x: stickCenter.x, y: stickCenter.y - 40, id: 1 },
  { x: lookZone.x, y: lookZone.y, id: 2 },
]);
for (let i = 0; i < 6; i++) {
  await touch("touchMove", [
    { x: stickCenter.x, y: stickCenter.y - 40, id: 1 },
    { x: lookZone.x + i * 10, y: lookZone.y, id: 2 },
  ]);
  await page.waitForTimeout(200);
}
await touch("touchEnd", []);
const m1 = await cam();
const multiMoved = Math.hypot(m0.x - m1.x, m0.z - m1.z);
console.log("MULTI", JSON.stringify({ moved: +multiMoved.toFixed(2) }));

console.log("ERR", JSON.stringify(errors.slice(0, 6)));
await browser.close();
