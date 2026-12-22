-- يوقف التنفيذ إن وُجد ما يُخشى تكراره. افحص الموجود وادمج يدويًا ثم عدّل القائمة.
do $$
declare hit text;
begin
  select string_agg(table_name, ', ') into hit from information_schema.tables
  where table_schema='public' and table_name in (
    'content_registry','quran_surahs','quran_ayahs','recitation_sources','recitations','recitation_tracks',
    'hifz_items','hifz_reviews','teacher_links','adhkar_items','service_content',
    'family_circles','family_circle_members','khatma_campaigns','khatma_claims','game_sessions');
  if hit is not null then raise exception 'PREFLIGHT: tables already exist: %', hit; end if;

  if to_regclass('public.child_profiles') is not null and (select count(*) from information_schema.columns
      where table_schema='public' and table_name='child_profiles' and column_name in ('id','parent_id') and data_type='uuid') <> 2
  then raise exception 'PREFLIGHT: child_profiles exists but lacks uuid id/parent_id'; end if;

  if exists (select 1 from pg_type where typname='content_status') and (
      select array_agg(enumlabel::text order by enumlabel::text) from pg_enum e join pg_type t on t.oid=e.enumtypid where typname='content_status')
     is distinct from array['licensed_asset','needs_review','original_reviewed','rejected','source_required','verified']
  then raise exception 'PREFLIGHT: content_status exists with different labels'; end if;
end $$;
