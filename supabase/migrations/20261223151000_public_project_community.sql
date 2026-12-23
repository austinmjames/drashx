-- #455: project community is an independent, default-off public projection.
begin;
create table private.project_community_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_community_controls default values;
create table private.project_announcements(
 id uuid primary key default gen_random_uuid(), project_id bigint not null references public.projects(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 120), body text not null check(char_length(btrim(body)) between 1 and 2000),
 revision bigint not null default 1, active boolean not null default true, updated_at timestamptz not null default now());
create index project_announcements_project_updated_idx on private.project_announcements(project_id,updated_at desc,id);
create table private.project_followers(project_id bigint not null references public.projects(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,active boolean not null default true,primary key(project_id,user_id));
alter table private.project_community_controls enable row level security;
alter table private.project_announcements enable row level security;
alter table private.project_followers enable row level security;
revoke all on private.project_community_controls,private.project_announcements,private.project_followers from public,anon,authenticated,service_role;
create function private.project_community_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled() and coalesce((select enabled from private.project_community_controls where singleton),false)
$$;
create function private.community_actor_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select private.identity_card_actor_allowed() and public.has_current_legal_acceptance(auth.uid()) and exists(select 1 from auth.users u where u.id=auth.uid() and (nullif(to_jsonb(u)->>'email_confirmed_at','') is not null or nullif(to_jsonb(u)->>'phone_confirmed_at','') is not null))
$$;
create function private.community_public_project(p_public_id uuid) returns bigint language sql stable security definer set search_path='' as $$
 select s.project_id from private.project_publications s join public.projects p on p.id=s.project_id where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null and private.project_community_enabled()
$$;
create function private.suspend_project_community() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.published and (not new.published or old.consented_by is distinct from new.consented_by) then
  update private.project_announcements set active=false,revision=revision+1 where project_id=new.project_id and active;
  update private.project_followers set active=false where project_id=new.project_id and active;
 end if;
 return new;
end $$;
create trigger suspend_project_community after update on private.project_publications for each row execute function private.suspend_project_community();
create function public.read_project_community(p_public_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('announcements',coalesce((select jsonb_agg(to_jsonb(a) order by a.updated_at desc,a.id) from (select id,title,body,updated_at from private.project_announcements where project_id=p.id and active order by updated_at desc,id limit 50)a),'[]'::jsonb),
 'can_follow',private.community_actor_allowed(),'following',exists(select 1 from private.project_followers f where f.project_id=p.id and f.user_id=auth.uid() and f.active and private.community_actor_allowed()))
 from public.projects p where p.id=private.community_public_project(p_public_id)
$$;
create function public.my_project_community(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('published',coalesce(s.published and s.consented_by=p.owner_id and s.consented_at is not null,false),'announcements',coalesce((select jsonb_agg(to_jsonb(a) order by a.updated_at desc,a.id) from (select id,title,body,updated_at,revision,active from private.project_announcements where project_id=p_project order by updated_at desc,id limit 50)a),'[]'::jsonb))
 from public.projects p left join private.project_publications s on s.project_id=p.id where p.id=p_project and private.is_project_admin(p_project) and private.community_actor_allowed() and private.project_community_enabled()
$$;
create function public.set_project_announcement(p_project bigint,p_id uuid,p_revision bigint,p_mode text,p_title text,p_body text) returns boolean language plpgsql security definer set search_path='' as $$
declare pub private.project_publications%rowtype; owner uuid;
begin
 if not private.project_community_enabled() or not private.community_actor_allowed() or p_mode is null or p_mode not in ('publish','delete') or p_revision is null or p_revision<0 then return false;end if;
 select owner_id into owner from public.projects where id=p_project for no key update;
 if not found then return false;end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.is_project_admin(p_project) then return false;end if;
 select * into pub from private.project_publications where project_id=p_project for share;
 if p_mode='delete' then
  delete from private.project_announcements where project_id=p_project and id=p_id and revision=p_revision;
  return found;
 end if;
 if pub.published is not true or pub.consented_by is distinct from owner or pub.consented_at is null or p_title is null or p_body is null or char_length(btrim(p_title)) not between 1 and 120 or char_length(btrim(p_body)) not between 1 and 2000 then return false;end if;
 if p_id is null then
  if p_revision<>0 or (select count(*) from private.project_announcements where project_id=p_project)>=50 then return false;end if;
  insert into private.project_announcements(project_id,title,body) values(p_project,btrim(p_title),btrim(p_body));return true;
 end if;
 update private.project_announcements set title=btrim(p_title),body=btrim(p_body),active=true,revision=revision+1,updated_at=now() where project_id=p_project and id=p_id and revision=p_revision;
 return found;
end $$;
create function public.set_project_following(p_public_id uuid,p_follow boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare target bigint;
begin
 if p_follow is null or not private.community_actor_allowed() then return false;end if;
 -- Publication row lock serializes follow with hide/transfer; never trust a private project id.
 select s.project_id into target from private.project_publications s where s.public_id=p_public_id for share;
 if not found or private.community_public_project(p_public_id) is distinct from target then return false;end if;
 if p_follow then insert into private.project_followers(project_id,user_id) values(target,auth.uid()) on conflict(project_id,user_id) do update set active=true;
 else delete from private.project_followers where project_id=target and user_id=auth.uid();end if;
 return true;
end $$;
revoke all on function private.project_community_enabled(),private.community_actor_allowed(),private.community_public_project(uuid),private.suspend_project_community(),public.read_project_community(uuid),public.my_project_community(bigint),public.set_project_announcement(bigint,uuid,bigint,text,text,text),public.set_project_following(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.read_project_community(uuid) to anon,authenticated;
grant execute on function public.my_project_community(bigint),public.set_project_announcement(bigint,uuid,bigint,text,text,text),public.set_project_following(uuid,boolean) to authenticated;
commit;
