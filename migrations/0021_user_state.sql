-- Account-backed personal state (forward-only, 0021).
--
-- Mirrors the client's institution store so a signed-in visitor recovers the
-- same personal state (theme, language, favorites, notes, journey, reading
-- progress, tasbih, prayer location/settings) on any device.
--
-- One jsonb document per user: the sync is a single read-modify-write and the
-- server never has to reconstruct the client's state from separate columns.
-- The blob is opaque to the server (the client's sanitizers own its shape), so
-- the table stores it verbatim and only enforces the ownership key.
--
-- Access posture follows 0006/0019/0020: RLS enabled with no permissive
-- policies (the app connects as table owner) and anon/authenticated receive
-- nothing. The API also filters every query by the authenticated user id.

CREATE TABLE IF NOT EXISTS user_state (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_state_updated_at_idx ON user_state (updated_at DESC);

ALTER TABLE public.user_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.user_state FROM anon, authenticated;
