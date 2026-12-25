begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('18200000-0000-4000-8000-000000000001','map-owner@example.invalid',now()),
 ('18200000-0000-4000-8000-000000000002','map-viewer@example.invalid',now()),
 ('18200000-0000-4000-8000-000000000003','map-foreign@example.invalid',now()),
 ('18200000-0000-4000-8000-000000000004','map-editor@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
 where u.id::text like '18200000-%';
insert into public.projects(slug,title,owner_id) values('map-fixture','Private fixture','18200000-0000-4000-8000-000000000001');
select set_config('drashx.map.project',(select id::text from public.projects where slug='map-fixture'),true);
insert into public.project_members(project_id,user_id,role) values
 (current_setting('drashx.map.project')::bigint,'18200000-0000-4000-8000-000000000002','viewer'),
 (current_setting('drashx.map.project')::bigint,'18200000-0000-4000-8000-000000000004','editor');
set local role authenticated;
select set_config('request.jwt.claim.sub','18200000-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.map.project')::bigint;begin
 if public.project_maps_available(p) or public.list_project_maps(p) is not null then raise exception 'default-off failure'; end if;
 begin perform public.save_project_map(p,null,0,'Hidden','{"points":[],"routes":[]}',false);raise exception 'write gate failure';exception when insufficient_privilege then null;end;
end $$;
reset role;
update private.project_map_controls set enabled=true;
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.map.project')::bigint; d jsonb:='{"points":[{"id":"18200000-0000-4000-8000-000000000001","kind":"custom","label":"א","note":"","icon":"pin","latitude":31,"longitude":35,"certainty":"approximate","source":"authored"},{"id":"18200000-0000-4000-8000-000000000002","kind":"catalog","catalogId":"place:e8580642996e05d0e06de50b","modernId":"m66c5b8","label":"Jerusalem candidate","note":"","icon":"pin"}],"routes":[{"id":"18200000-0000-4000-8000-000000000003","label":"Illustration","waypoints":["18200000-0000-4000-8000-000000000001","18200000-0000-4000-8000-000000000002"],"style":"dash","note":""}]}'; r jsonb;begin
 r:=public.save_project_map(p,null,0,'Map',d,false);
 if r->>'title'<>'Map' or r->'document'<>d or (r->>'revision')::int<>1 then raise exception 'create failed';end if;
 perform set_config('drashx.map.id',r->>'id',true);
 if jsonb_array_length(public.list_project_maps(p))<>1 then raise exception 'list failed';end if;
 begin perform public.save_project_map(p,null,0,'Bad',jsonb_set(d,'{points,0,latitude}','91'),false);raise exception 'invalid coordinate accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_map(p,null,0,'Bad',jsonb_set(d,'{points,1,latitude}','1'),false);raise exception 'forged catalog coordinate accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_map(p,null,0,'Bad',jsonb_set(d,'{routes,0,waypoints,0}','"missing"'),false);raise exception 'dangling waypoint accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_map(p,null,0,'Bad',d||'{"display":"script"}',false);raise exception 'unknown marker style accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_map(p,null,0,'Bad',d||'{"display":null}',false);raise exception 'empty marker style accepted';exception when invalid_parameter_value then null;end;
 if public.save_project_map(p,(public.save_project_map(p,null,0,'Names',d||'{"display":"labels"}',false)->>'id')::uuid,1,'','{}',true)->'document'->>'display'<>'labels' then raise exception 'marker names not kept';end if;
 begin perform public.save_project_map(p,(r->>'id')::uuid,0,'Stale',d,false);raise exception 'stale overwrite accepted';exception when serialization_failure then null;end;
end $$;
select set_config('request.jwt.claim.sub','18200000-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.map.project')::bigint; begin
 if jsonb_array_length(public.list_project_maps(p))<>1 then raise exception 'viewer read failed';end if;
 begin perform public.save_project_map(p,null,0,'Viewer','{"points":[],"routes":[]}',false);raise exception 'viewer wrote';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','18200000-0000-4000-8000-000000000003',true);
do $$ declare p bigint:=current_setting('drashx.map.project')::bigint;begin
 if public.project_maps_available(p) or public.list_project_maps(p) is not null then raise exception 'foreign project leaked';end if;
end $$;
select set_config('request.jwt.claim.sub','18200000-0000-4000-8000-000000000004',true);
do $$ declare p bigint:=current_setting('drashx.map.project')::bigint; id uuid:=current_setting('drashx.map.id')::uuid;r jsonb;begin
 r:=public.save_project_map(p,id,1,'Editor changed','{"points":[],"routes":[]}',false);
 if (r->>'revision')::int<>2 then raise exception 'editor update failed';end if;
 perform public.save_project_map(p,id,2,'','{}',true);
 if jsonb_array_length(public.list_project_maps(p))<>0 then raise exception 'delete failed';end if;
end $$;
reset role;
do $$ begin
 if has_table_privilege('authenticated','private.project_maps','select') or has_table_privilege('anon','private.project_maps','select') or has_function_privilege('anon','public.list_project_maps(bigint)','execute') or has_function_privilege('service_role','public.save_project_map(bigint,uuid,integer,text,jsonb,boolean)','execute') then raise exception 'unexpected grants';end if;
end $$;
rollback;
