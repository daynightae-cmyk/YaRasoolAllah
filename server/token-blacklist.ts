/**
 * Process-local JWT revocation list, keyed by the token's `jti` claim.
 *
 * Access tokens are stateless HS256 JWTs, so a stolen or logged-out token
 * stays valid until it expires unless the server keeps a revocation set. This
 * module holds that set for the running instance and prunes entries once their
 * own expiry passes, so a short-lived token costs at most its TTL of memory.
 *
 * Deployment note: a warm serverless instance is the unit of truth here. The
 * durable table that backs cross-instance revocation is declared in
 * `migrations/0017_token_blacklist.sql`; wiring the store to it is a follow-up
 * that needs the (currently gated) database cutover. Until then revocation is
 * bounded by the reduced access-token TTL.
 */

const revoked = new Map<string, number>(); // jti -> epoch millis when it expires

function pruneExpired(now = Date.now()): void {
  for (const [jti, expiresAt] of revoked) {
    if (expiresAt <= now) {
      revoked.delete(jti);
    }
  }
}

/** Invalidate a token id until its own expiry (epoch seconds). */
export function revokeTokenId(jti: string, expiresAtSeconds: number): void {
  if (!jti) {
    return;
  }
  const expiresAtMs = Number.isFinite(expiresAtSeconds) ? expiresAtSeconds * 1000 : Date.now();
  revoked.set(jti, expiresAtMs);
  pruneExpired();
}

/** True when the given token id has been revoked and has not yet expired. */
export function isTokenRevoked(jti: string | undefined): boolean {
  if (!jti) {
    return false;
  }
  const expiresAt = revoked.get(jti);
  if (expiresAt === undefined) {
    return false;
  }
  if (expiresAt <= Date.now()) {
    revoked.delete(jti);
    return false;
  }
  return true;
}

/** Current size of the live revocation set (post-prune); used by tests. */
export function revokedCount(): number {
  pruneExpired();
  return revoked.size;
}

/** Clear the revocation set. Test-only. */
export function resetRevocationList(): void {
  revoked.clear();
}
