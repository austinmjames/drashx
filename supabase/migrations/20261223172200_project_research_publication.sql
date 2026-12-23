-- #182: explicitly reviewed public research snapshots. Disabled by default.
begin;
create table private.project_research_publication_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_research_publication_controls default values;
create table private.project_research_publications(
 project_id bigint not null references public.projects(id) on delete cascade,
 kind text not null check(kind in ('map','timeline')), source_id uuid not null,
 public_id uuid not null unique default gen_random_uuid(), revision bigint not null default 1,
 owner_id uuid references auth.users(id) on delete set null,
 snapshot jsonb, primary key(project_id,kind,source_id)
);
alter table private.project_research_publications enable row level security;
alter table private.project_research_publication_controls enable row level security;
revoke all on private.project_research_publications,private.project_research_publication_controls from public,anon,authenticated,service_role;
create function private.research_publication_enabled(p_kind text) returns boolean language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled()
 and coalesce((select enabled from private.project_research_publication_controls where singleton),false)
 and case p_kind when 'map' then coalesce((select enabled from private.project_map_controls where singleton),false)
 when 'timeline' then coalesce((select enabled from private.project_timeline_controls where singleton),false) else false end
$$;
create function private.research_publication_projection(p_project bigint,p_kind text,p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m private.project_maps%rowtype; t private.project_timelines%rowtype; points jsonb; routes jsonb; events jsonb;
begin
 if p_kind='map' then
  select * into m from private.project_maps where id=p_id and project_id=p_project;
  if not found or not private.valid_project_map(m.document) then return null;end if;
  select coalesce(jsonb_agg(value-array['id','note','source'] order by ord),'[]'::jsonb) into points from jsonb_array_elements(m.document->'points') with ordinality p(value,ord);
  select coalesce(jsonb_agg(jsonb_build_object('label',r.value->'label','style',r.value->'style','waypoints',
   (select jsonb_agg(p.ord-1 order by w.ord) from jsonb_array_elements_text(r.value->'waypoints') with ordinality w(id,ord)
    join jsonb_array_elements(m.document->'points') with ordinality p(value,ord) on p.value->>'id'=w.id)) order by r.ord),'[]'::jsonb)
   into routes from jsonb_array_elements(m.document->'routes') with ordinality r(value,ord);
  return jsonb_build_object('title',m.title,'sourceRevision',m.revision,'catalogVersion','32b5ec6c3baf0ed3390b967090dc3c9ea84f70c38c6073036827aa1402a0ce9d','points',points,'routes',routes);
 elsif p_kind='timeline' then
  select * into t from private.project_timelines where id=p_id and project_id=p_project;
  if not found or not private.valid_project_timeline_events(t.events) then return null;end if;
  select coalesce(jsonb_agg(value-array['id','note'] order by ord),'[]'::jsonb) into events from jsonb_array_elements(t.events) with ordinality e(value,ord);
  return jsonb_build_object('title',t.title,'sourceRevision',t.revision,'catalogVersion','32b5ec6c3baf0ed3390b967090dc3c9ea84f70c38c6073036827aa1402a0ce9d','events',events);
 end if;
 return null;
end $$;
create function public.project_research_publication_available(p_project bigint) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(exists(select 1 from public.projects p join private.project_publications pp on pp.project_id=p.id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id) and private.identity_card_actor_allowed()
 and public.has_current_legal_acceptance(auth.uid()) and pp.published and pp.consented_by=p.owner_id and pp.consented_at is not null
 and (private.research_publication_enabled('map') or private.research_publication_enabled('timeline'))),false)
$$;
create function public.my_research_publication(p_project bigint,p_kind text,p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.research_publication_enabled(p_kind) and coalesce(pp.published and pp.consented_by=p.owner_id and pp.consented_at is not null,false),
 'revision',coalesce(s.revision,0),'publicId',case when s.snapshot is not null and s.owner_id=p.owner_id then s.public_id end,
 'preview',private.research_publication_projection(p_project,p_kind,p_id),'published',case when s.owner_id=p.owner_id then s.snapshot end)
 from public.projects p left join private.project_publications pp on pp.project_id=p.id
 left join private.project_research_publications s on s.project_id=p.id and s.kind=p_kind and s.source_id=p_id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id) and private.identity_card_actor_allowed() and public.has_current_legal_acceptance(auth.uid())
