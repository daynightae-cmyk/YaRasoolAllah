/**
 * Sources hall-first contract — /sources opens in the 3D treasury.
 *
 * The 3D treasury is the default scene of the wing. The complete DOM registry
 * stays one tap (and one deep link) away, a weak device or a reduced-motion
 * preference lands on the registry directly, and the phone gets a deliberate
 * graphics budget so the hall never costs the reader their battery.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/pages/SourcesPage.tsx");
const css = read("client/src/pages/SourcesPage.module.css");
const scene = read("client/src/visual-golden/components/three/InteriorScene3D.tsx");
const companion = read("client/src/visual-golden/components/assistant/AneesCompanion.tsx");

test("the hall is the default view and the registry is the explicit alternative", () => {
  assert.match(page, /type SourcesView = "treasury" \| "registry"/);
  assert.match(page, /function initialSourcesView\(\): SourcesView \| "auto"/);
  // Deep links that target a governed record or a search stay on the registry.
  assert.match(page, /params\.get\("view"\) === "registry" \|\| params\.get\("treasury"\) === "0"/);
  assert.match(page, /params\.get\("treasury"\) === "1"/);
  assert.match(page, /if \(params\.get\("source"\) \|\| params\.get\("q"\)\) return "registry"/);
  // Weak device or reduced motion: complete DOM registry, hall one tap away.
  assert.match(page, /motion === "reduced" \|\| lowCapacity \? "registry" : "treasury"/);
  assert.match(page, /const showTreasury = view === "treasury" && treasuryAvailable/);
});

test("view switches are reflected in the URL and the hall fails closed to the registry", () => {
  assert.match(page, /const applyView = \(next: SourcesView\) => \{/);
  assert.match(page, /url\.searchParams\.set\("treasury", "1"\)/);
  assert.match(page, /url\.searchParams\.set\("view", "registry"\)/);
  assert.match(page, /onExit=\{\(\) => applyView\("registry"\)\}/);
  assert.match(page, /setTreasuryFailed\(true\);\s*applyView\("registry"\);/);
});

test("the hall owns the shell content viewport without hand-measured heights", () => {
  assert.match(css, /:global\(#main-content\):has\(\.pageTreasury\)/);
  assert.match(css, /:global\(#main-content\):has\(\.pageTreasury\) > :global\(\.vg-page-enter\)/);
  assert.match(css, /\.pageTreasury \.composition \{\s*display: none;/);
  assert.match(css, /\.treasuryStage > \[data-visual="sources-treasury"\]/);
});

test("the governed record docks beside the hall and folds into a sheet on phones", () => {
  assert.match(page, /id="treasury-record-body"/);
  assert.match(page, /aria-expanded=\{recordSheetOpen\}/);
  assert.match(page, /فتح السجل/);
  assert.match(page, /إغلاق السجل/);
  assert.match(css, /\.treasuryCardBody\[data-open="false"\] \{ display: none; \}/);
  assert.match(css, /\.treasuryStage \[data-interior-overlay\] \{\s*align-self: flex-end;/);
  // The record details come before the drawer filters so the phone sheet opens
  // on the record, not on a wall of filter chips.
  const rightsAt = page.indexOf("<p className={styles.treasuryRights}");
  const recordsAt = page.indexOf("className={styles.treasuryRecords}");
  const drawersAt = page.indexOf("className={styles.treasuryDrawers}");
  assert.ok(rightsAt > 0 && rightsAt < recordsAt && recordsAt < drawersAt);
});

test("the companion yields the phone hall and parks in the desktop artwork", () => {
  assert.match(page, /data-anees-park/);
  assert.match(page, /data-anees-yield/);
  assert.match(companion, /document\.querySelector\("\[data-anees-yield\]"\)/);
  assert.match(companion, /data-yielded=\{yielded \? "true" : "false"\}/);
  assert.match(css, /\.aneesYield \{ display: none; \}/);
});

test("phones get a bounded graphics budget for interior scenes", () => {
  assert.match(scene, /function handsetBudget\(host: HTMLElement\)/);
  assert.match(scene, /pixelRatioCap: 1, frameIntervalMs: 1000 \/ 30, shadows: "off"/);
  assert.match(scene, /\.\.\.handsetBudget\(host\)/);
  // The budget must not bypass the runtime's own tier policy.
  assert.match(scene, /new ThreeRuntime\(\{/);
});
