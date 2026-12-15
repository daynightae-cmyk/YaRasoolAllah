import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isSeerahUniverseShellEnabled,
  SEERAH_UNIVERSE_SHELL_ROUTE,
  SEERAH_UNIVERSE_LEGACY_ROUTE,
} from "../client/src/visual-golden/services/seerah-universe-shell";
import { isCanonicalVisualPath } from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

test("P01 flag defaults off and preserves the legacy world by default", () => {
  assert.equal(isSeerahUniverseShellEnabled("", undefined), false);
  assert.equal(isSeerahUniverseShellEnabled("scene=badr-valley", "0"), false);
  assert.equal(SEERAH_UNIVERSE_LEGACY_ROUTE, "/seerah/world");
});

test("P01 query opt-in works and explicit opt-out wins over build-time enablement", () => {
  assert.equal(isSeerahUniverseShellEnabled("scene=badr-valley&universe=1", undefined), true);
  assert.equal(isSeerahUniverseShellEnabled("universe=true", false), true);
  assert.equal(isSeerahUniverseShellEnabled("universe=0", "1"), false);
  assert.equal(isSeerahUniverseShellEnabled("universe=off", true), false);
  assert.equal(isSeerahUniverseShellEnabled("", "1"), true);
});

test("P01 route is canonical and registered separately from the legacy route", () => {
  assert.equal(SEERAH_UNIVERSE_SHELL_ROUTE, "/seerah/universe");
  assert.equal(isCanonicalVisualPath(SEERAH_UNIVERSE_SHELL_ROUTE), true);
  const app = read("client/src/App.tsx");
  assert.ok(app.indexOf('path="/seerah/universe"') < app.indexOf('path="/seerah/world"'));
  assert.match(app, /VisualSeerahUniversePage/);
});

test("P01 shell reuses the working world and keeps Scene/Map/Record links", () => {
  const page = read("client/src/visual-golden/pages/SeerahWorldPage.tsx");
  assert.match(page, /basePath = "\/seerah\/world"/);
  assert.match(page, /travel\.replace\("\/seerah\/world", basePath\)|rewriteWorldNavigation/);
  assert.match(page, /data-visual="universe-mode-scene"/);
  assert.match(page, /data-visual="universe-mode-map"/);
  assert.match(page, /data-visual="universe-mode-record"/);
  const gate = read("client/src/visual-golden/pages/SeerahUniversePage.tsx");
  assert.match(gate, /<SeerahWorldPage basePath="\/seerah\/universe" universeShell/);
  assert.match(gate, /params\.delete\("universe"\)/);
});
