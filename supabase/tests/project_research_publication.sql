begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('18217220-0000-4000-8000-000000000001','research-owner@example.invalid',now()),
 ('18217220-0000-4000-8000-000000000002','research-viewer@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
 select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id in ('18217220-0000-4000-8000-000000000001','18217220-0000-4000-8000-000000000002');
insert into public.projects(slug,title,description,owner_id) values ('research-publication-fixture','Fictional project','Fixture','18217220-0000-4000-8000-000000000001');
select set_config('test.project',(select id::text from public.projects where slug='research-publication-fixture'),true);
insert into public.project_members(project_id,user_id,role) values(current_setting('test.project')::bigint,'18217220-0000-4000-8000-000000000002','viewer');
insert into private.project_maps(id,project_id,title,document) values('18217220-0000-4000-8000-000000000003',current_setting('test.project')::bigint,'Fixture map',
 '{"points":[{"id":"18217220-0000-4000-8000-000000000005","label":"Point A","note":"PRIVATE NOTE","icon":"pin","kind":"custom","latitude":31,"longitude":35,"certainty":"user-entered","source":"PRIVATE LINK"},{"id":"18217220-0000-4000-8000-000000000006","label":"Point B","note":"","icon":"city","kind":"custom","latitude":32,"longitude":36,"certainty":"approximate","source":""}],"routes":[{"id":"18217220-0000-4000-8000-000000000007","label":"Route A","style":"dash","note":"PRIVATE ROUTE","waypoints":["18217220-0000-4000-8000-000000000005","18217220-0000-4000-8000-000000000006"]}]}');
insert into private.project_timelines(id,project_id,title,events) values('18217220-0000-4000-8000-000000000004',current_setting('test.project')::bigint,'Fixture timeline',
 '[{"id":"18217220-0000-4000-8000-000000000008","title":"Fixture event","group":"A","opinion":"Opinion B","startYear":-100,"endYear":-90,"hebrewYear":null,"approximate":true,"note":"PRIVATE EVENT NOTE","catalogId":null}]');
insert into private.project_publications(project_id,published,revision,title,about,consented_at,consented_by) values(current_setting('test.project')::bigint,true,1,'Fictional project','Fixture',now(),'18217220-0000-4000-8000-000000000001');
select set_config('test.project_public_id',(select public_id::text from private.project_publications where project_id=current_setting('test.project')::bigint),true);
update private.project_publication_controls set enabled=true;
update private.project_map_controls set enabled=true;
update private.project_timeline_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','18217220-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('test.project')::bigint; m uuid:='18217220-0000-4000-8000-000000000003'; d jsonb:=public.my_research_publication(p,'map',m); begin
 if public.project_research_publication_available(p) or d is null or (d->>'enabled')::boolean or public.set_research_publication(p,'map',m,0,d->'preview',true) then raise exception 'default off failed';end if;
end $$;
reset role;
update private.project_research_publication_controls set enabled=true;
set local role authenticated;
do $$ declare p bigint:=current_setting('test.project')::bigint; m uuid:='18217220-0000-4000-8000-000000000003'; t uuid:='18217220-0000-4000-8000-000000000004'; d jsonb:=public.my_research_publication(p,'map',m);e jsonb:=public.my_research_publication(p,'timeline',t);begin
 if not public.project_research_publication_available(p) or d is null or e is null or not (d->>'enabled')::boolean or d::text like '%PRIVATE%' or e::text like '%PRIVATE%' or d#> '{preview,routes,0,waypoints}' <> '[0,1]'::jsonb then raise exception 'projection failed';end if;
 if public.set_research_publication(p,'map',m,1,d->'preview',true) or public.set_research_publication(p,'map',m,0,(d->'preview')||'{"title":"wrong"}',true) or public.set_research_publication(p,'map',t,0,d->'preview',true) then raise exception 'stale / wrong source accepted';end if;
 if not public.set_research_publication(p,'map',m,0,d->'preview',true) or not public.set_research_publication(p,'timeline',t,0,e->'preview',true) then raise exception 'publish failed';end if;
 perform set_config('test.map_id',public.my_research_publication(p,'map',m)->>'publicId',true);
 perform set_config('test.timeline_id',public.my_research_publication(p,'timeline',t)->>'publicId',true);
end $$;
select set_config('request.jwt.claim.sub','18217220-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('test.project')::bigint; m uuid:='18217220-0000-4000-8000-000000000003';begin
 if public.project_research_publication_available(p) or public.my_research_publication(p,'map',m) is not null or public.set_research_publication(p,'map',m,1,null,false) then raise exception 'viewer boundary failed';end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare m jsonb:=public.read_published_research(current_setting('test.map_id')::uuid);t jsonb:=public.read_published_research(current_setting('test.timeline_id')::uuid);begin
 if m is null or t is null or m::text like '%PRIVATE%' or t::text like '%PRIVATE%' or m::text like '%18217220-%' or t::text like '%18217220-%' or jsonb_array_length(public.list_published_research(current_setting('test.project_public_id')::uuid))<>2 or public.read_published_research(gen_random_uuid()) is not null then raise exception 'public projection failed';end if;
end $$;
reset role;
update private.project_maps set title='New private draft',revision=2 where id='18217220-0000-4000-8000-000000000003';
do $$ begin if public.read_published_research(current_setting('test.map_id')::uuid)#>>'{snapshot,title}'<>'Fixture map' then raise exception 'snapshot not frozen';end if;end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','18217220-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('test.project')::bigint; m uuid:='18217220-0000-4000-8000-000000000003';begin
 if not public.set_research_publication(p,'map',m,1,null,false) then raise exception 'withdraw write failed';end if;
 if public.read_published_research(current_setting('test.map_id')::uuid) is not null then raise exception 'withdraw read failed';end if;
end $$;
reset role;
update private.project_publications set published=false where public_id=current_setting('test.project_public_id')::uuid;
update private.project_publications set published=true where public_id=current_setting('test.project_public_id')::uuid;
do $$ begin if public.read_published_research(current_setting('test.timeline_id')::uuid) is not null or jsonb_array_length(public.list_published_research(current_setting('test.project_public_id')::uuid))<>0 then raise exception 'republish resurrected old snapshot';end if;end $$;
-- Re-publish with current revision, then delete the private source.
set local role authenticated;
select set_config('request.jwt.claim.sub','18217220-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('test.project')::bigint; m uuid:='18217220-0000-4000-8000-000000000003';t uuid:='18217220-0000-4000-8000-000000000004';d jsonb:=public.my_research_publication(p,'map',m);e jsonb:=public.my_research_publication(p,'timeline',t);begin
 if not public.set_research_publication(p,'map',m,(d->>'revision')::bigint,d->'preview',true) or not public.set_research_publication(p,'timeline',t,(e->>'revision')::bigint,e->'preview',true) then raise exception 'second explicit publication failed';end if;
end $$;
reset role;
delete from private.project_maps where id='18217220-0000-4000-8000-000000000003';
do $$ begin if public.read_published_research(current_setting('test.map_id')::uuid) is not null or public.read_published_research(current_setting('test.timeline_id')::uuid) is null then raise exception 'source deletion boundary failed';end if;end $$;
-- Simulate a future authorized transfer in this rolled-back disposable fixture only.
alter table public.projects disable trigger projects_protect_owner;
update public.projects set owner_id='18217220-0000-4000-8000-000000000002' where id=current_setting('test.project')::bigint;
do $$ begin if public.read_published_research(current_setting('test.timeline_id')::uuid) is not null then raise exception 'owner transfer boundary failed';end if;end $$;
rollback;
