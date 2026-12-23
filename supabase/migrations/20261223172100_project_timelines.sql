-- #182: private, revision-checked project timeline copies. Read-only research catalog untouched.
begin;
create table private.project_timeline_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_timeline_controls default values;
alter table private.project_timeline_controls enable row level security;
revoke all on private.project_timeline_controls from public,anon,authenticated,service_role;
create table private.project_timelines(id uuid primary key default gen_random_uuid(), project_id bigint not null references public.projects(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 120),events jsonb not null default '[]', revision bigint not null default 1 check(revision>0),updated_at timestamptz not null default now());
create index project_timelines_project_idx on private.project_timelines(project_id,id);
alter table private.project_timelines enable row level security;
revoke all on private.project_timelines from public,anon,authenticated,service_role;
create function public.project_timelines_available() returns boolean language sql stable security definer set search_path='' as $$
 select private.identity_card_actor_allowed() and coalesce((select enabled from private.project_timeline_controls where singleton),false)
$$;
create function private.valid_project_timeline_events(p_events jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare e jsonb; ids text[]:='{}'; start_year integer; end_year integer; hebrew_year integer;
begin
 if p_events is null or jsonb_typeof(p_events)<>'array' or octet_length(p_events::text)>180000 then return false; end if;
 if jsonb_array_length(p_events)>100 then return false; end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if jsonb_typeof(e)<>'object' or not(e ?& array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId']) or (e-array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId'])<>'{}'::jsonb then return false; end if;
  if jsonb_typeof(e->'id')<>'string' or (e->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or (e->>'id')=any(ids) then return false; end if;
  ids:=array_append(ids,e->>'id');
  if jsonb_typeof(e->'title')<>'string' or char_length(btrim(e->>'title')) not between 1 and 120 or jsonb_typeof(e->'group')<>'string' or char_length(e->>'group')>120 or jsonb_typeof(e->'opinion')<>'string' or char_length(e->>'opinion')>120 or jsonb_typeof(e->'note')<>'string' or char_length(e->>'note')>800 or jsonb_typeof(e->'approximate')<>'boolean' then return false; end if;
  if jsonb_typeof(e->'catalogId') not in ('string','null') or (e->>'catalogId' is not null and (e->>'catalogId') not in ('timeline:qarqar','timeline:samaria','timeline:lachish','timeline:jerusalem-first-temple','timeline:cyrus-babylon','timeline:herod','timeline:titus','narrative:0','narrative:1','narrative:2','narrative:3','narrative:4','narrative:5','narrative:6')) then return false; end if;
  if jsonb_typeof(e->'startYear') not in ('number','null') or jsonb_typeof(e->'endYear') not in ('number','null') or jsonb_typeof(e->'hebrewYear') not in ('number','null') then return false; end if;
  if coalesce(e->>'startYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'endYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'hebrewYear','0') !~ '^[0-9]{1,5}$' then return false; end if;
  start_year:=(e->>'startYear')::integer; end_year:=(e->>'endYear')::integer; hebrew_year:=(e->>'hebrewYear')::integer;
  if (start_year is null)<>(end_year is null) or start_year=0 or end_year=0 or start_year<-10000 or end_year>10000 or start_year>end_year or hebrew_year not between 1 and 20000 then return false; end if;
 end loop;
 return true;
end $$;
create function public.my_project_timelines(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('editable',private.can_edit(p_project) and public.has_current_legal_acceptance(auth.uid()),'items',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'events',t.events,'revision',t.revision) order by t.updated_at desc,t.id) from private.project_timelines t where t.project_id=p_project),'[]'::jsonb))
 where public.project_timelines_available() and private.can_read(p_project)
$$;
create function public.set_project_timeline(p_project bigint,p_id uuid,p_revision bigint,p_mode text,p_title text,p_events jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare t private.project_timelines%rowtype;
begin
 if not public.project_timelines_available() or not private.can_edit(p_project) or not public.has_current_legal_acceptance(auth.uid()) then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 perform 1 from public.projects where id=p_project for no key update;
 if not found then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.can_edit(p_project) then raise exception 'Timeline unavailable' using errcode='42501'; end if;
 if p_mode='delete' and p_id is not null and p_revision>0 then
  delete from private.project_timelines where project_id=p_project and id=p_id and revision=p_revision;
  if not found then raise exception 'Timeline changed; reload' using errcode='40001'; end if;
  return jsonb_build_object('deleted',true);
 end if;
 if p_mode is distinct from 'save' or p_title is null or char_length(btrim(p_title)) not between 1 and 120 or not private.valid_project_timeline_events(p_events) then raise exception 'Invalid timeline' using errcode='22023'; end if;
 if p_id is null and p_revision=0 then
  if (select count(*) from private.project_timelines where project_id=p_project)>=20 then raise exception 'Timeline limit' using errcode='22023'; end if;
  insert into private.project_timelines(project_id,title,events) values(p_project,btrim(p_title),p_events) returning * into t;
 else
  update private.project_timelines set title=btrim(p_title),events=p_events,revision=revision+1,updated_at=now() where project_id=p_project and id=p_id and revision=p_revision returning * into t;
  if not found then raise exception 'Timeline changed; reload' using errcode='40001'; end if;
 end if;
 return jsonb_build_object('id',t.id,'title',t.title,'events',t.events,'revision',t.revision);
end $$;
revoke all on function public.project_timelines_available(),public.my_project_timelines(bigint),public.set_project_timeline(bigint,uuid,bigint,text,text,jsonb),private.valid_project_timeline_events(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.project_timelines_available(),public.my_project_timelines(bigint),public.set_project_timeline(bigint,uuid,bigint,text,text,jsonb) to authenticated;
commit;
