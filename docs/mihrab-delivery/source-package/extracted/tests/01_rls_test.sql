\set ON_ERROR_STOP on
create function expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'PASS % (%)', label, sqlstate; return; end;
  raise exception 'FAIL %', label;
end $$;
create function expect_count(q text, n bigint, label text) returns void language plpgsql as $$
declare c bigint; begin execute 'select count(*) from ('||q||') x' into c;
  if c <> n then raise exception 'FAIL % got % want %', label, c, n; end if; raise notice 'PASS %', label; end $$;

insert into auth.users values ('a0000000-0000-0000-0000-000000000001'),('b0000000-0000-0000-0000-000000000002'),('c0000000-0000-0000-0000-000000000003');
insert into child_profiles(id,parent_id,nickname,age_band) values ('11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000001','n','7-9');
insert into quran_surahs values (112,'الإخلاص',4);
insert into adhkar_items(key,category,quran_ref,source_ref,status) values ('t_ok','sleep','2:255','bukhari:2311','verified'),('t_no','sleep','2:255','x','needs_review');

set role authenticated; set test.uid='a0000000-0000-0000-0000-000000000001';
insert into hifz_items(child_id,surah,ayah_from,ayah_to) values ('11111111-1111-1111-1111-111111111111',112,1,4);
select submit_review('dddddddd-0000-0000-0000-000000000001', id, 5, 'recite_self') is not null from hifz_items;
select submit_review('dddddddd-0000-0000-0000-000000000001', id, 5, 'recite_self') is not null from hifz_items;
select expect_count('select 1 from hifz_reviews',1,'sync replay is idempotent');
select expect_count('select 1 from hifz_items where repetitions=1 and interval_days=1',1,'first interval');
select expect_count('select 1 from adhkar_items',1,'only verified adhkar visible');
select expect_fail('update hifz_items set teacher_verified_at=now()','parent cannot forge teacher check');
select expect_fail('update adhkar_items set status=''verified''','client cannot verify content');

set test.uid='b0000000-0000-0000-0000-000000000002';
select expect_count('select 1 from hifz_items',0,'other parent sees nothing');
select expect_count('select 1 from child_profiles',0,'other parent sees no child');
select expect_fail('insert into hifz_items(child_id,surah,ayah_from,ayah_to) values (''11111111-1111-1111-1111-111111111111'',112,1,1)','other parent cannot insert');

reset role; insert into teacher_links values ('c0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111',false);
select id as item from hifz_items \gset
set role authenticated; set test.uid='c0000000-0000-0000-0000-000000000003';
select expect_count('select 1 from hifz_items',0,'unapproved teacher sees nothing');
select expect_fail(format('select verify_hifz(%L)', :'item'),'unapproved teacher cannot verify');
reset role; update teacher_links set approved_by_parent=true; set role authenticated;
select expect_count('select 1 from hifz_items',1,'approved teacher reads');
select verify_hifz(:'item');
select expect_count('select 1 from hifz_items where teacher_verified_at is not null',1,'approved teacher verifies');

set role anon; set test.uid='';
select expect_fail('select * from hifz_items','anon blocked');
reset role;
select expect_fail('insert into recitation_sources(key,homepage_url,stream_allowed) values (''x'',''https://x'',true)','no streaming without permission');
insert into family_circles(id,owner_id,name) values ('22222222-2222-2222-2222-222222222222','a0000000-0000-0000-0000-000000000001','f');
insert into family_circle_members(circle_id,child_id,role) values ('22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111','child');
select expect_fail('insert into family_circle_members(circle_id,child_id,role) select circle_id,child_id,role from family_circle_members','duplicate member rejected');
select expect_fail('insert into family_circle_members(circle_id,role) values (''22222222-2222-2222-2222-222222222222'',''parent'')','member without identity rejected');
