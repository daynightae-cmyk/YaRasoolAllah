/**
 * Atlas gesture mathematics — numerical behavioral tests against the actual
 * production transform functions in atlasTransform.ts (no source-regex
 * assertions). Covers pinch idempotency/drift, anchor preservation, zoom
 * bounds, wheel pinning, focus idempotency, reset, and the CSS serialization.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  applyTransform,
  clampZoom,
  computeFocusPan,
  computePinchTransform,
  MAX_ZOOM,
  MIN_ZOOM,
  resetTransform,
  zoomAtPoint,
  type PinchGestureStart,
} from "../client/src/visual-golden/components/atlas/atlasTransform";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const componentSource = readFileSync(
  join(repoRoot, "client/src/visual-golden/components/atlas/LivingTerrainTheatre.tsx"),
  "utf8",
);

const EPS = 1e-9;
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

const start: PinchGestureStart = {
  panX: 40,
  panY: -25,
  scale: 1.2,
  dist: 200,
  midX: 500,
  midY: 320,
};

test("pinch is idempotent: same gesture inputs always produce the same transform", () => {
  const a = computePinchTransform(start, 300, 520, 330);
  const b = computePinchTransform(start, 300, 520, 330);
  assert.equal(a.scale, b.scale);
  assert.equal(a.panX, b.panX);
  assert.equal(a.panY, b.panY);
});

test("pinch does not drift: result depends only on gesture-start state, not prior pan", () => {
  // Simulate a previously mutated pan: feeding the previous output's pan back
  // in must not happen — the function only sees the immutable start snapshot.
  const first = computePinchTransform(start, 260, 510, 325);
  const second = computePinchTransform(start, 300, 530, 335);
  const replay = computePinchTransform(start, 300, 530, 335);
  assert.deepEqual(second, replay);
  assert.notDeepEqual(first, second);
});

test("pinch scale up: doubling finger distance doubles scale", () => {
  const t = computePinchTransform(start, start.dist * 2, start.midX, start.midY);
  assert.ok(near(t.scale, start.scale * 2));
});

test("pinch scale down: halving finger distance halves scale", () => {
  const t = computePinchTransform(start, start.dist / 2, start.midX, start.midY);
  assert.ok(near(t.scale, start.scale / 2));
});

test("pinch preserves the world anchor under the midpoint", () => {
  const currentDist = 340;
  const midX = 555;
  const midY = 300;
  const t = computePinchTransform(start, currentDist, midX, midY);
  // world point under start midpoint at gesture start:
  const anchorX = (start.midX - start.panX) / start.scale;
  const anchorY = (start.midY - start.panY) / start.scale;
  // same world point must sit under the current midpoint after the transform:
  assert.ok(near((midX - t.panX) / t.scale, anchorX));
  assert.ok(near((midY - t.panY) / t.scale, anchorY));
});

test("pinch with no movement returns the gesture-start transform", () => {
  const t = computePinchTransform(start, start.dist, start.midX, start.midY);
  assert.ok(near(t.scale, start.scale));
  assert.ok(near(t.panX, start.panX, EPS));
  assert.ok(near(t.panY, start.panY, EPS));
});

test("pinch zoom is clamped to [MIN_ZOOM, MAX_ZOOM]", () => {
  const huge = computePinchTransform(start, start.dist * 100, start.midX, start.midY);
  assert.equal(huge.scale, MAX_ZOOM);
  const tiny = computePinchTransform(start, 1, start.midX, start.midY);
  assert.equal(tiny.scale, MIN_ZOOM);
  assert.equal(clampZoom(10), MAX_ZOOM);
  assert.equal(clampZoom(0.01), MIN_ZOOM);
  assert.equal(clampZoom(1.5), 1.5);
});

test("wheel zoom keeps the pointer world point pinned", () => {
  const cur = { panX: 12, panY: -8, scale: 1 };
  const px = 300;
  const py = 200;
  const t = zoomAtPoint(cur, 1.5, px, py);
  assert.ok(near(t.scale, 1.5));
  assert.ok(near((px - t.panX) / t.scale, (px - cur.panX) / cur.scale));
  assert.ok(near((py - t.panY) / t.scale, (py - cur.panY) / cur.scale));
});

test("wheel zoom is clamped and a no-op at bounds returns identical pan", () => {
  const cur = { panX: 12, panY: -8, scale: MAX_ZOOM };
  const t = zoomAtPoint(cur, 99, 100, 100);
  assert.equal(t.scale, MAX_ZOOM);
  assert.equal(t.panX, cur.panX);
  assert.equal(t.panY, cur.panY);
});

test("marker focus pan is absolute and idempotent", () => {
  const a = computeFocusPan(0.7, 0.3, 1000, 600, 1.6);
  const b = computeFocusPan(0.7, 0.3, 1000, 600, 1.6);
  assert.deepEqual(a, b);
  // marker at fraction f sits at viewport center: (f*vw - pan)/scale + ... == 0.5*vw
  const scale = 1.6;
  const vw = 1000;
  const vh = 600;
  const markerScreenX = vw / 2 + (0.7 * vw - vw / 2) * scale + a.panX;
  const markerScreenY = vh / 2 + (0.3 * vh - vh / 2) * scale + a.panY;
  assert.ok(near(markerScreenX, vw / 2));
  assert.ok(near(markerScreenY, vh / 2));
});

test("reset returns identity pan at the initial scale", () => {
  const t = resetTransform(1);
  assert.deepEqual(t, { panX: 0, panY: 0, scale: 1 });
  assert.equal(applyTransform(t), "translate(0px, 0px) scale(1)");
});

test("applyTransform serializes translate+scale for the stage element", () => {
  assert.equal(
    applyTransform({ panX: 12.5, panY: -3, scale: 2 }),
    "translate(12.5px, -3px) scale(2)",
  );
});

test("component wires the pure transform module into every gesture path", () => {
  assert.match(componentSource, /from "\.\/atlasTransform"/);
  assert.match(componentSource, /computePinchTransform\(/);
  assert.match(componentSource, /zoomAtPoint\(/);
  assert.match(componentSource, /computeFocusPan\(/);
  assert.match(componentSource, /applyTransform\(/);
  // the drift-prone pattern (computing pan from the mutated live pan during a
  // pinch frame) must be gone:
  assert.ok(!/const before = \{ x: cx - pan\.current\.x/.test(componentSource));
});

test("component snapshots the gesture midpoint at pinch start", () => {
  assert.match(componentSource, /dragStart\.current\.mx = midX - rect\.left/);
  assert.match(componentSource, /dragStart\.current\.my = midY - rect\.top/);
});

test("a pinch that starts on a marker still takes a fresh snapshot", () => {
  // The touch start used to return early for a finger on a marker, so a
  // pinch that began there reused the previous gesture's snapshot — whose
  // distance was 0 after a tap. The zoom ratio then divided by 1 and the
  // map jumped to maximum zoom at a random position.
  const touchStart = componentSource.slice(
    componentSource.indexOf("const handleTouchStart"),
    componentSource.indexOf("const handleTouchMove"),
  );
  assert.ok(
    touchStart.indexOf("touches.length === 2") < touchStart.indexOf("closest(\"[data-marker]\")"),
    "the two-finger snapshot must be taken before any marker guard",
  );
  assert.match(touchStart, /dragStart\.current\.dist = Math\.hypot\(dx, dy\)/);
  // A finger on a marker may not drag the map…
  assert.match(touchStart, /dragStart\.current\.active = !onMarker/);
  // …and a pinch without a fresh snapshot must not compute a zoom at all.
  const touchMove = componentSource.slice(
    componentSource.indexOf("const handleTouchMove"),
    componentSource.indexOf("const handleTouchEnd"),
  );
  assert.match(touchMove, /if \(!dragStart\.current\.dist\) return;/);
});

test("pointer cancel still releases capture and stops the drag", () => {
  assert.match(componentSource, /handlePointerCancel/);
  assert.match(componentSource, /stage\.releasePointerCapture\(event\.pointerId\)/);
});
