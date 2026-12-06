/**
 * Overflow evidence contract.
 *
 * The audit found two evidence defects, not layout defects:
 *  1. `smoke-atlas-gestures.mjs` and `capture-atlas-narrative-walk.mjs`
 *     reported `overflow: true` when the document *fit* the viewport, so a
 *     reader of the artifact could not tell a pass from a failure.
 *  2. `smoke-seerah-play-to-enter.mjs` stored the result of an Escape
 *     keydown in `baseOverflow` — a field that measured nothing.
 *
 * This suite locks the semantics: a field named `*overflow*` must be true
 * when there IS overflow, and a "fits" measurement must be named `fits…`.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const scriptsDir = join(repoRoot, "scripts");

const harnesses = readdirSync(scriptsDir)
  .filter((name) => /^(smoke|capture)-.+\.mjs$/.test(name))
  .map((name) => ({ name, source: readFileSync(join(scriptsDir, name), "utf8") }));

test("an overflow-named measurement is never bound to a 'fits' comparison", () => {
  const offenders: string[] = [];
  // Only assignments/fields whose *name* claims overflow are checked: a
  // predicate string like "has no horizontal overflow" is correct with `<=`.
  const pattern = /\b([A-Za-z_$][\w$]*[Oo]verflow[\w$]*)\s*[:=]\s*[^\n]*<=/;
  for (const { name, source } of harnesses) {
    for (const line of source.split(/\r?\n/)) {
      const match = pattern.exec(line);
      if (match) offenders.push(`${name}: ${match[1]} = ${line.trim()}`);
    }
  }
  assert.deepEqual(offenders, [], offenders.join("\n"));
});

test("the atlas evidence names its fit measurement for what it means", () => {
  const atlas = harnesses.find((item) => item.name === "smoke-atlas-gestures.mjs");
  const capture = harnesses.find((item) => item.name === "capture-atlas-narrative-walk.mjs");
  assert.ok(atlas && capture);
  for (const harness of [atlas, capture]) {
    assert.match(harness.source, /fitsViewport/, `${harness.name} must report fitsViewport`);
    assert.doesNotMatch(
      harness.source,
      /\boverflow:\s*document/,
      `${harness.name} must not report a bare overflow boolean`,
    );
    // The measurement must carry the raw numbers a reader can audit.
    assert.match(harness.source, /scrollWidth/, harness.name);
    assert.match(harness.source, /clientWidth/, harness.name);
  }
  // The atlas harness turns a non-fit into a failure with real numbers.
  assert.match(atlas.source, /if \(!table\.fitsViewport\)/);
  assert.match(capture.source, /if \(!layout\.fitsViewport\)/);
  assert.match(capture.source, /if \(!phoneLayout\.fitsViewport\)/);
});

test("the Seerah world harness measures the base layout instead of the Escape key", () => {
  const seerah = harnesses.find((item) => item.name === "smoke-seerah-play-to-enter.mjs");
  assert.ok(seerah);
  // The stale field name must be gone from the harness entirely.
  assert.doesNotMatch(seerah.source, /\bbaseOverflow\b/);
  assert.match(seerah.source, /baseHorizontalOverflow\s*=\s*baseLayout\.scrollWidth\s*>\s*baseLayout\.clientWidth\s*\+\s*1/);
  assert.match(seerah.source, /if \(baseHorizontalOverflow\)/);
});