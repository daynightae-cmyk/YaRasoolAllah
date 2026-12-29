import assert from "node:assert/strict";
import { test } from "node:test";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";

const { hashPassword, signAccessToken, verifyAccessToken, verifyPassword, verifyPasswordAgainstUser } =
  await import("./auth.js");
const { getJwtSecret } = await import("./env.js");

test("passwords are hashed with scrypt and never compared as plaintext", async () => {
  const password = "correct-horse-battery";
  const hashed = await hashPassword(password);
  assert.match(hashed, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.notEqual(hashed, password);
  assert.equal(await verifyPassword(password, hashed), true);
  assert.equal(await verifyPassword("wrong-password", hashed), false);
});

test("missing users still run a password check without succeeding", async () => {
  assert.equal(await verifyPasswordAgainstUser("anything-long", undefined), false);
});

test("access tokens are signed, expire, and never accept demo-token", () => {
  const token = signAccessToken({ userId: 7, username: "reader" });
  assert.notEqual(token, "demo-token");
  const user = verifyAccessToken(token);
  assert.deepEqual(user, { userId: 7, username: "reader" });
  assert.throws(() => verifyAccessToken("demo-token"), /invalid_token/);
  assert.throws(() => verifyAccessToken("not-a-jwt"), /invalid_token/);
});

test("historical fallback JWT secret is forbidden", () => {
  const previousSecret = process.env.JWT_SECRET;
  const previousEnv = process.env.NODE_ENV;
  process.env.JWT_SECRET = "ya-rasool-allah-secret-key";
  process.env.NODE_ENV = "production";
  assert.throws(() => getJwtSecret(), /forbidden/);
  process.env.JWT_SECRET = previousSecret;
  process.env.NODE_ENV = previousEnv;
  assert.equal(getJwtSecret().length >= 32, true);
});

test("tokens carry a jti and a revoked token is rejected before it expires", async () => {
  const { revokeToken, tokenClaims } = await import("./auth.js");
  const { resetRevocationList } = await import("./token-blacklist.js");
  resetRevocationList();

  const token = signAccessToken({ userId: 9, username: "revoke-me" });
  assert.deepEqual(verifyAccessToken(token), { userId: 9, username: "revoke-me" });

  const claims = tokenClaims(token);
  assert.ok(claims);
  assert.match(claims.jti, /^[0-9a-f]{32}$/);
  assert.equal(claims.exp > Math.floor(Date.now() / 1000), true);

  assert.equal(revokeToken(token), true);
  assert.throws(() => verifyAccessToken(token), /revoked_token/);

  // An unrelated token is untouched by the revocation.
  const other = signAccessToken({ userId: 10, username: "still-valid" });
  assert.deepEqual(verifyAccessToken(other), { userId: 10, username: "still-valid" });
  assert.equal(tokenClaims("not-a-jwt"), null);
});
