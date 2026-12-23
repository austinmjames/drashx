-- #417: optional public support links, independent default-off gate.
-- A support URL is an externally supplied link, never fetched or processed as payment.
begin;
create table private.project_support_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_support_controls default values;
create function private.valid_project_support_url(p_url text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p_url='' or (
 char_length(p_url)<=1000 and p_url ~ '^https?://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?(?::[0-9]{1,5})?(?:[/?#][^[:space:]]*)?$'
 and p_url ~ '^[!-~]+$' and position(chr(92) in p_url)=0
 and p_url !~ '^https?://[^/?#:]+\.(localhost|local)([:/?#]|$)'
 and coalesce(substring(p_url from '^https?://[^/:?#]+:([0-9]{1,5})(?:[/?#]|$)')::integer,1) between 1 and 65535
 ),false)
$$;
revoke all on function private.valid_project_support_url(text) from public,anon,authenticated,service_role;
create table private.project_support_links(
 project_id bigint primary key references public.projects(id) on delete cascade,
 url text not null default '' check(private.valid_project_support_url(url)),
 configured_owner uuid not null,
 revision bigint not null default 1 check(revision>0)
);
alter table private.project_support_controls enable row level security;
alter table private.project_support_links enable row level security;
revoke all on private.project_support_controls,private.project_support_links from public,anon,authenticated,service_role;
create function private.project_support_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled() and coalesce((select enabled from private.project_support_controls where singleton),false)
$$;
revoke all on function private.project_support_enabled() from public,anon,authenticated,service_role;
-- Only current owner or granular Admin, confirmed account and current legal acceptance.
-- After transfer, an old owner's funding link needs an explicit new admin save.
create function public.my_project_support(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('url',case when l.configured_owner=p.owner_id then coalesce(l.url,'') else '' end,'revision',coalesce(l.revision,0),
 'published',coalesce(s.published and s.consented_by=p.owner_id and s.consented_at is not null,false))
 from public.projects p left join private.project_support_links l on l.project_id=p.id
 left join private.project_publications s on s.project_id=p.id
 where p.id=p_project and private.project_support_enabled() and private.community_actor_allowed() and private.is_project_admin(p_project)
$$;
revoke all on function public.my_project_support(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_support(bigint) to authenticated;
create function public.set_project_support(p_project bigint,p_revision bigint,p_url text) returns boolean language plpgsql security definer set search_path='' as $$
declare owner uuid; old_row private.project_support_links;
begin
 if not private.project_support_enabled() or not private.community_actor_allowed() or p_revision is null or p_revision<0 or not private.valid_project_support_url(p_url) then return false;end if;
 select owner_id into owner from public.projects where id=p_project for no key update;
 if not found then return false;end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.is_project_admin(p_project) or not private.community_actor_allowed() then return false;end if;
 select * into old_row from private.project_support_links where project_id=p_project for update;
 if coalesce(old_row.revision,0)<>p_revision then return false;end if;
 if old_row.configured_owner=owner and old_row.url=p_url then return true;end if;
 insert into private.project_support_links(project_id,url,configured_owner,revision) values(p_project,p_url,owner,1)
 on conflict(project_id) do update set url=excluded.url,configured_owner=excluded.configured_owner,revision=private.project_support_links.revision+1;
 return true;
end $$;
revoke all on function public.set_project_support(bigint,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.set_project_support(bigint,bigint,text) to authenticated;
-- Reuse the exact existing anonymous publication gate, not membership or a private slug.
create or replace function public.read_published_project(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('public_id',s.public_id,'title',s.title,'about',s.about,'badge',s.badge,
  'start_date',s.start_date,'collaborator_count',s.collaborator_count,'progress',s.progress,'show_public_works',s.show_public_works,
  'support_url',case when private.project_support_enabled() and l.configured_owner=p.owner_id and private.valid_project_support_url(l.url) then nullif(l.url,'') end)
 from private.project_publications s join public.projects p on p.id=s.project_id left join private.project_support_links l on l.project_id=p.id
 where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null and private.project_publication_enabled()
$$;
revoke all on function public.read_published_project(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_published_project(uuid) to anon,authenticated;
commit;
