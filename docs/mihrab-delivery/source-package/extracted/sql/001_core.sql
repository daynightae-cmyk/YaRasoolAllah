create extension if not exists vector;

do $$ begin
  if not exists (select 1 from pg_type where typname='content_status') then
    create type content_status as enum ('verified','licensed_asset','original_reviewed','needs_review','source_required','rejected');
  end if;
end $$;

create table if not exists child_profiles (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  age_band text not null check (age_band in ('4-6','7-9','10-12')),
  unique (parent_id, nickname)
);

create table content_registry (
  id uuid primary key default gen_random_uuid(),
  kind text not null, ref_table text not null, ref_id uuid not null,
  status content_status not null default 'needs_review',
  source_name text, source_ref text, license text,
  reviewed_by uuid references auth.users(id), reviewed_at timestamptz, review_notes text,
  unique (ref_table, ref_id)
);

create table quran_surahs (
  number int primary key check (number between 1 and 114),
  name_ar text not null, ayah_count int not null check (ayah_count > 0)
);
create table quran_ayahs (
  id uuid primary key default gen_random_uuid(),
  surah int not null references quran_surahs(number),
  ayah int not null check (ayah > 0),
  text_uthmani text not null, text_simple text,
  source text not null, source_version text not null, sha256 text not null,
  embedding vector(384),
  unique (surah, ayah)
);
