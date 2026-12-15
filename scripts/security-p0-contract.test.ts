/**
 * Security P0 contract (G-08).
 *
 * Static guard that the four audited P0 controls are present in the tree. It is
 * intentionally source-based (no database, no network) so it runs in CI on every
 * pull request. Runtime behaviour is covered by server/auth.test.ts and
 * server/security-http.test.ts; this file fails if any control is deleted or
 * unwired during a refactor.
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(repoRoot, p), "utf8");

test("the assistant endpoint is rate limited", () => {
  const assistant = read("server/assistant.ts");
  assert.match(assistant, /rateLimit\(/, "assistant must use rateLimit");
  assert.match(assistant, /60_000/, "assistant limiter window must be 60s");
  assert.match(assistant, /max:\s*20/, "assistant limiter max must be 20");
  assert.match(assistant, /"\/api\/content\/assistant"\s*,\s*assistantWindow/, "limiter must be mounted on the route");
});

test("access tokens carry a jti and can be revoked", () => {
  const auth = read("server/auth.ts");
  assert.match(auth, /jti/, "access token must include a jti claim");
  assert.match(auth, /isTokenRevoked\(/, "verifyAccessToken must check the revocation set");
  assert.match(auth, /export function revokeToken\b/, "auth must export revokeToken");
  assert.ok(existsSync(join(repoRoot, "server/token-blacklist.ts")), "token-blacklist module must exist");

  const routes = read("server/auth-routes.ts");
  assert.match(routes, /revokeToken\(/, "logout/refresh must revoke the presented token");
  assert.match(routes, /\/api\/auth\/refresh/, "a refresh route must exist");
});

test("the token_blacklist migration exists with RLS and an index on jti", () => {
  const migrationPath = "migrations/0017_token_blacklist.sql";
  assert.ok(existsSync(join(repoRoot, migrationPath)), `${migrationPath} must exist`);
  const sql = read(migrationPath);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS token_blacklist/i);
  assert.match(sql, /jti\s+text\s+PRIMARY KEY/i, "jti must be the primary key (indexed)");
  assert.match(sql, /ALTER TABLE public\.token_blacklist ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE public\.token_blacklist FROM anon, authenticated/i);
});

test("ingestion source URLs pass through the SSRF guard", () => {
  assert.ok(existsSync(join(repoRoot, "shared/ssrf-guard.ts")), "ssrf-guard must exist");
  const guard = read("shared/ssrf-guard.ts");
  for (const range of ["10.0.0.0", "172.16.0.0", "192.168.0.0", "169.254.0.0", "127.0.0.0"]) {
    assert.match(guard, new RegExp(range.replaceAll(".", "\\.")), `guard must block ${range}`);
  }
  const jina = read("server/ingestion/jina-client.ts");
  assert.match(jina, /assertSafeSourceUrl/, "jina reader must validate its target URL");
});

test("the RLS lockdown migration still covers the core tables", () => {
  const sql = read("migrations/0006_rls_lockdown.sql");
  for (const table of ["users", "progress", "bookmarks", "prayer_times", "schema_migrations"]) {
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`), `RLS missing for ${table}`);
  }
});