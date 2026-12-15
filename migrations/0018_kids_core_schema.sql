-- 0018_kids_core_schema.sql
-- Shared core schema for the eight learning worlds (Ya Rasool Allah).
--
-- SAFE / CUMULATIVE / NON-BREAKING: this migration ONLY adds new tables and
-- Row-Level Security policies. It does not alter or drop any existing table,
-- column, or policy.
--
-- Mapping to existing tables (reused, not duplicated):
--   users            -> parent accounts (auth.users equivalent)
--   progress         -> generic content progress (reused)
--   userProgress     -> per-user aggregate progress (reused)
--   bookmarks        -> favorites analogue (reused)
--
-- New tables added here:
--   child_profiles, progress_events, points_ledger, badges,
--   child_badges, favorites, recently_played, daily_missions

-- Children profiles (alias of parent-owned child account).
create table if not exists child_profiles (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (length(nickname) between 2 and 40),
  age_band text not null check (age_band in ('4-6','7-9','10-12')),
  avatar_key text,
  created_at timestamptz default now()
);

alter table child_profiles enable row level security;

create policy "child_profiles_parent_own"
  on child_profiles for all
  using (exists (
    select 1 from auth.users au where au.id = child_profiles.parent_id and au.id = auth.uid()
  ));

-- Append-only progress events (one row per verified completion).
create table if not exists progress_events (
  id bigint generated always as identity primary key,
  child_id uuid not null references child_profiles(id) on delete cascade,
  world text not null check (world in ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text not null check (length(activity_key) between 1 and 128),
  kind text not null check (kind in ('completed','reviewed','perfect')),
  score int not null default 0 check (score >= 0),
  meta jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

alter table progress_events enable row level security;

create policy "progress_events_child_own"
  on progress_events for all
  using (exists (
    select 1 from child_profiles cp
    where cp.id = progress_events.child_id
      and cp.parent_id = auth.uid()
  ));

-- Append-only points ledger (never edited, only appended).
create table if not exists points_ledger (
  id bigint generated always as identity primary key,
  child_id uuid not null references child_profiles(id) on delete cascade,
  delta int not null,
  reason text not null,
  source_event_id bigint references progress_events(id),
  created_at timestamptz default now()
);

alter table points_ledger enable row level security;

create policy "points_ledger_child_own"
  on points_ledger for all
  using (exists (
    select 1 from child_profiles cp
    where cp.id = points_ledger.child_id
      and cp.parent_id = auth.uid()
  ));

-- Badge definitions.
create table if not exists badges (
  key text primary key,
  world text not null check (world in ('quran','prophets','seerah','games','creative','values','sounds','rewards','any')),
  title_ar text not null,
  criteria jsonb not null default '{}'::jsonb,
  icon text not null
);

alter table badges enable row level security;

create policy "badges_read_all"
  on badges for select
  using (true);

-- Child badges earned (child_id, badge_key).
create table if not exists child_badges (
  child_id uuid not null references child_profiles(id) on delete cascade,
  badge_key text not null references badges(key),
  earned_at timestamptz default now(),
  primary key (child_id, badge_key)
);

alter table child_badges enable row level security;

create policy "child_badges_child_own"
  on child_badges for all
  using (exists (
    select 1 from child_profiles cp
    where cp.id = child_badges.child_id
      and cp.parent_id = auth.uid()
  ));

-- Favorites (child-specific bookmarks).
create table if not exists favorites (
  child_id uuid not null references child_profiles(id) on delete cascade,
  content_type text not null,
  content_id uuid not null,
  created_at timestamptz default now(),
  primary key (child_id, content_type, content_id)
);

alter table favorites enable row level security;

create policy "favorites_child_own"
  on favorites for all
  using (exists (
    select 1 from child_profiles cp
    where cp.id = favorites.child_id
      and cp.parent_id = auth.uid()
  ));

-- Recently played activities.
create table if not exists recently_played (
  child_id uuid not null references child_profiles(id) on delete cascade,
  world text not null check (world in ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text not null,
  last_played timestamptz default now(),
  primary key (child_id, activity_key)
);

alter table recently_played enable row level security;

create policy "recently_played_child_own"
  on recently_played for all
  using (exists (
    select 1 from child_profiles cp
    where cp.id = recently_played.child_id
      and cp.parent_id = auth.uid()
  ));

-- Daily/weekly missions.
create table if not exists daily_missions (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  world text not null check (world in ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text not null,
  title_ar text not null,
  reward_points int not null default 0 check (reward_points >= 0),
  created_at timestamptz default now()
);

alter table daily_missions enable row level security;

create policy "daily_missions_read_all"
  on daily_missions for select
  using (true);

-- Indexes for common queries.
create index if not exists progress_events_child_world_idx
  on progress_events (child_id, world);
create index if not exists progress_events_activity_idx
  on progress_events (activity_key);
create index if not exists points_ledger_child_idx
  on points_ledger (child_id);
create index if not exists child_badges_badge_idx
  on child_badges (badge_key);
create index if not exists recently_played_child_idx
  on recently_played (child_id);

-- Comment for documentation.
comment on table child_profiles is 'Child learning profile owned by a parent account.';
comment on table progress_events is 'Append-only verified progress events per child/world/activity.';
comment on table points_ledger is 'Append-only points ledger; delta added only for verified completions.';
