import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

/**
 * The SPA fallback rewrite excludes any path containing a dot, because dots
 * mark static assets. Catalog deep links carry OpenITI URIs, which always
 * contain dots (e.g. /library/work/openiti_work_0310Tabari.Tarikh), so without
 * explicit prefix rewrites those URLs 404 on Vercel instead of loading the
 * app. These tests pin the rewrite table so deep links can never regress.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as {
  rewrites: Array<{ source: string; destination: string }>;
};
const rewrites = vercel.rewrites;

function matchesSource(source: string, path: string): boolean {
  if (source.endsWith("/:path*")) {
    return path.startsWith(source.slice(0, -":path*".length));
  }
  if (source.startsWith("/:path(")) {
    // Catch-all of the form "/:path((?!api/|assets/|...|.*\\.).*)": the single
    // named parameter carries a custom regex that decides the whole match.
    const inner = source.slice("/:path(".length, -1);
    return new RegExp(`^/${inner}$`).test(path);
  }
  return source === path;
}

function destinationFor(path: string): string | null {
  for (const rewrite of rewrites) {
    if (matchesSource(rewrite.source, path)) return rewrite.destination;
  }
  return null;
}

test("dotted deep links are rewritten to the SPA shell before the catch-all", () => {
  const deepLinks = [
    "/library/work/openiti_work_0310Tabari.Tarikh",
    "/library/work/openiti_work_0213IbnHisham.SiraNabawiyya",
    "/library/work/work-ibn-hisham-sira",
    "/who-is-muhammad/family-and-personal-character",
  ];
  for (const path of deepLinks) {
    assert.equal(
      destinationFor(path),
      "/index.html",
      `${path} must be served the SPA shell, not 404 as a static file`,
    );
  }
});

test("explicit prefix rewrites are ordered before the dot-excluding catch-all", () => {
  const catchAllIndex = rewrites.findIndex((rewrite) => rewrite.source.startsWith("/:path("));
  assert.ok(catchAllIndex >= 0, "catch-all rewrite must exist");
  const libraryIndex = rewrites.findIndex((rewrite) => rewrite.source === "/library/work/:path*");
  const whoIndex = rewrites.findIndex((rewrite) => rewrite.source === "/who-is-muhammad/:path*");
  assert.ok(libraryIndex >= 0 && libraryIndex < catchAllIndex, "/library/work/:path* must precede the catch-all");
  assert.ok(whoIndex >= 0 && whoIndex < catchAllIndex, "/who-is-muhammad/:path* must precede the catch-all");
});

test("plain app routes still resolve to the SPA shell", () => {
  for (const path of ["/", "/library", "/quran", "/noor", "/seerah", "/hadith", "/kids"]) {
    assert.equal(destinationFor(path), "/index.html", `${path} must load the app`);
  }
});

test("static assets and API paths are not swallowed by the SPA fallback", () => {
  assert.equal(destinationFor("/assets/index-abc123.js"), null);
  assert.equal(destinationFor("/visual-golden/art/logo.webp"), null);
  assert.equal(destinationFor("/manifest.webmanifest"), null);
  assert.ok(
    (destinationFor("/api/content/hadith/status") ?? "").includes("/api/public"),
    "API content paths must reach the API function, not the SPA",
  );
});

/**
 * A plain `api/` directory on Vercel has no Next-style catch-all routing: the
 * bracketed file only answered single-segment paths, so `/api/auth/methods`
 * and `/api/user/profile` returned the platform 404 before any code ran. The
 * rewrite to the fixed `api/gateway` entry is what makes nested main-API
 * routes reachable, so it must stay ordered after the content bridge and
 * before the SPA fallback.
 */
test("every nested main-API path is rewritten to the fixed gateway function", () => {
  for (const path of ["/api/health", "/api/auth/methods", "/api/user/profile", "/api/zzz"]) {
    assert.equal(
      destinationFor(path),
      "/api/gateway?__api_path=:path*",
      `${path} must reach the API function`,
    );
  }
  assert.ok(
    (destinationFor("/api/content/surahs/1/ayahs") ?? "").includes("/api/public"),
    "the content bridge must stay ahead of the gateway rewrite",
  );
});

test("the gateway rewrite sits after the content bridge and before the SPA catch-all", () => {
  const contentIndex = rewrites.findIndex((rewrite) => rewrite.source === "/api/content/:path*");
  const gatewayIndex = rewrites.findIndex((rewrite) => rewrite.source === "/api/:path*");
  const catchAllIndex = rewrites.findIndex((rewrite) => rewrite.source.startsWith("/:path("));
  assert.ok(contentIndex >= 0, "content bridge rewrite must exist");
  assert.ok(gatewayIndex >= 0, "gateway rewrite must exist");
  assert.ok(catchAllIndex >= 0, "SPA catch-all rewrite must exist");
  assert.ok(contentIndex < gatewayIndex, "content bridge must be evaluated first");
  assert.ok(gatewayIndex < catchAllIndex, "gateway rewrite must precede the SPA catch-all");
});

test("the gateway rewrite target is a real deployed function file", () => {
  const gateway = rewrites.find((rewrite) => rewrite.source === "/api/:path*");
  assert.ok(gateway, "gateway rewrite must exist");
  assert.equal(gateway?.destination, "/api/gateway?__api_path=:path*");
  for (const entry of ["api/gateway.ts", "api/[...path].ts", "server/vercel-main-api-entry.ts"]) {
    assert.ok(existsSync(join(root, entry)), `${entry} must exist for the rewrite to resolve`);
  }
});
