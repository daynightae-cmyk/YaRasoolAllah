import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

/**
 * The sitemap must never advertise a URL the app does not serve, and must never
 * advertise a private surface. Both are checked against `App.tsx` itself rather
 * than a hand-maintained list, so a route rename cannot silently rot the file.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

const ORIGIN = "https://www.yarasoolallah.it.com";
const sitemap = read("client/public/sitemap.xml");
const robots = read("client/public/robots.txt");
const app = read("client/src/App.tsx");

const declaredRoutes = new Set(
  [...app.matchAll(/<Route\s+path="([^"]+)"/g)].map((match) => match[1]),
);

const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

test("the sitemap is a well-formed urlset", () => {
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<\/urlset>\s*$/);
  assert.equal(locations.length, [...sitemap.matchAll(/<url>/g)].length);
  assert.ok(locations.length > 0);
});

test("every sitemap URL is absolute, on the production origin, and unique", () => {
  for (const location of locations) {
    assert.ok(location.startsWith(`${ORIGIN}/`), `${location} must be on ${ORIGIN}`);
    assert.equal(new URL(location).search, "", `${location} must not carry a query`);
  }
  assert.equal(new Set(locations).size, locations.length, "no duplicate URLs");
});

test("every sitemap path is a route the app actually serves", () => {
  for (const location of locations) {
    const path = new URL(location).pathname;
    assert.ok(declaredRoutes.has(path), `${path} is not declared in client/src/App.tsx`);
  }
});

test("the sitemap never advertises a private or tool surface", () => {
  for (const path of ["/access", "/login", "/dashboard", "/content-management", "/media-review", "/bab-alsamaa-settings"]) {
    assert.ok(!locations.includes(`${ORIGIN}${path}`), `${path} must stay out of the sitemap`);
  }
});

test("robots.txt points crawlers at the sitemap", () => {
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, "m"));
});
