-- «محراب النور» core schema (B01–B19), forward-only.
--
-- Architecture note: this path adds no new identity system. There is no
-- Supabase Auth, no auth.uid() and no UUID parent. Identity remains the
-- existing passport `users.id` (integer, JWT only), and family-owned rows are
-- isolated in two layers:
--   1. every read/write in server/mihrab-*.ts is filtered by the
--      authenticated user id (owner_user_id / parent_user_id / approved
--      teacher link), and
--   2. the same deny-all RLS + REVOKE posture as 0006_rls_lockdown.sql.
--
-- Every name here is prefixed `mh_` so it can never collide with the existing
-- `content_reviews`, `quran_surahs`, `quran_ayahs` or the 0018 kids tables.
-- All statements are idempotent so server/schema-bootstrap.ts can replay them.

/* ---- content status vocabulary (master doc Ch. 1) ---- */
CREATE TABLE IF NOT EXISTS mh_content_registry (
  id serial PRIMARY KEY,
  kind text NOT NULL,
  ref_table text NOT NULL,
  ref_id text NOT NULL,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  source_name text,
  source_ref text,
  license text,
  reviewed_by integer REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS mh_content_registry_ref_uq
  ON mh_content_registry (ref_table, ref_id);
CREATE INDEX IF NOT EXISTS mh_content_registry_kind_status_idx
  ON mh_content_registry (kind, status);

/* ---- recitation sources: permission is never assumed ---- */
CREATE TABLE IF NOT EXISTS mh_recitation_sources (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  name_ar text NOT NULL,
  homepage_url text NOT NULL,
  terms_url text,
  permission text NOT NULL DEFAULT 'unverified'
    CHECK (permission IN ('unverified', 'terms_allow', 'written_permission', 'refused')),
  permission_evidence text,
  checked_on date,
  stream_allowed boolean NOT NULL DEFAULT false,
  embed_allowed boolean NOT NULL DEFAULT false,
  offline_allowed boolean NOT NULL DEFAULT false,
  max_cache_days integer CHECK (max_cache_days >= 0),
  attribution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (permission IN ('terms_allow', 'written_permission')
         OR NOT (stream_allowed OR embed_allowed OR offline_allowed)),
  CHECK (permission NOT IN ('terms_allow', 'written_permission')
         OR (permission_evidence IS NOT NULL AND checked_on IS NOT NULL AND attribution IS NOT NULL))
);

/* ---- reciters and tracks ---- */
CREATE TABLE IF NOT EXISTS mh_recitations (
  id serial PRIMARY KEY,
  source_id integer NOT NULL REFERENCES mh_recitation_sources(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  reciter_name_ar text NOT NULL,
  reciter_name_en text,
  riwaya text NOT NULL,
  style text CHECK (style IN ('murattal', 'muallim', 'mujawwad')),
  server_url text NOT NULL CHECK (server_url LIKE 'https://%'),
  surah_list integer[] NOT NULL DEFAULT '{}',
  embed_url text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, external_id)
);

CREATE TABLE IF NOT EXISTS mh_recitation_tracks (
  recitation_id integer NOT NULL REFERENCES mh_recitations(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah integer NOT NULL DEFAULT 0 CHECK (ayah >= 0),
  audio_url text NOT NULL CHECK (audio_url LIKE 'https://%'),
  duration_ms integer CHECK (duration_ms > 0),
  PRIMARY KEY (recitation_id, surah, ayah)
);

CREATE INDEX IF NOT EXISTS mh_recitation_tracks_surah_idx
  ON mh_recitation_tracks (surah, ayah);

/* ---- adhkar items: text only from a cited source ---- */
CREATE TABLE IF NOT EXISTS mh_adhkar_items (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  category text NOT NULL,
  title_ar text NOT NULL,
  body_ar text,
  surah_number integer,
  ayah_from integer,
  ayah_to integer,
  repeat_count integer NOT NULL DEFAULT 1 CHECK (repeat_count > 0),
  gate text,
  source_name text NOT NULL,
  source_ref text NOT NULL,
  grading text,
  grading_by text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('verified', 'original_reviewed')
         OR (body_ar IS NOT NULL AND length(btrim(body_ar)) > 0)
         OR (surah_number IS NOT NULL AND ayah_from IS NOT NULL AND ayah_to IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS mh_adhkar_items_category_idx
  ON mh_adhkar_items (category, status, sort_order);

/* ---- service content for B11–B19 ---- */
CREATE TABLE IF NOT EXISTS mh_service_content (
  id serial PRIMARY KEY,
  service text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  title_ar text NOT NULL,
  body_md text NOT NULL DEFAULT '',
  madhhab text,
  source_name text NOT NULL,
  source_ref text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mh_service_content_service_idx
  ON mh_service_content (service, status, sort_order);

/* ---- children owned by the existing passport user ---- */
CREATE TABLE IF NOT EXISTS mh_child_profiles (
  id serial PRIMARY KEY,
  owner_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  age_band text NOT NULL CHECK (age_band IN ('4-6', '7-9', '10-12')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, nickname)
);

CREATE INDEX IF NOT EXISTS mh_child_profiles_owner_idx
  ON mh_child_profiles (owner_user_id);

/* ---- hifz items and reviews ---- */
CREATE TABLE IF NOT EXISTS mh_hifz_items (
  id serial PRIMARY KEY,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah_from integer NOT NULL CHECK (ayah_from > 0),
  ayah_to integer NOT NULL,
  stage text NOT NULL DEFAULT 'learning'
    CHECK (stage IN ('learning', 'sabqi', 'manzil', 'mastered')),
  ease numeric NOT NULL DEFAULT 2.3,
  interval_days integer NOT NULL DEFAULT 0,
  repetitions integer NOT NULL DEFAULT 0,
  lapses integer NOT NULL DEFAULT 0,
  strength numeric NOT NULL DEFAULT 0 CHECK (strength BETWEEN 0 AND 1),
  last_reviewed timestamptz,
  due_at timestamptz NOT NULL DEFAULT now(),
  teacher_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ayah_to >= ayah_from),
  UNIQUE (child_id, surah, ayah_from, ayah_to),
  UNIQUE (id, child_id)
);

CREATE TABLE IF NOT EXISTS mh_hifz_reviews (
  id serial PRIMARY KEY,
  client_id text NOT NULL UNIQUE,
  item_id integer NOT NULL,
  child_id integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('listen', 'fill', 'order', 'recite_self', 'game')),
  quality integer NOT NULL CHECK (quality BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (item_id, child_id) REFERENCES mh_hifz_items(id, child_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS mh_hifz_reviews_child_idx
  ON mh_hifz_reviews (child_id, created_at);

CREATE TABLE IF NOT EXISTS mh_game_sessions (
  id serial PRIMARY KEY,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game IN ('lanterns', 'fortress', 'river', 'stars')),
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS mh_game_sessions_child_idx
  ON mh_game_sessions (child_id, game);

/* ---- family circles, khatma campaigns and claims ---- */
CREATE TABLE IF NOT EXISTS mh_family_circles (
  id serial PRIMARY KEY,
  owner_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mh_family_circle_members (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  member_user_id integer REFERENCES users(id) ON DELETE CASCADE,
  child_id integer REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('parent', 'child', 'teacher')),
  CHECK (((member_user_id IS NOT NULL)::int + (child_id IS NOT NULL)::int) = 1),
  CHECK ((role = 'child') = (child_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS mh_fcm_user_uq
  ON mh_family_circle_members (circle_id, member_user_id)
  WHERE member_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mh_fcm_child_uq
  ON mh_family_circle_members (circle_id, child_id)
  WHERE child_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS mh_khatma_campaigns (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mh_khatma_claims (
  campaign_id integer NOT NULL REFERENCES mh_khatma_campaigns(id) ON DELETE CASCADE,
  part integer NOT NULL CHECK (part BETWEEN 1 AND 30),
  claimed_by_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_at timestamptz,
  PRIMARY KEY (campaign_id, part)
);

/* ---- teacher links: visibility requires parent approval ---- */
CREATE TABLE IF NOT EXISTS mh_teacher_links (
  teacher_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  approved_by_parent boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_user_id, child_id)
);

/* ---- ruqyah evidence ledger: every row enters needs_review ---- */
CREATE TABLE IF NOT EXISTS mh_ruqyah_evidence (
  id serial PRIMARY KEY,
  item_key text NOT NULL,
  title_ar text NOT NULL,
  intent text NOT NULL CHECK (intent IN ('illness', 'before_sleep', 'pain_spot', 'morning_evening')),
  body_ar text,
  quran_ref text,
  evidence_kind text NOT NULL CHECK (evidence_kind IN ('quran', 'sunnah', 'sunnah_verified')),
  source_name text NOT NULL,
  source_ref text NOT NULL,
  grading text,
  grading_by text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_key, intent)
);

CREATE INDEX IF NOT EXISTS mh_ruqyah_evidence_intent_idx
  ON mh_ruqyah_evidence (intent, status, sort_order);

/* ---- RLS lockdown: explicit deny-all, same posture as 0006 ---- */
ALTER TABLE public.mh_content_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_recitation_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_recitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_recitation_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_adhkar_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_service_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_hifz_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_hifz_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_family_circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_family_circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_khatma_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_khatma_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_teacher_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mh_ruqyah_evidence ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.mh_content_registry,
  public.mh_recitation_sources,
  public.mh_recitations,
  public.mh_recitation_tracks,
  public.mh_adhkar_items,
  public.mh_service_content,
  public.mh_child_profiles,
  public.mh_hifz_items,
  public.mh_hifz_reviews,
  public.mh_game_sessions,
  public.mh_family_circles,
  public.mh_family_circle_members,
  public.mh_khatma_campaigns,
  public.mh_khatma_claims,
  public.mh_teacher_links,
  public.mh_ruqyah_evidence
FROM anon, authenticated;

REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
