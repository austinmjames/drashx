-- #417 Public project identity is an explicitly published snapshot, never
-- access to the private project. Independent activation remains off.
begin;
create table private.project_publication_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.project_publication_controls default values;
create table private.project_publications(
 project_id bigint primary key references public.projects(id) on delete cascade,
 public_id uuid not null unique default gen_random_uuid(),
 published boolean not null default false,
 revision bigint not null default 0,
 title text not null default '',
 about text not null default '',
 badge jsonb,
 consented_by uuid references auth.users(id) on delete set null,
 consented_at timestamptz,
 check(not published or (consented_by is not null and consented_at is not null and char_length(btrim(title)) between 1 and 200 and char_length(about)<=2000))
);
alter table private.project_publication_controls enable row level security;
alter table private.project_publications enable row level security;
revoke all on private.project_publication_controls,private.project_publications from public,anon,authenticated,service_role;
create function private.project_publication_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.project_publication_controls where singleton),false)
$$;
revoke all on function private.project_publication_enabled() from public,anon,authenticated,service_role;
create function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'fill',fill,'symbol',symbol,'ink',ink,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
revoke all on function private.project_public_badge(bigint) from public,anon,authenticated,service_role;
create function public.my_project_publication(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.project_publication_enabled(),
  'published',coalesce(s.published,false),'public_id',case when s.published and private.project_publication_enabled() then s.public_id end,
  'revision',coalesce(s.revision,0),'current_title',p.title,'current_about',p.description,'current_badge',private.project_public_badge(p.id),
  'published_title',case when s.published then s.title end,'published_about',case when s.published then s.about end,
  'published_badge',case when s.published then s.badge end)
 from public.projects p left join private.project_publications s on s.project_id=p.id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id)
$$;
revoke all on function public.my_project_publication(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_publication(bigint) to authenticated;
create function public.set_my_project_publication(p_project bigint,p_publish boolean,p_revision bigint,p_title text,p_about text,p_badge jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); project public.projects%rowtype; oldrow private.project_publications%rowtype; actual_badge jsonb;
begin
 if caller is null or not private.identity_card_actor_allowed() or p_publish is null or p_revision is null or p_revision<0 then return false;end if;
 select * into project from public.projects where id=p_project and owner_id=caller for no key update;
 if not found or not private.is_owner(p_project) then return false;end if;
 if p_publish then
  if not private.project_publication_enabled() or not private.identity_card_actor_allowed() or not exists(select 1 from auth.users u where u.id=caller
    and (nullif(to_jsonb(u)->>'email_confirmed_at','') is not null or nullif(to_jsonb(u)->>'phone_confirmed_at','') is not null)) or not public.has_current_legal_acceptance(caller) then return false;end if;
  -- Publish the precise values the owner reviewed, not concurrent or future changes.
  perform 1 from public.project_badges where project_id=p_project for share;
  actual_badge:=private.project_public_badge(p_project);
  if p_title is distinct from project.title or p_about is distinct from project.description or p_badge is distinct from actual_badge
   or char_length(btrim(project.title)) not between 1 and 200 or char_length(project.description)>2000 then return false;end if;
 end if;
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found then
  if p_revision<>0 then return false;end if;
  if not p_publish then return true;end if;
  insert into private.project_publications(project_id,published,revision,title,about,badge,consented_by,consented_at)
   values(p_project,true,1,project.title,project.description,actual_badge,caller,now());return true;
 end if;
 if oldrow.revision<>p_revision then return false;end if;
 if p_publish then
  update private.project_publications set published=true,revision=revision+1,title=project.title,about=project.description,
   badge=actual_badge,consented_by=caller,consented_at=now() where project_id=p_project;
 else
  update private.project_publications set published=false,revision=revision+1,title='',about='',badge=null,consented_by=null,consented_at=null where project_id=p_project;
 end if;
 return true;
end $$;
revoke all on function public.set_my_project_publication(bigint,boolean,bigint,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_publication(bigint,boolean,bigint,text,text,jsonb) to authenticated;
create function private.hide_publication_on_owner_transfer() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.owner_id is distinct from new.owner_id then
  update private.project_publications set published=false,revision=revision+1,title='',about='',badge=null,consented_by=null,consented_at=null where project_id=new.id;
 end if;
 return new;
end $$;
revoke all on function private.hide_publication_on_owner_transfer() from public,anon,authenticated,service_role;
create trigger hide_publication_on_owner_transfer after update of owner_id on public.projects for each row execute function private.hide_publication_on_owner_transfer();
create function public.read_published_project(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('public_id',s.public_id,'title',s.title,'about',s.about,'badge',s.badge)
 from private.project_publications s join public.projects p on p.id=s.project_id
 where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null
 and private.project_publication_enabled()
$$;
revoke all on function public.read_published_project(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_published_project(uuid) to anon,authenticated;
commit;
