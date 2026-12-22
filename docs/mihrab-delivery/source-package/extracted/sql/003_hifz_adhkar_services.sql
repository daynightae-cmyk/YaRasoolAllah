create table hifz_items (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references child_profiles(id) on delete cascade,
  surah int not null references quran_surahs(number),
  ayah_from int not null check (ayah_from > 0), ayah_to int not null,
  stage text not null default 'learning' check (stage in ('learning','sabqi','manzil','mastered')),
  ease numeric not null default 2.3, interval_days int not null default 0,
  repetitions int not null default 0, lapses int not null default 0,
  strength numeric not null default 0 check (strength between 0 and 1),
  last_reviewed timestamptz, due_at timestamptz not null default now(),
  teacher_verified_at timestamptz,
  check (ayah_to >= ayah_from),
  unique (child_id, surah, ayah_from, ayah_to),
  unique (id, child_id)
);
create table hifz_reviews (
  id bigint generated always as identity primary key,
  client_id uuid not null unique,            -- يمنع تكرار المزامنة
  item_id uuid not null, child_id uuid not null,
  mode text not null check (mode in ('listen','fill','order','recite_self','game')),
  quality int not null check (quality between 0 and 5),
  created_at timestamptz not null default now(),
  foreign key (item_id, child_id) references hifz_items(id, child_id) on delete cascade
);
create table game_sessions (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references child_profiles(id) on delete cascade,
  game text not null check (game in ('lanterns','fortress','river','stars')),
  surah int not null references quran_surahs(number),
  state jsonb not null default '{}', completed_at timestamptz
);
create table teacher_links (
  teacher_id uuid not null references auth.users(id) on delete cascade,
  child_id uuid not null references child_profiles(id) on delete cascade,
  approved_by_parent boolean not null default false,
  primary key (teacher_id, child_id)
);
create table adhkar_items (
  id uuid primary key default gen_random_uuid(),
  key text not null unique, category text not null,
  text_tashkeel text, quran_ref text,
  repeat_count int not null default 1 check (repeat_count > 0),
  source_ref text not null, grading text, grading_by text,
  status content_status not null default 'needs_review',
  embedding vector(384),
  check (status not in ('verified','original_reviewed') or text_tashkeel is not null or quran_ref is not null)
);
create table service_content (
  id uuid primary key default gen_random_uuid(),
  service text not null, sort_order int not null default 0,
  title_ar text not null, body_md text not null, madhhab text,
  source_name text not null, source_ref text,
  status content_status not null default 'needs_review',
  embedding vector(384)
);
create table family_circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null
);
create table family_circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references family_circles(id) on delete cascade,
  member_user_id uuid references auth.users(id) on delete cascade,
  child_id uuid references child_profiles(id) on delete cascade,
  role text not null check (role in ('parent','child','teacher')),
  check (num_nonnulls(member_user_id, child_id) = 1),
  check ((role = 'child') = (child_id is not null))
);
create unique index fcm_user_uq  on family_circle_members(circle_id, member_user_id) where member_user_id is not null;
create unique index fcm_child_uq on family_circle_members(circle_id, child_id) where child_id is not null;
create table khatma_campaigns (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references family_circles(id) on delete cascade,
  title text not null
);
create table khatma_claims (
  campaign_id uuid not null references khatma_campaigns(id) on delete cascade,
  part int not null check (part between 1 and 30),
  claimed_by uuid not null references auth.users(id), completed_at timestamptz,
  primary key (campaign_id, part)
);
