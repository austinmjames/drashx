begin;
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d where u.id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','44444444-4444-4444-8444-444444444444') on conflict do nothing;
insert into public.projects(slug,title,owner_id) values('timeline-fixture','Timeline fixture','11111111-1111-4111-8111-111111111111'),('timeline-foreign-fixture','Other timeline fixture','22222222-2222-4222-8222-222222222222');
select set_config('drashx.timeline_project',(select id::text from public.projects where slug='timeline-fixture'),true),set_config('drashx.timeline_other',(select id::text from public.projects where slug='timeline-foreign-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values(current_setting('drashx.timeline_project')::bigint,'22222222-2222-4222-8222-222222222222','viewer','read_only','{}'),(current_setting('drashx.timeline_project')::bigint,'44444444-4444-4444-8444-444444444444','editor','full_editor','{}');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$declare p bigint:=current_setting('drashx.timeline_project')::bigint;begin
 if public.project_timelines_available() or public.my_project_timelines(p) is not null then raise exception 'Timeline gate defaulted on';end if;
 begin perform public.set_project_timeline(p,null,0,'save','Premature','[]');raise exception 'Timeline gate bypass';exception when insufficient_privilege then null;end;
end$$;
reset role;
update private.project_timeline_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$declare p bigint:=current_setting('drashx.timeline_project')::bigint;other bigint:=current_setting('drashx.timeline_other')::bigint;r jsonb;id uuid; events jsonb:='[{"id":"11111111-1111-4111-8111-111111111112","title":"תורה λόγος","group":"Opinion","opinion":"Source argument","startYear":-587,"endYear":-586,"hebrewYear":null,"approximate":true,"note":"Private evidence","catalogId":"timeline:jerusalem-first-temple"}]';begin
 if public.my_project_timelines(other) is not null then raise exception 'Foreign read';end if;
 r:=public.set_project_timeline(p,null,0,'save','Private timeline',events);id:=(r->>'id')::uuid;
 perform set_config('drashx.timeline_id',id::text,true);
 if r->>'revision'<>'1' or r->'events' is distinct from events or public.my_project_timelines(p)->'items'->0->>'title'<>'Private timeline' then raise exception 'Create failed';end if;
 r:=public.set_project_timeline(p,id,1,'save','Renamed timeline',events);
 if r->>'revision'<>'2' or r->'events' is distinct from events then raise exception 'Rename failed';end if;
 begin perform public.set_project_timeline(p,id,1,'save','Stale','[]');raise exception 'Stale accepted';exception when serialization_failure then null;end;
 begin perform public.set_project_timeline(other,id,2,'delete','','[]');raise exception 'Foreign write';exception when insufficient_privilege then null;end;
 begin perform public.set_project_timeline(p,id,2,'save','Invalid',jsonb_set(events,'{0,startYear}','0'));raise exception 'Year zero accepted';exception when invalid_parameter_value then null;end;
 begin perform public.set_project_timeline(p,id,2,'save','Invalid',jsonb_set(events,'{0,catalogId}','"fabricated"'));raise exception 'Unknown catalog accepted';exception when invalid_parameter_value then null;end;
 begin perform public.set_project_timeline(p,id,2,'save','Invalid',jsonb_set(events,'{0,catalogId}','"event:Not valid"'));raise exception 'Malformed event accepted';exception when invalid_parameter_value then null;end;
 begin perform public.set_project_timeline(p,id,2,'save','Invalid',jsonb_set(events,'{0,catalogId}','"event:made-up"'));raise exception 'Unknown event accepted';exception when invalid_parameter_value then null;end;
 r:=public.set_project_timeline(p,null,0,'save','Research event',jsonb_set(events,'{0,catalogId}','"event:badr"'));
 if r->'events'->0->>'catalogId'<>'event:badr' then raise exception 'Research event refused';end if;
 perform public.set_project_timeline(p,(r->>'id')::uuid,1,'delete','','[]');
 begin perform public.set_project_timeline(p,id,2,'save','Invalid',events||events);raise exception 'Duplicate event accepted';exception when invalid_parameter_value then null;end;
 -- One research event at a time: retries change nothing, and other timelines are left alone.
 declare e jsonb:=jsonb_set(events->0,'{catalogId}','"event:badr"');e2 jsonb:=jsonb_set(jsonb_set(events->0,'{catalogId}','"event:uhud"'),'{id}','"11111111-1111-4111-8111-111111111113"');added uuid;begin
  if public.add_project_timeline_event(p,null,' Added ',e)<>'added' or public.add_project_timeline_event(p,null,'Added',e)<>'present' or public.add_project_timeline_event(p,null,'Added',e2)<>'name-taken' then raise exception 'New timeline is not safe to retry';end if;
  select (i->>'id')::uuid into added from jsonb_array_elements(public.my_project_timelines(p)->'items') i where i->>'title'='Added';
  if public.add_project_timeline_event(p,added,null,e2)<>'added' or public.add_project_timeline_event(p,added,null,e2)<>'present' or public.add_project_timeline_event(p,gen_random_uuid(),null,e2)<>'gone' then raise exception 'Adding is not safe to retry';end if;
  if (select i->>'revision'||jsonb_array_length(i->'events') from jsonb_array_elements(public.my_project_timelines(p)->'items') i where i->>'title'='Added')<>'22' then raise exception 'Copies or revision wrong';end if;
  begin perform public.add_project_timeline_event(p,added,null,jsonb_set(e,'{catalogId}','"event:made-up"'));raise exception 'Unknown event added';exception when invalid_parameter_value then null;end;
  begin perform public.add_project_timeline_event(p,added,null,jsonb_set(e,'{catalogId}','null'));raise exception 'Unsourced event added';exception when invalid_parameter_value then null;end;
  begin perform public.add_project_timeline_event(other,null,'Foreign',e);raise exception 'Foreign add';exception when insufficient_privilege then null;end;
  perform public.set_project_timeline(p,added,2,'delete','','[]');
 end;
 if public.my_project_timelines(p)->'items'->0->>'title'<>'Renamed timeline' then raise exception 'Rejected write mutated timeline';end if;
end$$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$declare p bigint:=current_setting('drashx.timeline_project')::bigint;id uuid:=current_setting('drashx.timeline_id')::uuid;begin
 if public.my_project_timelines(p)->>'editable' is distinct from 'false' then raise exception 'Viewer editable';end if;
 begin perform public.add_project_timeline_event(p,id,null,'{}');raise exception 'Viewer added event';exception when insufficient_privilege then null;end;
 begin perform public.set_project_timeline(p,id,2,'delete','','[]');raise exception 'Viewer deleted timeline';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$declare p bigint:=current_setting('drashx.timeline_project')::bigint;id uuid:=current_setting('drashx.timeline_id')::uuid;begin
 if public.my_project_timelines(p)->>'editable' is distinct from 'true' then raise exception 'Editor unavailable';end if;
 if public.set_project_timeline(p,id,2,'delete','','[]')->>'deleted'<>'true' then raise exception 'Delete failed';end if;
 if public.my_project_timelines(p)->'items' is distinct from '[]'::jsonb then raise exception 'Project deletion failed';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('anon','private.project_timelines','select') or has_table_privilege('authenticated','private.project_timelines','insert') or has_function_privilege('anon','public.my_project_timelines(bigint)','execute') or has_function_privilege('service_role','public.set_project_timeline(bigint,uuid,bigint,text,text,jsonb)','execute') or has_function_privilege('anon','public.add_project_timeline_event(bigint,uuid,text,jsonb)','execute') or has_table_privilege('authenticated','private.timeline_event_registry','select') then raise exception 'Timeline grants unsafe';end if;
end$$;
rollback;
