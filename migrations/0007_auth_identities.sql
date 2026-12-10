-- Permanent identity persistence (P0-03).
--
-- Replaces the JSON-file store (`data/auth-identities.json`) as the source of
-- truth in PostgreSQL-backed deployments. One row per external identity link:
-- Google `sub`, E.164 phone, or WebAuthn credential id. Passkey credential
-- material (COSE public key, signature counter) lives in the `credential`
-- jsonb column; everything else matches the `AuthIdentity` contract in
-- `server/auth-identities.ts`.
--
-- Access posture follows migration 0006: RLS enabled with no policies — the
-- application connects as the table owner and bypasses RLS; anon/authenticated
-- get nothing.

CREATE TABLE IF NOT EXISTS auth_identities (
  id serial PRIMARY KEY,
  provider text NOT NULL,
  provider_account_id text NOT NULL,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email text,
  phone text,
  display_name text,
  credential jsonb,
  created_at timestamp NOT NULL DEFAULT now()
);

-- One identity per external account: concurrent logins race safely and the
-- store can never silently duplicate a link.
CREATE UNIQUE INDEX IF NOT EXISTS auth_identities_provider_account_idx
  ON auth_identities (provider, provider_account_id);

-- Hot lookup paths used by the auth routes.
CREATE INDEX IF NOT EXISTS auth_identities_user_idx
  ON auth_identities (user_id);
CREATE INDEX IF NOT EXISTS auth_identities_email_idx
  ON auth_identities (lower(email));
CREATE INDEX IF NOT EXISTS auth_identities_phone_idx
  ON auth_identities (phone);

ALTER TABLE public.auth_identities ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.auth_identities FROM anon, authenticated;
