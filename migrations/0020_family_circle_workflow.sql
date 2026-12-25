-- B08 «حلقة العائلة والمعلّم» — family circle workflow (forward-only, 0020).
--
-- Extends the 0019 mihrab core rather than creating parallel tables:
--   * mh_family_circles gains the invite code, focus list, family note and
--     pause flag used by the circle API;
--   * mh_circle_members holds the child / teacher link with its consent state
--     (pending until the parent approves);
--   * mh_circle_submissions holds the recitation submissions and the
--     teacher's review note.
--
-- Access posture follows 0006/0019: RLS enabled with no permissive policies
-- (the app connects as table owner) and anon/authenticated receive nothing.
-- The API also filters every query by the authenticated user id.

ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS invite_code text;
ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS focus text[] NOT NULL DEFAULT '{}';
ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS family_note text NOT NULL DEFAULT '';
ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS mh_family_circles_invite_uq
  ON mh_family_circles (invite_code)
  WHERE invite_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS mh_circle_members (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('child', 'teacher')),
  display_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  UNIQUE (circle_id, role)
);

CREATE INDEX IF NOT EXISTS mh_circle_members_user_idx
  ON mh_circle_members (user_id, status);

CREATE TABLE IF NOT EXISTS mh_circle_submissions (
  id text PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  child_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah_from integer NOT NULL CHECK (ayah_from > 0),
  ayah_to integer NOT NULL CHECK (ayah_to >= ayah_from),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewed')),
  teacher_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE INDEX IF NOT EXISTS mh_circle_submissions_circle_idx
  ON mh_circle_submissions (circle_id, created_at DESC);

ALTER TABLE public.mh_circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_circle_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.mh_circle_members, public.mh_circle_submissions FROM anon, authenticated;
