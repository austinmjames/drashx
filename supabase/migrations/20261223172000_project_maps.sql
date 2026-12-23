-- #182 private project map forks. Disabled until separately activated.
begin;
create table private.project_map_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_map_controls default values;
create table private.project_maps(
 id uuid primary key default gen_random_uuid(), project_id bigint not null references public.projects(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 120),
 document jsonb not null, revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
create index project_maps_project_idx on private.project_maps(project_id);
alter table private.project_maps enable row level security;
alter table private.project_map_controls enable row level security;
revoke all on private.project_maps,private.project_map_controls from public,anon,authenticated,service_role;
create function public.project_maps_available(p_project bigint) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.project_map_controls where singleton),false)
 and auth.uid() is not null and public.has_current_legal_acceptance(auth.uid()) and private.can_read(p_project)
$$;
create function private.valid_project_map(p_doc jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare p jsonb; r jsonb; w jsonb; ids text[]:='{}'; cat_ids text[]:='{}'; route_ids text[]:='{}'; k text;
begin
 if jsonb_typeof(p_doc) is distinct from 'object' or (p_doc-array['points','routes'])<>'{}'::jsonb
 or jsonb_typeof(p_doc->'points') is distinct from 'array' or jsonb_typeof(p_doc->'routes') is distinct from 'array'
 or octet_length(p_doc::text)>60000 or jsonb_array_length(p_doc->'points')>80 or jsonb_array_length(p_doc->'routes')>10 then return false; end if;
 for p in select value from jsonb_array_elements(p_doc->'points') loop
  if jsonb_typeof(p) is distinct from 'object' or coalesce(p->>'id','')!~'^[a-f0-9-]{36}$' or p->>'id'=any(ids)
    or jsonb_typeof(p->'label') is distinct from 'string' or char_length(btrim(p->>'label')) not between 1 and 120
    or jsonb_typeof(p->'note') is distinct from 'string' or char_length(p->>'note')>500
    or coalesce(p->>'icon','') not in ('pin','event','city','mountain')
    then return false;end if;
  ids:=array_append(ids,p->>'id');
  if p->>'kind'='catalog' then
   if (p-array['id','kind','label','note','icon','catalogId','modernId'])<>'{}'::jsonb
    or coalesce(p->>'catalogId','')!~'^place:[a-f0-9]{24}$' or coalesce(p->>'modernId','')!~'^[a-zA-Z0-9_-]{1,64}$' then return false;end if;
   k:= (p->>'catalogId')||':'||(p->>'modernId');
   if k=any(cat_ids) then return false;end if;cat_ids:=array_append(cat_ids,k);
  elsif p->>'kind'='custom' then
   if (p-array['id','kind','label','note','icon','latitude','longitude','certainty','source'])<>'{}'::jsonb
    or jsonb_typeof(p->'latitude') is distinct from 'number' or jsonb_typeof(p->'longitude') is distinct from 'number'
    or (p->>'latitude')::numeric not between -90 and 90 or (p->>'longitude')::numeric not between -180 and 180
    or coalesce(p->>'certainty','') not in ('approximate','user-entered') or jsonb_typeof(p->'source') is distinct from 'string' or char_length(p->>'source')>500 then return false;end if;
  else return false;end if;
 end loop;
 for r in select value from jsonb_array_elements(p_doc->'routes') loop
  if jsonb_typeof(r) is distinct from 'object' or (r-array['id','label','waypoints','style','note'])<>'{}'::jsonb
   or coalesce(r->>'id','')!~'^[a-f0-9-]{36}$' or r->>'id'=any(route_ids)
   or jsonb_typeof(r->'label') is distinct from 'string' or char_length(btrim(r->>'label')) not between 1 and 120
   or jsonb_typeof(r->'note') is distinct from 'string' or char_length(r->>'note')>500
   or coalesce(r->>'style','') not in ('solid','dash','dot') or jsonb_typeof(r->'waypoints') is distinct from 'array'
   or jsonb_array_length(r->'waypoints') not between 2 and 40 then return false;end if;
  route_ids:=array_append(route_ids,r->>'id');
  for w in select value from jsonb_array_elements(r->'waypoints') loop
   if jsonb_typeof(w) is distinct from 'string' or not (w#>>'{}'=any(ids)) then return false;end if;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;
create function public.list_project_maps(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_maps_available(p_project) then coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'document',document,'revision',revision) order by updated_at desc,id) from private.project_maps where project_id=p_project),'[]'::jsonb) else null end
$$;
create function public.save_project_map(p_project bigint,p_id uuid,p_revision integer,p_title text,p_doc jsonb,p_delete boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare result private.project_maps%rowtype;
begin
 if not public.project_maps_available(p_project) or not private.can_edit(p_project) then raise exception 'Map unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(p_project);
 if p_delete is true then
  delete from private.project_maps where project_id=p_project and id=p_id and revision=p_revision returning * into result;
 elsif p_title is null or char_length(btrim(p_title)) not between 1 and 120 or not private.valid_project_map(p_doc) then
  raise exception 'Invalid map' using errcode='22023';
 elsif p_id is null and p_revision=0 then
  if (select count(*) from private.project_maps where project_id=p_project)>=40 then raise exception 'Map limit reached' using errcode='22023';end if;
  insert into private.project_maps(project_id,title,document) values(p_project,btrim(p_title),p_doc) returning * into result;
 else
  update private.project_maps set title=btrim(p_title),document=p_doc,revision=revision+1,updated_at=now() where project_id=p_project and id=p_id and revision=p_revision returning * into result;
 end if;
 if result.id is null then raise exception 'Map changed or unavailable' using errcode='40001';end if;
 return jsonb_build_object('id',result.id,'title',result.title,'document',result.document,'revision',result.revision);
end $$;
revoke all on function public.project_maps_available(bigint),public.list_project_maps(bigint),public.save_project_map(bigint,uuid,integer,text,jsonb,boolean),private.valid_project_map(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.project_maps_available(bigint),public.list_project_maps(bigint),public.save_project_map(bigint,uuid,integer,text,jsonb,boolean) to authenticated;
commit;
