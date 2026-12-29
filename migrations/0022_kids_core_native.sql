-- Kids core, platform-native repair (forward-only, 0022).
--
-- 0018 was authored against Supabase Auth (auth.users / auth.uid()): this
-- platform's accounts live in public.users with integer ids, so the 0018
-- tables could never be written by the application. No code path has ever
-- read or written them (no routes, no client calls), so they are replaced
-- here with native equivalents instead of being altered in place:
--   * parent_id integer -> public.users(id) ON DELETE CASCADE
--   * favorites.content_id text (product content ids are slugs, not uuids)
--   * progress_events gains UNIQUE(child_id, world, activity_key, kind) --
--     the client core store's idempotency key -- so appends are retry-safe
--   * points_ledger gains a partial unique index on source_event_id so a
--     retried award can never double-credit
--
-- Access posture follows 0006/0019/0020/0021: RLS enabled, no permissive
-- policies (the app connects as table owner), anon/authenticated receive
-- nothing, and every API query is filtered by the authenticated parent id.
-- Badge DEFINITIONS are product reference data single-sourced in
-- shared/kids-badges.ts; the badges table mirrors that catalog (the Pg
-- store upserts it on first use) and awards are evaluated server-side.

-- gen_random_uuid() is core since PostgreSQL 13 (no extension needed).
DO $$
BEGIN
  EXECUTE 'DROP TABLE IF EXISTS daily_missions CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS recently_played CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS favorites CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS child_badges CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS badges CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS points_ledger CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS progress_events CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS child_profiles CASCADE';
END
$$;

CREATE TABLE IF NOT EXISTS child_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (length(nickname) BETWEEN 2 AND 40),
  age_band text NOT NULL CHECK (age_band IN ('4-6','7-9','10-12')),
  avatar_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS child_profiles_parent_idx
  ON child_profiles (parent_id);

CREATE TABLE IF NOT EXISTS progress_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL CHECK (length(activity_key) BETWEEN 1 AND 128),
  kind text NOT NULL CHECK (kind IN ('completed','reviewed','perfect')),
  score int NOT NULL DEFAULT 0 CHECK (score >= 0),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progress_events_child_activity_uq
    UNIQUE (child_id, world, activity_key, kind)
);
CREATE INDEX IF NOT EXISTS progress_events_child_world_idx
  ON progress_events (child_id, world);
CREATE INDEX IF NOT EXISTS progress_events_activity_idx
  ON progress_events (activity_key);

CREATE TABLE IF NOT EXISTS points_ledger (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  delta int NOT NULL,
  reason text NOT NULL,
  source_event_id bigint REFERENCES progress_events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS points_ledger_source_uq
  ON points_ledger (source_event_id)
  WHERE source_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS points_ledger_child_idx
  ON points_ledger (child_id);

CREATE TABLE IF NOT EXISTS badges (
  key text PRIMARY KEY,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards','any')),
  title_ar text NOT NULL,
  criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
  icon text NOT NULL
);

CREATE TABLE IF NOT EXISTS child_badges (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  badge_key text NOT NULL REFERENCES badges(key) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, badge_key)
);
CREATE INDEX IF NOT EXISTS child_badges_badge_idx
  ON child_badges (badge_key);

CREATE TABLE IF NOT EXISTS favorites (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  content_type text NOT NULL,
  content_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, content_type, content_id)
);

CREATE TABLE IF NOT EXISTS recently_played (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL,
  last_played timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, activity_key)
);
CREATE INDEX IF NOT EXISTS recently_played_child_idx
  ON recently_played (child_id);

CREATE TABLE IF NOT EXISTS daily_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL,
  title_ar text NOT NULL,
  reward_points int NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_played ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.child_profiles,
  public.progress_events,
  public.points_ledger,
  public.badges,
  public.child_badges,
  public.favorites,
  public.recently_played,
  public.daily_missions
FROM anon, authenticated;

COMMENT ON TABLE child_profiles IS 'Child learning profile owned by a parent account (platform-native since 0022).';
COMMENT ON TABLE progress_events IS 'Append-only verified progress events per child/world/activity.';
COMMENT ON TABLE points_ledger IS 'Append-only points ledger; delta added only for verified completions.';
