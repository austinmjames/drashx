-- #668: the joined date is told only while a profile is public, and a project's address only to its managers.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) select ('66800000-0000-4000-8000-00000000000'||n)::uuid,'header-'||n||'@example.invalid',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d
 where u.id::text like '66800000-%';
update private.usernames set joined_on='2026-03-04' where user_id='66800000-0000-4000-8000-000000000001';
insert into public.projects(slug,title,owner_id) values('header-fixture','Header fixture','66800000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role,access_level) select id,'66800000-0000-4000-8000-000000000002','viewer','admin' from public.projects where slug='header-fixture';
insert into public.project_members(project_id,user_id,role) select id,'66800000-0000-4000-8000-000000000003','editor' from public.projects where slug='header-fixture';
update private.project_publication_controls set enabled=true;
select set_config('drashx.h.project',(select id::text from public.projects where slug='header-fixture'),true),
 set_config('drashx.h.handle',(select handle from private.usernames where user_id='66800000-0000-4000-8000-000000000001'),true),
 set_config('request.jwt.claim.sub','66800000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.h.project')::bigint;h text:=current_setting('drashx.h.handle');begin
 if exists(select 1 from unnest(array['anon','authenticated','service_role']) r,unnest(array['select','insert','update','delete']) a where has_table_privilege(r,'private.usernames',a))
  or exists(select 1 from unnest(array['anon','authenticated']) r,unnest(array['select','update']) a where has_any_column_privilege(r,'private.usernames',a)) then raise exception 'Joined dates can be read or changed directly';end if;
 insert into public.public_profile_drafts(user_id,handle) values(auth.uid(),h);
 if public.public_profile_joined(h) is not null then raise exception 'A private profile told its joined date';end if;
 update public.public_profile_drafts set public_name='Owner',published=true,publication_consent_at=now() where user_id=auth.uid();
 if public.public_profile_joined(h) is distinct from date '2026-03-04' then raise exception 'Joined date missing on a public profile';end if;
 if not public.set_my_project_publication_details(p,0,'Header fixture','',null,(now() at time zone 'UTC')::date,2,null,false) then raise exception 'Fixture was not published';end if;
 perform set_config('drashx.h.public',public.my_project_publication(p)->>'public_id',true);
 if public.managed_public_project(current_setting('drashx.h.public')::uuid) is distinct from 'header-fixture' then raise exception 'The owner has no Edit';end if;
end $$;
select set_config('request.jwt.claim.sub','66800000-0000-4000-8000-000000000002',true);
do $$ begin if public.managed_public_project(current_setting('drashx.h.public')::uuid) is distinct from 'header-fixture' then raise exception 'An administrator has no Edit';end if;end $$;
select set_config('request.jwt.claim.sub','66800000-0000-4000-8000-000000000003',true);
do $$ begin if public.managed_public_project(current_setting('drashx.h.public')::uuid) is not null then raise exception 'An editor learned the address';end if;end $$;
select set_config('request.jwt.claim.sub','66800000-0000-4000-8000-000000000004',true);
do $$ begin if public.managed_public_project(current_setting('drashx.h.public')::uuid) is not null or public.managed_public_project(gen_random_uuid()) is not null then raise exception 'A stranger learned the address';end if;end $$;
reset role;
set local role anon;
do $$ begin
 if public.public_profile_joined(current_setting('drashx.h.handle')) is distinct from date '2026-03-04' or public.public_profile_joined('nobody-here') is not null then raise exception 'Guest joined date is wrong';end if;
 begin perform public.managed_public_project(current_setting('drashx.h.public')::uuid);raise exception 'Guests can ask for the address' using errcode='P0002';exception when insufficient_privilege then null;end;
end $$;
reset role;
-- The date follows the page itself: shown when listed and when unlisted, gone when consent, the privacy agreement or publication is.
create function pg_temp.told() returns boolean language sql as $$ select public.public_profile_joined(current_setting('drashx.h.handle')) is not null $$;
create function pg_temp.opens() returns boolean language sql as $$ select public.read_public_profile(current_setting('drashx.h.handle')) is not null $$;
select set_config('request.jwt.claim.sub','66800000-0000-4000-8000-000000000001',true);
do $$ declare me uuid:='66800000-0000-4000-8000-000000000001';begin
 update public.public_profile_drafts set search_discoverable=true where user_id=me;if not pg_temp.told() or not pg_temp.opens() then raise exception 'Listed profile';end if;
 update public.public_profile_drafts set search_discoverable=false where user_id=me;if not pg_temp.told() or not pg_temp.opens() then raise exception 'Unlisted profile';end if;
 create temporary table agreed as select * from public.legal_acceptances where user_id=me and slug='privacy';
 delete from public.legal_acceptances where user_id=me and slug='privacy';if pg_temp.told() or pg_temp.opens() then raise exception 'No privacy agreement';end if;
 insert into public.legal_acceptances select * from agreed;if not pg_temp.told() then raise exception 'Agreement restored';end if;
 if public.public_profile_joined(null) is not null or public.public_profile_joined('') is not null then raise exception 'No name';end if;
end $$;
-- Edit follows the current role: lost with the role, the membership or the ownership, and for everyone once the page is gone.
create function pg_temp.edit(n int) returns text language plpgsql as $$ declare r text;begin
 perform set_config('request.jwt.claim.sub',('66800000-0000-4000-8000-00000000000'||n),true);set local role authenticated;r:=public.managed_public_project(current_setting('drashx.h.public')::uuid);reset role;return r;end $$;
do $$ declare p bigint:=current_setting('drashx.h.project')::bigint;two uuid:='66800000-0000-4000-8000-000000000002';begin
 if pg_temp.edit(2) is null then raise exception 'Administrator before';end if;
 update public.project_members set role='editor',access_level='full_editor' where project_id=p and user_id=two;if pg_temp.edit(2) is not null then raise exception 'Kept Edit as an editor';end if;
 update public.project_members set role='viewer',access_level='admin' where project_id=p and user_id=two;if pg_temp.edit(2) is null then raise exception 'Administrator again';end if;
 delete from public.project_members where project_id=p and user_id=two;if pg_temp.edit(2) is not null then raise exception 'Kept Edit after leaving';end if;
 perform set_config('request.jwt.claim.sub','',true);set local role authenticated;if public.managed_public_project(current_setting('drashx.h.public')::uuid) is not null then raise exception 'No account';end if;reset role;
 if pg_temp.edit(1) is null then raise exception 'Owner before';end if;
 update private.project_publications set published=false where project_id=p;if pg_temp.edit(1) is not null then raise exception 'Unpublished project still answers';end if;
end $$;
update public.public_profile_drafts set published=false,publication_consent_at=null where user_id='66800000-0000-4000-8000-000000000001';
do $$ begin if pg_temp.told() or pg_temp.opens() then raise exception 'Joined date outlived the public profile';end if;end $$;
-- The migration's own fill, run again on accounts made at known moments: the UTC day only, and an unknown moment is left alone.
update auth.users set created_at='2025-01-31 23:30:00-05' where id='66800000-0000-4000-8000-000000000003';
update auth.users set created_at=null where id='66800000-0000-4000-8000-000000000004';
update private.usernames n set joined_on=(u.created_at at time zone 'UTC')::date
 from auth.users u where u.id=n.user_id and u.created_at is not null;
do $$ begin if (select joined_on from private.usernames where user_id='66800000-0000-4000-8000-000000000003')<>date '2025-02-01' or (select joined_on from private.usernames where user_id='66800000-0000-4000-8000-000000000004') is null then raise exception 'Fill';end if;end $$;
rollback;
