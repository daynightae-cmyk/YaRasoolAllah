create table recitation_sources (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,                 -- 'mp3quran','quran_foundation',...
  homepage_url text not null, terms_url text,
  permission text not null default 'unverified' check (permission in ('unverified','terms_allow','written_permission','refused')),
  permission_evidence text,                 -- مسار الخطاب أو لقطة الشروط
  checked_on date,
  stream_allowed boolean not null default false,
  embed_allowed boolean not null default false,
  offline_allowed boolean not null default false,
  max_cache_days int check (max_cache_days >= 0),
  attribution text,
  check (permission in ('terms_allow','written_permission')
         or not (stream_allowed or embed_allowed or offline_allowed)),
  check (permission not in ('terms_allow','written_permission')
         or (permission_evidence is not null and checked_on is not null and attribution is not null))
);
create table recitations (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references recitation_sources(id),
  external_id text not null,
  reciter_name_ar text not null, reciter_name_en text,
  riwaya text not null, style text check (style in ('murattal','muallim','mujawwad')),
  server_url text not null check (server_url like 'https://%'),
  surah_list int[] not null default '{}',
  unique (source_id, external_id)
);
create table recitation_tracks (
  recitation_id uuid not null references recitations(id) on delete cascade,
  surah int not null check (surah between 1 and 114),
  ayah int not null default 0 check (ayah >= 0),  -- 0 = السورة كاملة
  audio_url text not null check (audio_url like 'https://%'),
  duration_ms int check (duration_ms > 0),
  primary key (recitation_id, surah, ayah)
);
