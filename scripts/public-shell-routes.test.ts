import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_VISUAL_PATHS,
  INTENTIONAL_APP_LAYOUT_PATHS,
  isCanonicalPublicPath,
  isCanonicalVisualPath,
  isIntentionalAppLayoutPath,
} from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

test("public knowledge routes belong to the canonical visual shell", () => {
  const publicRoutes = [
    "/",
    "/library",
    "/quran",
    "/seerah",
    "/relationships",
    "/atlas",
    "/hadith",
    "/kids",
    "/daily",
    "/audio",
    "/noor",
    "/basirah",
    "/sources",
    "/who-is-muhammad",
    "/prophetic-day",
    "/24-hours",
    "/daily-verse",
    "/prayer-guide",
    "/islamic-knowledge",
    "/five-pillars",
    "/women-in-islam",
    "/calendar",
    "/digital-tasbih",
    "/qibla-compass",
  ];

  for (const path of publicRoutes) {
    assert.equal(isCanonicalVisualPath(path), true, `${path} must use VisualInstitutionShell`);
    assert.equal(isIntentionalAppLayoutPath(path), false, `${path} is not an admin exception`);
  }
});

test("work and chapter deep links inherit the canonical visual shell", () => {
  assert.equal(isCanonicalVisualPath("/library/work/work-ibn-hisham-sira"), true);
  assert.equal(isCanonicalVisualPath("/who-is-muhammad/family-and-personal-character"), true);
});

test("dashboard remains an intentional AppLayout exception; bab-alsamaa-settings moved to the shell", () => {
  for (const path of INTENTIONAL_APP_LAYOUT_PATHS) {
    assert.equal(isIntentionalAppLayoutPath(path), true);
    assert.equal(isCanonicalVisualPath(path), false, `${path} must not be double-shelled`);
  }
  assert.equal(isIntentionalAppLayoutPath("/bab-alsamaa-settings"), false, "moved to VisualRoute");
  assert.equal(isCanonicalVisualPath("/bab-alsamaa-settings"), true, "bab-alsamaa-settings uses the visual shell");
  const app = read("client/src/App.tsx");
  const at = app.indexOf('path="/bab-alsamaa-settings"');
  const route = app.slice(at, at + 260);
  assert.match(route, /<VisualRoute>/, "the route renders inside VisualRoute");
  assert.equal(route.includes("<AppLayout>"), false, "the legacy AppLayout wrapper is gone");
});

test("canonical visual paths and AppLayout exceptions do not overlap", () => {
  const overlap = CANONICAL_VISUAL_PATHS.filter((path) => isIntentionalAppLayoutPath(path));
  assert.deepEqual(overlap, []);
});

test("the access portal is a canonical public destination that stays outside the shell", () => {
  // The portal owns the whole viewport, so it must never be double-shelled.
  assert.equal(isCanonicalVisualPath("/access"), false);
  assert.equal(isCanonicalPublicPath("/access"), true);
  // The shell header points at it from every surface, so the route has to be
  // registered for real.
  const app = read("client/src/App.tsx");
  assert.match(app, /<Route path="\/access">/);
  const header = read("client/src/visual-golden/components/shell/InstitutionHeader.tsx");
  assert.match(header, /href="\/access"/);
});

test("public asset folders never shadow a live SPA route with a trailing-slash redirect", () => {
  // /kids and /hadith are real routes AND names of public asset folders. The
  // production static handler must not answer the bare route with a 301 to
  // "/kids/": that changes location.pathname and strands deep links.
  for (const assetDir of ["kids", "hadith"]) {
    assert.equal(
      existsSync(join(repoRoot, "client", "public", assetDir)),
      true,
      `${assetDir} asset folder is expected to exist; this test guards the collision`,
    );
  }
  const vite = read("server/vite.ts");
  assert.match(
    vite,
    /express\.static\(distPath, \{\s*redirect: false,/,
    "express.static must not redirect route paths that collide with asset folders",
  );
});
