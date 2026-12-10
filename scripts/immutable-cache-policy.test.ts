/**
 * Immutable asset caching contract.
 *
 * `immutable` belongs only to files whose name carries a real, permanent
 * content hash (Vite's `<name>-<8 chars>.<ext>` output). Unhashed files under
 * /assets/ (GLB models, knowledge markdown), HTML entry points, service
 * worker, manifests and sitemaps must never receive a long immutable cache.
 *
 * Two delivery surfaces are covered:
 *  - vercel.json CDN header rules (production edge),
 *  - server/vite.ts assetCachePolicy (self-hosted express.static).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const vercelConfig = JSON.parse(readFileSync(join(repoRoot, "vercel.json"), "utf8")) as {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

const { assetCachePolicy } = await import("../server/vite");

const HASHED_ASSET_SOURCE = vercelConfig.headers.find(
  (rule) => rule.source.startsWith("/assets/:file("),
);
const GLB_ASSET_RULE = vercelConfig.headers.find((rule) => rule.source === "/assets/3d/(.*)");

function hashedSegmentMatcher(): RegExp {
  // Extract the path-to-regexp custom segment for :file(...) verbatim.
  const inner = HASHED_ASSET_SOURCE!.source.match(/\/assets\/:file\((.*)\)$/)?.[1];
  assert.ok(inner, "hashed rule must define a :file(...) regex segment");
  return new RegExp(`^${inner}$`);
}

describe("vercel.json cache policy", () => {
  it("grants immutable only to content-hashed filenames under /assets/", () => {
    assert.ok(HASHED_ASSET_SOURCE, "a hashed-filename rule must exist");
    const value = HASHED_ASSET_SOURCE!.headers.find((h) => h.key === "Cache-Control")?.value ?? "";
    assert.match(value, /immutable/);
    assert.match(value, /max-age=31536000/);

    const matcher = hashedSegmentMatcher();

    for (const hashed of [
      "index-D2IDYLly.js",
      "KidsTVRoom-BKwr3lCl.js",
      "quranCorpus-7utK-eAh.css",
      "main-Ab12Cd34.woff2",
      "logo-Xy9876Z_.svg",
    ]) {
      assert.match(hashed, matcher, `hashed asset should match: ${hashed}`);
    }
    for (const unhashed of [
      "atlas-table.glb",
      "oasis-palace.glb",
      "islamic_knowledge.md",
      "index.js",
      "no-hash.js",
      "sw.js",
      "catalog.json",
      "snapshot.json",
    ]) {
      assert.doesNotMatch(unhashed, matcher, `unhashed asset must not match: ${unhashed}`);
    }
  });

  it("keeps unhashed GLB models on a short revalidating cache, never immutable", () => {
    assert.ok(GLB_ASSET_RULE, "the /assets/3d/ rule must exist");
    const value = GLB_ASSET_RULE!.headers.find((h) => h.key === "Cache-Control")?.value ?? "";
    assert.doesNotMatch(value, /immutable/);
    assert.match(value, /must-revalidate/);
    assert.match(value, /max-age=3600/);
  });

  it("orders the unhashed /assets/3d/ rule before the hashed rule", () => {
    const sources = vercelConfig.headers.map((rule) => rule.source);
    assert.ok(sources.indexOf("/assets/3d/(.*)") < sources.indexOf(HASHED_ASSET_SOURCE!.source));
  });

  it("leaves /data/ on its existing revalidating policy", () => {
    const rule = vercelConfig.headers.find((r) => r.source === "/data/(.*)");
    assert.ok(rule, "/data rule preserved");
    assert.match(rule!.headers.find((h) => h.key === "Cache-Control")?.value ?? "", /max-age=3600/);
  });

  it("never marks the SPA fallback route mutable-cache-heavy", () => {
    // The SPA rewrite must keep rendering /index.html fresh; only /assets/
    // carry long-lived caching.
    const sources = vercelConfig.headers.map((rule) => rule.source);
    assert.ok(sources.every((source) => source.startsWith("/assets") || source.startsWith("/data")));
  });
});

describe("server/vite.ts assetCachePolicy (self-hosted)", () => {
  it("uses immutable for hashed Vite output", () => {
    assert.match(assetCachePolicy("public/assets/index-D2IDYLly.js")!, /immutable/);
    assert.match(assetCachePolicy("public\\assets\\KidsTVRoom-BKwr3lCl.js")!, /immutable/);
    assert.match(assetCachePolicy("public/assets/main-Ab12Cd34.woff2")!, /immutable/);
  });

  it("keeps unhashed GLB and knowledge files on a short revalidating cache", () => {
    const glb = assetCachePolicy("public/assets/3d/seerah/atlas-table.glb")!;
    assert.doesNotMatch(glb, /immutable/);
    assert.match(glb, /max-age=3600/);
    assert.match(assetCachePolicy("public/assets/knowledge/islamic_knowledge.md")!, /max-age=3600/);
  });

  it("serves HTML entry, service worker and manifests with no-cache", () => {
    assert.equal(assetCachePolicy("public/index.html"), "no-cache");
    assert.equal(assetCachePolicy("public/sw.js"), "no-cache");
    assert.equal(assetCachePolicy("public/manifest.webmanifest"), "no-cache");
    assert.equal(assetCachePolicy("public/manus-routes.json"), "no-cache");
  });

  it("does not mark sitemap or robots with a long cache", () => {
    const sitemap = assetCachePolicy("public/sitemap.xml")!;
    assert.doesNotMatch(sitemap, /immutable/);
    const robots = assetCachePolicy("public/robots.txt")!;
    assert.doesNotMatch(robots, /immutable/);
  });
});
