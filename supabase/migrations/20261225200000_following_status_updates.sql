-- #657: current public status updates from existing followers.
-- Off until review. No backfill, profile edits, public exposure or fanout.
begin;
set local lock_timeout='2s';
create table private.following_status_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.following_status_controls default values;
-- Record the actual instant a future follow is inserted, not the potentially
-- much earlier transaction start. Existing graph timestamps are unchanged.
alter table private.user_follows alter column created_at set default clock_timestamp();
-- Keep just the latest status event for an author. Do not retain the text.
-- Replacing an event also deletes its obsolete read receipts.
create table private.following_status_events(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null unique references auth.users(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp()
);
create index following_status_events_page_idx on private.following_status_events(created_at desc,id desc);
create table private.following_status_reads(
 event_id uuid not null references private.following_status_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz not null default clock_timestamp(),
 primary key(event_id,user_id)
);
create index following_status_reads_user_idx on private.following_status_reads(user_id,event_id);
alter table private.following_status_controls enable row level security;
alter table private.following_status_events enable row level security;
alter table private.following_status_reads enable row level security;
revoke all on private.following_status_controls,private.following_status_events,private.following_status_reads from public,anon,authenticated,service_role;

create function private.following_status_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select private.follow_creation_enabled() and coalesce((select enabled from private.following_status_controls where singleton),false)
$$;
-- Public, discoverable, explicitly visible status only. Unlisted profiles are
-- never surfaced in a feed. Read/open also re-check the current row and legal
-- acceptance; receipt existence is not itself authorization.
create function private.following_status_public(d public.public_profile_drafts) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(d.published and d.search_discoverable and d.show_status_public
  and d.publication_consent_at is not null and d.handle ~ '^[a-z][a-z0-9-]{2,29}$'
  and char_length(btrim(d.status)) between 1 and 160
  and private.publication_actor_eligible(d.user_id)
  and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id
    and a.slug='privacy' and a.version=d.publication_privacy_version),false)
$$;

create function private.record_following_status() returns trigger
language plpgsql security definer set search_path='' as $$
declare changed boolean;
begin
 if tg_op='DELETE' then
  delete from private.following_status_events where author_id=old.user_id;
  return old;
 end if;
 -- Clearing, hiding, making unlisted/private or an ineligible status revokes
 -- the event permanently. Re-enabling visibility of unchanged text doesn't
 -- recreate it, and a duplicate save cannot make another notification.
 if not private.following_status_enabled() or not private.following_status_public(new) then
  delete from private.following_status_events where author_id=new.user_id;
  return new;
 end if;
 changed:=case when tg_op='INSERT' then true else btrim(new.status) is distinct from btrim(old.status) end;
 -- Only the author saving their own new status creates an event. A trusted
 -- import or maintenance operation cannot publish a status to followers.
 if changed then
  delete from private.following_status_events where author_id=new.user_id;
  if auth.uid()=new.user_id and public.has_current_legal_acceptance(new.user_id) then
   insert into private.following_status_events(author_id) values(new.user_id);
  end if;
 end if;
 return new;
end $$;
create trigger record_following_status after insert or update or delete on public.public_profile_drafts
 for each row execute function private.record_following_status();

create function private.my_visible_following_status_events()
returns table(id uuid,handle text,name text,status text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,d.handle,coalesce(nullif(btrim(d.public_name),''),'@'||d.handle),d.status,e.created_at,r.read_at
 from private.user_follows f
 join private.following_status_events e on e.author_id=f.followed_id and e.created_at>f.created_at
 join public.public_profile_drafts d on d.user_id=e.author_id
 left join private.following_status_reads r on r.event_id=e.id and r.user_id=auth.uid()
 where f.follower_id=auth.uid() and e.author_id<>auth.uid()
  and private.following_status_enabled() and private.community_actor_allowed()
  and private.following_status_public(d) and not private.interaction_blocked(e.author_id)
$$;

-- Backwards-compatible project summary. Old builds and old QA retain their
-- exact project-only "enabled"/"unread"; following counts are distinct.
create or replace function public.project_community_activity_summary() returns jsonb
language sql stable security definer set search_path='' as $$
 select (case when private.project_discussion_enabled() and private.community_actor_allowed()
 then jsonb_build_object('enabled',true,'unread',(select count(*) from private.my_visible_community_events() where read_at is null))
 else jsonb_build_object('enabled',false,'unread',0) end)
 || (case when private.following_status_enabled() and private.community_actor_allowed()
 then jsonb_build_object('following_enabled',true,'following_unread',(select count(*) from private.my_visible_following_status_events() where read_at is null))
 else '{}'::jsonb end)
$$;
create function public.my_following_status_notifications(p_before timestamptz,p_before_id uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.following_status_enabled() or not private.community_actor_allowed()
  or p_limit is null or p_limit not between 1 and 50 or (p_before is null)<>(p_before_id is null) then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) into result from (
  select * from private.my_visible_following_status_events() e where p_before is null or (e.created_at,e.id)<(p_before,p_before_id)
  order by e.created_at desc,e.id desc limit p_limit+1
 )q;
 return jsonb_build_object('items',result,'unread',(select count(*) from private.my_visible_following_status_events() where read_at is null));
end $$;
create function public.open_following_status_notification(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare event record;
begin
 if p_id is null or auth.uid() is null then return null;end if;
 -- The receipt is not authorization, even for a previously opened ID.
 select * into event from private.my_visible_following_status_events() where id=p_id;
 if not found then return null;end if;
 -- If the current status is concurrently replaced, its event is gone; do not
 -- persist a stale receipt or redirect using a vanished event.
 begin
  insert into private.following_status_reads(event_id,user_id) values(event.id,auth.uid()) on conflict do nothing;
 exception when foreign_key_violation then return null;
 end;
 return jsonb_build_object('handle',event.handle);
end $$;
revoke all on function private.following_status_enabled(),private.following_status_public(public.public_profile_drafts),
 private.record_following_status(),private.my_visible_following_status_events(),public.project_community_activity_summary(),
 public.my_following_status_notifications(timestamptz,uuid,integer),public.open_following_status_notification(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.project_community_activity_summary(),public.my_following_status_notifications(timestamptz,uuid,integer),
 public.open_following_status_notification(uuid) to authenticated;
commit;
