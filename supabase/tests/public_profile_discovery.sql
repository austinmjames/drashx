-- Native disposable CI; all fixtures and capabilities roll back.
begin;
alter table auth.users add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email_confirmed_at) select ('49100000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,now() from generate_series(1,8) i;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join public.legal_documents d
where u.id::text like '49100000-0000-4000-8000-%' and d.requires_acceptance on conflict do nothing;
do $$ declare i integer; u uuid; v text;begin
 select version into v from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1;
 for i in 1..8 loop
  u:=('49100000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid;
  perform set_config('request.jwt.claim.sub',u::text,true);
  insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version,search_discoverable,religion)
  values(u,'fixture-discovery-'||i,'Discovery Fixture '||i,i<>8,case when i<>8 then now() end,case when i<>8 then v end,i not in (7,8),'PRIVATE_RELIGION');
 end loop;
end $$;
insert into public.projects(slug,title,owner_id)
select 'discovery-project-'||i,'Live private title '||i,('49100000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(2,8) i;
insert into private.project_publications(project_id,published,title,consented_by,consented_at)
select id,slug<>'discovery-project-8','Approved project '||right(slug,1),owner_id,now() from public.projects where slug like 'discovery-project-%';
update private.user_block_controls set enabled=true;
update private.user_follow_controls set enabled=true;
update private.project_publication_controls set enabled=true;
update private.project_community_controls set enabled=true;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if public.read_profile_recommendations('fixture-discovery-1') is not null then raise exception 'Discovery must default off';end if;
end $$;
reset role;
update private.public_profile_discovery_controls set enabled=true;
set local role anon;
do $$declare r jsonb:=public.read_profile_recommendations('fixture-discovery-1');begin
 if r is null or jsonb_array_length(r->'people')<>4 or jsonb_array_length(r->'projects')<>4 or r::text like '%fixture-discovery-1%' or r::text like '%fixture-discovery-7%' or r::text like '%fixture-discovery-8%' or r::text like '%PRIVATE_RELIGION%' or r::text like '%Live private title%' or r::text like '%owner_id%' or public.read_profile_recommendations('fixture-discovery-8') is not null then raise exception 'Anonymous bounded projection failed: %',r;end if;
end $$;
do $$declare id uuid;r jsonb;begin
 -- The project page: the same people, never the page itself, and nothing for a private or unknown project.
 r:=public.read_profile_recommendations('fixture-discovery-1');id:=(r->'projects'->0->>'public_id')::uuid;
 r:=public.read_project_recommendations(id);
 if r is null or jsonb_array_length(r->'people')<>4 or jsonb_array_length(r->'projects')<>4 or r::text like '%'||id||'%' or r::text like '%fixture-discovery-7%' or r::text like '%fixture-discovery-8%' or r::text like '%Approved project 8%' or r::text like '%PRIVATE_RELIGION%' or r::text like '%Live private title%' then raise exception 'Project page projection failed: %',r;end if;
 if public.read_project_recommendations(gen_random_uuid()) is not null or public.read_project_recommendations(null) is not null then raise exception 'Unknown project must have no list';end if;
end $$;
reset role;
insert into private.user_follows(follower_id,followed_id) values('49100000-0000-4000-8000-000000000002','49100000-0000-4000-8000-000000000003');
insert into private.user_blocks(blocker_id,blocked_id) values
('49100000-0000-4000-8000-000000000002','49100000-0000-4000-8000-000000000004'),
('49100000-0000-4000-8000-000000000005','49100000-0000-4000-8000-000000000002');
insert into private.project_followers(project_id,user_id)
select id,'49100000-0000-4000-8000-000000000002' from public.projects where slug='discovery-project-3';
set local role authenticated;
select set_config('request.jwt.claim.sub','49100000-0000-4000-8000-000000000002',true);
do $$declare r jsonb:=public.read_profile_recommendations('fixture-discovery-1');begin
 if r->'people' is distinct from '[{"handle":"fixture-discovery-6","public_name":"Discovery Fixture 6"}]'::jsonb or
    jsonb_array_length(r->'projects')<>2 or exists(select 1 from jsonb_array_elements(r->'projects') x where x->>'title' not in ('Approved project 6','Approved project 7')) then raise exception 'Actor-relative exclusions failed: %',r;end if;
end$$;
do $$declare r jsonb:=public.read_profile_recommendations('fixture-discovery-1');id uuid;begin
 id:=(select (x->>'public_id')::uuid from jsonb_array_elements(r->'projects') x where x->>'title'='Approved project 6');
 r:=public.read_project_recommendations(id);
 if r->'people' is distinct from '[{"handle":"fixture-discovery-1","public_name":"Discovery Fixture 1"},{"handle":"fixture-discovery-6","public_name":"Discovery Fixture 6"}]'::jsonb or jsonb_array_length(r->'projects')<>1 or r->'projects'->0->>'title' is distinct from 'Approved project 7' then raise exception 'Project page exclusions failed: %',r;end if;
end$$;
reset role;
update private.project_publications set published=false where project_id=(select id from public.projects where slug='discovery-project-6');
set local role authenticated;
do $$ declare r jsonb:=public.read_profile_recommendations('fixture-discovery-1');begin
 if jsonb_array_length(r->'projects')<>1 or r->'projects'->0->>'title'<>'Approved project 7' then raise exception 'Withdrawal not honored: %',r;end if;
end$$;
do $$begin
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join (values('anon'),('authenticated')) a(who) where n.nspname='private' and p.proname='discovery_recommendations' and has_function_privilege(a.who,p.oid,'execute')) then raise exception 'The shared query must stay private';end if;
end$$;
reset role;
create temp table withdrawn as select s.public_id from private.project_publications s join public.projects p on p.id=s.project_id where p.slug='discovery-project-6';
grant select on withdrawn to anon;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if public.read_project_recommendations((select public_id from withdrawn)) is not null then raise exception 'A withdrawn project must have no list';end if;
end$$;
reset role;
rollback;
