/**
 * T-005 regression gate — /mihrab hall links are all real pages (SHL-03).
 *
 * The hall used to list 17 doors that resolved to the NotFound page with
 * HTTP 200 (soft 404). This test pins:
 *  - every href declared in MihrabHubPage's WINGS exists in App.tsx routes;
 *  - no dead branch (hifz/castles, fortress/shield, service/*) is re-introduced;
 *  - the production static handler answers unknown paths with HTTP 404 while
 *    known app routes and asset-like misses are handled honestly;
 *  - the shared route surface agrees with App.tsx.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APP_ROUTE_PAGES,
  APP_ROUTE_PREFIXES,
  APP_ROUTE_REDIRECTS,
  isKnownAppRoute,
  looksLikeAssetPath,
} from "../shared/app-routes";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");
const app = read("client/src/App.tsx");
const hub = read("client/src/visual-golden/pages/MihrabHubPage.tsx");
const vite = read("server/vite.ts");

const appRoutes = new Set([...app.matchAll(/<Route\s+path="([^"]+)"/g)].map((match) => match[1]));

describe("T-005 /mihrab hall doors", () => {
  it("declares only hrefs that App.tsx actually routes", () => {
    const wingsStart = hub.indexOf("const WINGS");
    const wingsEnd = hub.indexOf("as const;", wingsStart);
    assert.ok(wingsStart > 0 && wingsEnd > wingsStart, "WINGS table must exist");
    const wings = hub.slice(wingsStart, wingsEnd);
    const hrefs = [...wings.matchAll(/href:\s*"([^"]+)"/g)].map((match) => match[1]);
    assert.ok(hrefs.length >= 5, "the hall must still expose real doors");
    for (const href of hrefs) {
      const path = href.split("?")[0];
      assert.ok(appRoutes.has(path), `${href} is listed in the hall but App.tsx declares no such route`);
    }
  });

  it("removes the 15 soft-404 door paths that still have no page", () => {
    // hifz/atlas and fortress/shield were soft 404s until B04/B09 shipped real
    // pages; they moved to the reachable-wing list below.
    for (const dead of [
      "/mihrab/hifz/castles",
      "/mihrab/hifz/tajweed",
      "/mihrab/hifz/meaning",
      "/mihrab/hifz/khatma",
      "/mihrab/hifz/circle",
      "/mihrab/fortress/ruqyah",
      "/mihrab/fortress/night",
      "/mihrab/service/times",
      "/mihrab/service/prayer",
      "/mihrab/service/calendar",
      "/mihrab/service/zakat",
      "/mihrab/service/library",
      "/mihrab/service/accessibility",
      "/mihrab/service/begin",
      "/mihrab/service/cards",
    ]) {
      assert.ok(!hub.includes(`href: "${dead}"`), `dead door ${dead} must never return to the hall`);
      assert.equal(isKnownAppRoute(dead), false, `dead door ${dead} must not be routed`);
    }
  });

  it("keeps the real wings reachable from the hall", () => {
    for (const real of [
      "/mihrab/hifz",
      "/mihrab/hifz/river",
      "/mihrab/hifz/atlas",
      "/mihrab/fortress",
      "/mihrab/fortress/shield",
      "/mihrab/audio",
    ]) {
      assert.ok(hub.includes(`href: "${real}"`), `real wing ${real} must be reachable from the hall`);
      assert.equal(isKnownAppRoute(real), true, `real wing ${real} must be routed`);
    }
  });
});

describe("T-005 real 404 contract", () => {
  it("the shared route surface agrees with App.tsx", () => {
    const appWithRoute = new Set(appRoutes);
    for (const page of APP_ROUTE_PAGES) {
      assert.ok(appWithRoute.has(page), `${page} is in shared/app-routes but not routed in App.tsx`);
    }
    for (const redirect of APP_ROUTE_REDIRECTS) {
      assert.ok(appWithRoute.has(redirect), `${redirect} is in shared/app-routes but not routed in App.tsx`);
    }
    for (const prefix of APP_ROUTE_PREFIXES) {
      assert.ok(appWithRoute.has(`${prefix}:${prefix === "/library/work/" ? "workId" : "chapter"}`), `${prefix} prefix is not routed in App.tsx`);
    }
    // Every canonical visual path is a known app route.
    for (const path of CANONICAL_VISUAL_PATHS) {
      assert.equal(isKnownAppRoute(path), true, `${path} must be known`);
    }
  });

  it("unknown paths are rejected while dynamic prefixes and trailing slashes pass", () => {
    for (const unknown of ["/mihrab/service/zakat", "/does-not-exist", "/mihrab/hifz/castles", "/api", "/library/work"]) {
      assert.equal(isKnownAppRoute(unknown), false, `${unknown} must be unknown`);
    }
    for (const known of ["/", "/quran", "/library/work/work-1", "/who-is-muhammad/character", "/quran/", "/access", "/login"]) {
      assert.equal(isKnownAppRoute(known), true, `${known} must be known`);
    }
    assert.equal(looksLikeAssetPath("/assets/missing-12345678.js"), true);
    assert.equal(looksLikeAssetPath("/mihrab/service/zakat"), false);
  });

  it("the production handler answers unknown paths with HTTP 404 and never swallows assets", () => {
    assert.match(vite, /import \{ isKnownAppRoute, looksLikeAssetPath \} from "\.\.\/shared\/app-routes\.js";/);
    assert.match(vite, /const known = isKnownAppRoute\(pathname\);/);
    assert.match(vite, /const status = known \? 200 : 404;/);
    assert.match(vite, /if \(assetLike && !known\) \{\s*res\.status\(404\)\.type\("text\/plain"\)\.send\("Not Found"\);/);
    assert.match(vite, /res\.status\(status\)\.sendFile\(path\.resolve\(distPath, "index\.html"\)\);/);
  });
});
