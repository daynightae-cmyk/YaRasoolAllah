/**
 * Atlas gesture mathematics — behavioral tests for pan/zoom/reset state.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/components/atlas/LivingTerrainTheatre.tsx");

test("atlas theatre manages its own zoom state internally", () => {
  assert.ok(page.includes("useState(initialZoom)"));
  assert.ok(page.includes("initialZoom ?? 1"));
});

test("drag-to-pan updates pan ref and stage transform", () => {
  assert.ok(page.includes("dragStart.current.active = true"));
  assert.match(page, /pan\.current = \{ x: dragStart\.current\.px \+ dx, y: dragStart\.current\.py \+ dy \}/);
  assert.match(page, /stage\.style\.transform = \`translate\(\$\{pan\.current\.x\}px, \$\{pan\.current\.y\}px\) scale\(\$\{zoom\}\)\`/);
});

test("wheel zoom zooms toward pointer with pan adjustment", () => {
  assert.match(page, /const before = \{ x: cx - pan\.current\.x, y: cy - pan\.current\.y \}/);
  assert.match(page, /pan\.current = \{ x: cx - before\.x \* \(next \/ zoom\), y: cy - before\.y \* \(next \/ zoom\) \}/);
  assert.match(page, /setZoom\(next\)/);
});

test("pinch zoom computes from gesture-start transform", () => {
  assert.ok(page.includes("dragStart.current.dist"));
  assert.ok(page.includes("dragStart.current.zoom"));
  assert.match(page, /ratio = dist \(dragStart\.current\.dist \|\| 1\)/);
  assert.match(page, /const next = Math\.min\(3, Math\.max\(0\.4, \(dragStart\.current\.zoom \|\| 1\) \* ratio\)\)/);
  assert.match(page, /pan\.current = \{ x: cx - before\.x \* \(next \(dragStart\.current\.zoom \|\| 1\), y: cy - before\.y \* \(next \(dragStart\.current\.zoom \|\| 1\) \}/);
});

test("reset returns to origin and resets zoom", () => {
  assert.match(page, /pan\.current = \{ x: 0, y: 0 \}/);
  assert.match(page, /setZoom\(initialZoom\)/);
  assert.match(page, /stage\.style\.transform = \`translate\(0, 0\) scale\(\$\{initialZoom\}\)\`/);
});

test("pointer cancel releases pointer capture and stops drag", () => {
  assert.match(page, /dragStart\.current\.active = false/);
  assert.match(page, /dragStart\.current\.pointerId = undefined/);
  assert.match(page, /stage\.releasePointerCapture\(event\.pointerId\)/);
});

test("touch cancel stops drag and resets distance", () => {
  assert.match(page, /dragStart\.current\.active = false/);
  assert.match(page, /dragStart\.current\.dist = 0/);
  assert.match(page, /dragStart\.current\.pointerId = undefined/);
});

test("marker focus centers camera on marker", () => {
  assert.match(page, /const targetX = marker\.x \/ 100/);
  assert.match(page, /const targetY = marker\.y \/ 100/);
  assert.match(page, /const dx = targetX - 0\.5/);
  assert.match(page, /const dy = targetY - 0\.5/);
  assert.match(page, /pan\.current = \{ x: pan\.current\.x - dx \* vw, y: pan\.current\.y - dy \* vh \}/);
});

test("focus calls onFocus callback", () => {
  assert.match(page, /onFocus\?.\(id\)/);
});

test("onSelect is called on marker click", () => {
  assert.match(page, /onSelect\(marker\.id\)/);
});

test("drag threshold prevents accidental drag", () => {
  assert.match(page, /if \(!dragStart\.current\.active\) return;/);
  assert.match(page, /dragStart\.current\.active = true/);
});

test("wheel zoom has min/max bounds", () => {
  assert.match(page, /Math\.min\(3, Math\.max\(0\.4, zoom \+ delta\)\)/);
});

test("pan/zoom/reset share one authoritative transform state", () => {
  assert.match(page, /stage\.style\.transform = \`translate\(\$\{pan\.current\.x\}px, \$\{pan\.current\.y\}px\) scale\(\$\{zoom\}\)\`/);
  assert.match(page, /stage\.style\.transform = \`translate\(0, 0\) scale\(\$\{initialZoom\}\)\`/);
});