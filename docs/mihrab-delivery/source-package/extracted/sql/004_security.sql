create or replace function owns_child(c uuid) returns boolean language sql stable security definer
set search_path = public, pg_temp as $$ select exists(select 1 from child_profiles where id=c and parent_id=auth.uid()) $$;
create or replace function teaches_child(c uuid) returns boolean language sql stable security definer
set search_path = public, pg_temp as $$ select exists(select 1 from teacher_links where child_id=c and teacher_id=auth.uid() and approved_by_parent) $$;
create or replace function owns_circle(c uuid) returns boolean language sql stable security definer
set search_path = public, pg_temp as $$ select exists(select 1 from family_circles where id=c and owner_id=auth.uid()) $$;
create or replace function in_circle(c uuid) returns boolean language sql stable security definer
set search_path = public, pg_temp as $$ select owns_circle(c) or exists(select 1 from family_circle_members where circle_id=c and member_user_id=auth.uid()) $$;

do $$ declare t text; begin
  foreach t in array array['child_profiles','content_registry','quran_surahs','quran_ayahs','recitation_sources','recitations',
    'recitation_tracks','hifz_items','hifz_reviews','game_sessions','teacher_links','adhkar_items','service_content',
    'family_circles','family_circle_members','khatma_campaigns','khatma_claims'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

-- محتوى عام: قراءة فقط
grant select on quran_surahs, quran_ayahs, adhkar_items, service_content, recitation_sources, recitations, recitation_tracks to anon, authenticated;
create policy r on quran_surahs for select using (true);
create policy r on quran_ayahs for select using (true);   -- الإدخال لا يتم إلا بعد نجاح مطابقة النص
create policy r on adhkar_items for select using (status in ('verified','original_reviewed'));
create policy r on service_content for select using (status in ('verified','original_reviewed'));
create policy r on recitation_sources for select using (stream_allowed or embed_allowed or offline_allowed);
create policy r on recitations for select using (exists(select 1 from recitation_sources s where s.id=source_id and (s.stream_allowed or s.embed_allowed)));
create policy r on recitation_tracks for select using (exists(select 1 from recitations r where r.id=recitation_id));

-- بيانات الأسرة
grant select, insert, update, delete on child_profiles to authenticated;
create policy own on child_profiles for all using (parent_id=auth.uid()) with check (parent_id=auth.uid());

-- الوالد ينشئ المقطع ويحذفه، ولا يكتب الجدولة ولا توثيق المعلم
grant select, delete on hifz_items to authenticated;
grant insert (child_id, surah, ayah_from, ayah_to) on hifz_items to authenticated;
create policy parent on hifz_items for all using (owns_child(child_id)) with check (owns_child(child_id));
create policy teacher on hifz_items for select using (teaches_child(child_id));

grant select on hifz_reviews to authenticated;
create policy r on hifz_reviews for select using (owns_child(child_id));

grant select, insert, update on game_sessions to authenticated;
create policy own on game_sessions for all using (owns_child(child_id)) with check (owns_child(child_id));

grant select, insert, update, delete on teacher_links to authenticated;
create policy parent on teacher_links for all using (owns_child(child_id)) with check (owns_child(child_id));
create policy self on teacher_links for select using (teacher_id=auth.uid());

grant select, insert, update, delete on family_circles, family_circle_members, khatma_campaigns to authenticated;
create policy own on family_circles for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy member_read on family_circles for select using (in_circle(id));
create policy own on family_circle_members for all using (owns_circle(circle_id))
  with check (owns_circle(circle_id) and (child_id is null or owns_child(child_id)));
create policy self on family_circle_members for select using (member_user_id=auth.uid());
create policy own on khatma_campaigns for all using (owns_circle(circle_id)) with check (owns_circle(circle_id));
create policy member_read on khatma_campaigns for select using (in_circle(circle_id));

grant select, insert, delete on khatma_claims to authenticated;
grant update (completed_at) on khatma_claims to authenticated;
create policy read on khatma_claims for select using (exists(select 1 from khatma_campaigns k where k.id=campaign_id));
create policy claim on khatma_claims for insert with check (claimed_by=auth.uid() and exists(select 1 from khatma_campaigns k where k.id=campaign_id));
create policy mine_u on khatma_claims for update using (claimed_by=auth.uid()) with check (claimed_by=auth.uid());
create policy mine_d on khatma_claims for delete using (claimed_by=auth.uid());

-- الكتابة الحساسة عبر دوال فقط
create or replace function submit_review(p_client uuid, p_item uuid, p_quality int, p_mode text)
returns timestamptz language plpgsql security definer set search_path = public, pg_temp as $$
declare i hifz_items; n_ease numeric; n_int int; n_rep int; n_lap int; n_due timestamptz;
begin
  select * into i from hifz_items where id=p_item for update;
  if not found or not owns_child(i.child_id) then raise exception 'not allowed'; end if;
  if p_quality is null or p_quality not between 0 and 5 then raise exception 'bad quality'; end if;
  if exists(select 1 from hifz_reviews where client_id=p_client and item_id=p_item) then return i.due_at; end if;
  insert into hifz_reviews(client_id,item_id,child_id,mode,quality) values (p_client,p_item,i.child_id,p_mode,p_quality);
  n_ease := i.ease; n_lap := i.lapses;
  if p_quality < 3 then n_rep := 0; n_int := 1; n_lap := n_lap + 1;
  else
    n_rep := i.repetitions + 1;
    n_int := case n_rep when 1 then 1 when 2 then 2 when 3 then 4 else least(365, round(i.interval_days * i.ease))::int end;
    n_ease := greatest(1.3, i.ease + (0.1 - (5-p_quality) * (0.08 + (5-p_quality)*0.02)));
  end if;
  n_due := now() + make_interval(days => n_int);
  update hifz_items set ease=n_ease, interval_days=n_int, repetitions=n_rep, lapses=n_lap,
    stage = case when n_int<4 then 'learning' when n_int<15 then 'sabqi' when n_int<60 then 'manzil' else 'mastered' end,
    strength = least(1, n_int/60.0), last_reviewed=now(), due_at=n_due where id=p_item;
  return n_due;
end $$;

create or replace function verify_hifz(p_item uuid) returns void language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  update hifz_items set teacher_verified_at=now() where id=p_item and teaches_child(child_id);
  if not found then raise exception 'not allowed'; end if;
end $$;
revoke execute on function submit_review(uuid,uuid,int,text), verify_hifz(uuid) from public, anon;
grant execute on function submit_review(uuid,uuid,int,text), verify_hifz(uuid) to authenticated;