$$;
create function public.set_research_publication(p_project bigint,p_kind text,p_id uuid,p_revision bigint,p_reviewed jsonb,p_publish boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); s private.project_research_publications%rowtype; projection jsonb;
begin
 if caller is null or not private.identity_card_actor_allowed() or (p_kind is null or p_kind not in ('map','timeline')) or p_id is null or p_revision is null or p_revision<0 or p_publish is null then return false;end if;
 perform 1 from public.projects where id=p_project and owner_id=caller for no key update;
 if not found or not private.is_owner(p_project) then return false;end if;
 if p_publish then
  if not private.research_publication_enabled(p_kind) or not public.has_current_legal_acceptance(caller) or not exists(select 1 from auth.users u where u.id=caller and (nullif(to_jsonb(u)->>'email_confirmed_at','') is not null or nullif(to_jsonb(u)->>'phone_confirmed_at','') is not null)) then return false;end if;
  perform 1 from private.project_publications where project_id=p_project and published and consented_by=caller and consented_at is not null for share;
  if not found then return false;end if;
  if p_kind='map' then perform 1 from private.project_maps where id=p_id and project_id=p_project for share;
  else perform 1 from private.project_timelines where id=p_id and project_id=p_project for share;end if;
  if not found then return false;end if;
  projection:=private.research_publication_projection(p_project,p_kind,p_id);
  if projection is null or projection is distinct from p_reviewed then return false;end if;
 end if;
 select * into s from private.project_research_publications where project_id=p_project and kind=p_kind and source_id=p_id for update;
 if not found then
  if p_revision<>0 then return false;end if;
  if p_publish then insert into private.project_research_publications(project_id,kind,source_id,owner_id,snapshot) values(p_project,p_kind,p_id,caller,projection);end if;
 elsif s.revision<>p_revision then return false;
 else update private.project_research_publications set owner_id=case when p_publish then caller end,snapshot=case when p_publish then projection end,revision=revision+1 where project_id=p_project and kind=p_kind and source_id=p_id;
 end if;
 return true;
end $$;
create function private.hide_research_publication() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='project_publications' then
  if tg_op='DELETE' then update private.project_research_publications set snapshot=null,owner_id=null,revision=revision+1 where project_id=old.project_id and snapshot is not null;
  elsif not new.published or old.consented_by is distinct from new.consented_by then
   update private.project_research_publications set snapshot=null,owner_id=null,revision=revision+1 where project_id=new.project_id and snapshot is not null;
  end if;
 else
  update private.project_research_publications set snapshot=null,owner_id=null,revision=revision+1
  where project_id=old.project_id and kind=case tg_table_name when 'project_maps' then 'map' else 'timeline' end and source_id=old.id and snapshot is not null;
 end if;
 return null;
end $$;
create trigger hide_research_on_project_publication_change after update or delete on private.project_publications for each row execute function private.hide_research_publication();
create trigger hide_research_on_map_delete after delete on private.project_maps for each row execute function private.hide_research_publication();
create trigger hide_research_on_timeline_delete after delete on private.project_timelines for each row execute function private.hide_research_publication();
create function public.read_published_research(p_public_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('publicId',s.public_id,'kind',s.kind,'snapshot',s.snapshot,'projectPublicId',pp.public_id)
 from private.project_research_publications s join public.projects p on p.id=s.project_id join private.project_publications pp on pp.project_id=p.id
 where s.public_id=p_public_id and s.snapshot is not null and s.owner_id=p.owner_id and pp.published and pp.consented_by=p.owner_id and pp.consented_at is not null
 and private.research_publication_enabled(s.kind)
 and case s.kind when 'map' then exists(select 1 from private.project_maps m where m.id=s.source_id and m.project_id=s.project_id)
 when 'timeline' then exists(select 1 from private.project_timelines t where t.id=s.source_id and t.project_id=s.project_id) else false end
$$;
create function public.list_published_research(p_project_public_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(rowdata order by rowdata#>>'{snapshot,title}',rowdata->>'publicId'),'[]'::jsonb)
 from (select public.read_published_research(s.public_id) as rowdata
 from private.project_research_publications s join private.project_publications pp on pp.project_id=s.project_id
 where pp.public_id=p_project_public_id and s.snapshot is not null) reviewed
 where rowdata is not null
$$;
revoke all on function private.research_publication_enabled(text),private.research_publication_projection(bigint,text,uuid),private.hide_research_publication(),
 public.project_research_publication_available(bigint),public.my_research_publication(bigint,text,uuid),public.set_research_publication(bigint,text,uuid,bigint,jsonb,boolean),public.read_published_research(uuid),public.list_published_research(uuid) from public,anon,authenticated,service_role;
grant execute on function public.project_research_publication_available(bigint),public.my_research_publication(bigint,text,uuid),public.set_research_publication(bigint,text,uuid,bigint,jsonb,boolean) to authenticated;
grant execute on function public.read_published_research(uuid),public.list_published_research(uuid) to anon,authenticated;
commit;
