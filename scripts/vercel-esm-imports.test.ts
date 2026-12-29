/**
 * Vercel production runtime guard.
 *
 * The deployed content function ran as plain ESM and failed with
 * `Cannot find module '/var/task/shared/quranChapters'` while the local
 * bundle never noticed: extensionless relative imports are resolved by the
 * bundler locally but not by Node's ESM loader on Vercel. Every relative
 * import in the server-deployed graph (shared, server, api) must therefore
 * carry an explicit extension. This test locks that contract down so the
 * Production Content Probe stops tripping on the same class of bug.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const DIRECTORIES = ["shared", "server", "api"] as const;
const IMPORT_RE = /\b(?:from|import\()\s*["'](\.[^"']*)["']/g;
const OK_EXT = /\.(?:js|ts|mjs|cjs|json|css|txt)$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(?:ts|mts|js|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

test("server-deployed modules use explicit import extensions (Vercel ESM)", () => {
  const offenders: string[] = [];
  for (const dir of DIRECTORIES) {
    const abs = join(repoRoot, dir);
    for (const file of walk(abs)) {
      const source = readFileSync(file, "utf8");
      let match: RegExpExecArray | null;
      IMPORT_RE.lastIndex = 0;
      while ((match = IMPORT_RE.exec(source)) !== null) {
        const spec = match[1];
        if (!OK_EXT.test(spec)) {
          offenders.push(`${file.slice(repoRoot.length + 1)}: ${spec}`);
        }
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `extensionless relative imports break the Vercel ESM runtime:\n  ${offenders.join("\n  ")}`,
  );
});
