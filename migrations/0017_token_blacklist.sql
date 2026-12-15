-- Durable JWT revocation backing store.
--
-- Access tokens are stateless HS256 JWTs; the runtime keeps a process-local
-- revocation set (see server/token-blacklist.ts) so a logged-out or stolen
-- token stops working immediately. This table is the cross-instance backing
-- store: each revoked token id (`jti`) is written with the token's own expiry
-- so a sweep can delete rows whose tokens can no longer be presented.
--
-- The application connects as the table owner and therefore keeps full access;
-- PostgREST's anon/authenticated roles must not read or write revocation state,
-- matching the deny-all posture of 0006_rls_lockdown.sql.

CREATE TABLE IF NOT EXISTS token_blacklist (
  jti         text PRIMARY KEY,
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS token_blacklist_expires_at_idx
  ON token_blacklist (expires_at);

ALTER TABLE public.token_blacklist ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.token_blacklist FROM anon, authenticated;