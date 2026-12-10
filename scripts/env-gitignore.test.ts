import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * A bare `.env` holding SUPABASE_DATABASE_URL/JWT_SECRET must never be committable.
 * `git check-ignore` reports the real rule git would apply (it does not need the
 * file to exist), so this proves the boundary rather than just the text.
 */
test("a bare .env is git-ignored, so a human cannot commit secrets by accident", () => {
  const version = spawnSync("git", ["--version"], { encoding: "utf8" });
  if (version.status !== 0) return; // No git here; the file-level check below still holds.

  const ignored = spawnSync("git", ["check-ignore", "-v", ".env"], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(
    ignored.status,
    0,
    `bare .env must be git-ignored.\n${ignored.stdout ?? ""}${ignored.stderr ?? ""}`,
  );

  // The committed template must stay tracked.
  const example = spawnSync("git", ["check-ignore", "-v", ".env.example"], { cwd: repoRoot, encoding: "utf8" });
  assert.notEqual(example.status, 0, ".env.example must NOT be git-ignored");
});

test("the gitignore rules are exactly as intended", () => {
  const lines = readFileSync(join(repoRoot, ".gitignore"), "utf8").split(/\r?\n/).map((line) => line.trim());
  assert.ok(lines.includes(".env"), ".gitignore must list a bare .env");
  assert.ok(lines.includes(".env.*"), ".gitignore must keep .env.* ignored");
  assert.ok(lines.includes("!.env.example"), ".gitignore must keep !.env.example");
  assert.equal(lines.includes("!.env"), false, "a bare .env must never be re-included");
});