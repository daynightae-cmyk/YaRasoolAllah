/**
 * Kids Worlds safety contract (R3, R4, R8).
 *
 * Scans every shipped source file under client/src/visual-golden/kids-worlds:
 *  - no external http(s) links (local preview origins are allowed);
 *  - no tracking / advertising SDKs;
 *  - every stylesheet that declares @keyframes also guards reduced motion
 *    (tokens.css owns the global override);
 *  - no hard-coded suspected counters rendered in aria-labels next to the
 *    date-seed / star glyphs.
 *
 * Files are discovered from disk, so each world added later is covered
 * automatically without editing this test.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(repoRoot, "client/src/visual-golden/kids-worlds");

function* walk(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const files = [...walk(ROOT)];
const rel = (file: string) => relative(repoRoot, file).replace(/\\/g, "/");
const isSource = (file: string) => /\.(tsx?|css)$/.test(file);

describe("kids worlds safety", () => {
  it("has real sources under the kids-worlds root", () => {
    assert.ok(files.some((file) => rel(file).endsWith("core/worlds.config.ts")));
    assert.ok(files.some((file) => rel(file).endsWith("core/tokens.css")));
  });

  it("contains no external http(s) links in shipped sources", () => {
    const offenders: string[] = [];
    for (const file of files) {
      if (!isSource(file)) continue;
      const text = readFileSync(file, "utf8").replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "");
      if (/https?:\/\/(?!127\.0\.0\.1|localhost)/.test(text)) offenders.push(rel(file));
    }
    assert.deepEqual(offenders, [], `external link found in: ${offenders.join(", ")}`);
  });

  it("uses no tracking or advertising tools", () => {
    for (const file of files) {
      if (!/\.tsx?$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      assert.ok(
        !/(gtag|analytics|adsbygoogle|fbq|mixpanel|segment)/i.test(text),
        `tracking keyword found in ${rel(file)}`,
      );
    }
  });

  it("plays no external media, opens no iframe and never calls fetch", () => {
    for (const file of files) {
      if (!/\.tsx?$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      assert.ok(!/<iframe\b/i.test(text), `iframe is not allowed in ${rel(file)}`);
      assert.ok(!/\bfetch\s*\(/.test(text), `network fetch is not allowed in ${rel(file)}`);
      assert.ok(!/navigator\.sendBeacon|WebSocket|EventSource/.test(text), `network channel in ${rel(file)}`);
    }
  });

  it("guards every animated stylesheet with prefers-reduced-motion", () => {
    for (const file of files) {
      if (!file.endsWith(".css")) continue;
      if (file.endsWith(join("core", "tokens.css")) || file.endsWith(join("core", "core.module.css"))) continue;
      const text = readFileSync(file, "utf8");
      if (/@keyframes/.test(text)) {
        assert.ok(
          /prefers-reduced-motion/.test(text),
          `stylesheet with @keyframes needs a reduced-motion guard: ${rel(file)}`,
        );
      }
    }
  });

  it("never renders a hard-coded counter next to the date-seed or star glyphs", () => {
    for (const file of files) {
      if (!/\.tsx$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      assert.ok(
        !/aria-label=\{?[`"'][^`"']*\b\d{2,}\b[^`"']*[`"']\}?[^>]*>\s*(🌴|⭐)/.test(text),
        `suspicious hard-coded count in ${rel(file)}`,
      );
    }
  });
});
