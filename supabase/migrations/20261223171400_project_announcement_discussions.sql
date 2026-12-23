-- #461: scoped public announcement discussions and private in-app activity.
-- Default off, independent of already-approved #455 project community.
begin;
create table private.project_discussion_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_discussion_controls default values;
alter table private.project_followers add column followed_at timestamptz not null default clock_timestamp();
create index project_followers_actor_active_idx on private.project_followers(user_id,project_id) where active;
create table private.project_announcement_comments(
 id uuid primary key,announcement_id uuid not null references private.project_announcements(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 revision bigint not null default 1 check(revision>0),active boolean not null default true,
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp()
);
create index project_announcement_comments_post_idx on private.project_announcement_comments(announcement_id,created_at desc,id desc) where active;
create index project_announcement_comments_actor_idx on private.project_announcement_comments(author_id,created_at desc);
create table private.project_announcement_likes(
 announcement_id uuid not null references private.project_announcements(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,active boolean not null default true,
 primary key(announcement_id,user_id)
);
create table private.project_community_events(
 id uuid primary key default gen_random_uuid(),announcement_id uuid not null references private.project_announcements(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('update','comment')),
 comment_id uuid references private.project_announcement_comments(id) on delete cascade,
 active boolean not null default true,created_at timestamptz not null default clock_timestamp(),
 check((kind='update' and comment_id is null) or (kind='comment' and comment_id is not null))
);
create unique index project_community_one_update_event_idx on private.project_community_events(announcement_id) where kind='update';
create unique index project_community_one_comment_event_idx on private.project_community_events(comment_id) where comment_id is not null;
create index project_community_events_page_idx on private.project_community_events(created_at desc,id desc) where active;
create index project_community_events_post_idx on private.project_community_events(announcement_id) where active;
create table private.project_community_event_reads(
 event_id uuid not null references private.project_community_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,read_at timestamptz not null default clock_timestamp(),
 primary key(event_id,user_id)
);
create index project_community_event_reads_user_idx on private.project_community_event_reads(user_id,event_id);
alter table private.project_discussion_controls enable row level security;
alter table private.project_announcement_comments enable row level security;
alter table private.project_announcement_likes enable row level security;
alter table private.project_community_events enable row level security;
alter table private.project_community_event_reads enable row level security;
revoke all on private.project_discussion_controls,private.project_announcement_comments,private.project_announcement_likes,private.project_community_events,private.project_community_event_reads from public,anon,authenticated,service_role;
create function private.project_discussion_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.project_community_enabled() and coalesce((select enabled from private.project_discussion_controls where singleton),false)
$$;
create function private.project_discussion_author_live(p_user uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare suspended boolean;
begin
 if not private.invitation_confirmed_account(p_user) then return false;end if;
 if to_regclass('private.account_suspensions') is null then return true;end if;
 execute 'select exists(select 1 from private.account_suspensions where user_id=$1)' into suspended using p_user;
 return not coalesce(suspended,true);
end $$;
-- Use only the actual publicly consented name/handle. No private collaboration
-- name, email, account ID, avatar draft, or unpublished username is projected.
create function private.project_discussion_public_identity(p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',coalesce(nullif(d.public_name,''),'@'||d.handle),'handle',d.handle)
 from public.public_profile_drafts d where d.user_id=p_user and private.visible_profile_id(d.handle)=p_user
$$;
create function private.project_discussion_post(p_public_id uuid,p_post uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select a.project_id from private.project_announcements a
 where a.id=p_post and a.active and a.project_id=private.community_public_project(p_public_id) and private.project_discussion_enabled()
$$;
create function private.project_discussion_can_write(p_project bigint) returns boolean
language sql stable security definer set search_path='' as $$
 select private.community_actor_allowed() and private.project_discussion_author_live(auth.uid()) and exists(
  select 1 from public.projects p where p.id=p_project and not private.interaction_blocked(p.owner_id))
$$;
create function private.project_discussion_summary(p_post uuid,p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p_post,'like_count',(select count(*) from private.project_announcement_likes l where l.announcement_id=p_post and l.active and not private.interaction_blocked(l.user_id) and private.project_discussion_author_live(l.user_id)),
 'comment_count',(select count(*) from private.project_announcement_comments c where c.announcement_id=p_post and c.active and not private.interaction_blocked(c.author_id) and private.project_discussion_author_live(c.author_id)),
 'liked',exists(select 1 from private.project_announcement_likes l where l.announcement_id=p_post and l.user_id=auth.uid() and l.active),
 'can_interact',private.project_discussion_can_write(p_project))
$$;
create function public.read_project_announcement_discussion_summaries(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(private.project_discussion_summary(a.id,a.project_id) order by a.updated_at desc,a.id),'[]'::jsonb)
 from private.project_announcements a where a.project_id=private.community_public_project(p_public_id) and a.active and private.project_discussion_enabled()
 having private.project_discussion_enabled() and private.community_public_project(p_public_id) is not null
$$;
create function public.read_project_announcement_comments(p_public_id uuid,p_post uuid,p_before timestamptz,p_before_id uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target bigint; result jsonb; can_write boolean;
begin
 target:=private.project_discussion_post(p_public_id,p_post);
 if target is null or p_limit is null or p_limit not between 1 and 25 or (p_before is null)<>(p_before_id is null) then return null;end if;
 can_write:=private.project_discussion_can_write(target);
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) into result from (
  select c.id,c.body,c.created_at,c.updated_at,c.revision,
    coalesce((private.project_discussion_public_identity(c.author_id)->>'name'),'Reader') name,
    private.project_discussion_public_identity(c.author_id)->>'handle' handle,
    exists(select 1 from public.project_members m where m.project_id=target and m.user_id=c.author_id) contributor,
    coalesce(c.author_id=auth.uid(),false) is_mine,
    coalesce(can_write and c.author_id=auth.uid(),false) can_edit,
    coalesce(can_write and (c.author_id=auth.uid() or private.is_project_admin(target)),false) can_delete
  from private.project_announcement_comments c
  where c.announcement_id=p_post and c.active and private.project_discussion_author_live(c.author_id) and not private.interaction_blocked(c.author_id)
   and (p_before is null or (c.created_at,c.id)<(p_before,p_before_id))
  order by c.created_at desc,c.id desc limit p_limit+1
 )q;
 -- Anonymous actor booleans must be false, never nullable.
 return jsonb_build_object('comments',result,'summary',private.project_discussion_summary(p_post,target));
end $$;

-- Same publication->announcement lock order as #455 publish/hide, plus
-- idempotent UUID creation and actor rate-limit lock. Access rechecked after locks.
create function public.set_project_announcement_like(p_public_id uuid,p_post uuid,p_liked boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target bigint;
begin
 if p_liked is null or auth.uid() is null then return null;end if;
 select s.project_id into target from private.project_publications s where s.public_id=p_public_id for share;
 if not found or private.project_discussion_post(p_public_id,p_post) is distinct from target then return null;end if;
 perform 1 from private.project_announcements where id=p_post and project_id=target and active for share;
 if not found then return null;end if;
 if p_liked then
  if not private.project_discussion_can_write(target) then return null;end if;
  insert into private.project_announcement_likes(announcement_id,user_id) values(p_post,auth.uid()) on conflict(announcement_id,user_id) do update set active=true where not private.project_announcement_likes.active;
 else
  delete from private.project_announcement_likes where announcement_id=p_post and user_id=auth.uid();
 end if;
 return private.project_discussion_summary(p_post,target);
end $$;
create function public.set_project_announcement_comment(p_public_id uuid,p_post uuid,p_comment uuid,p_revision bigint,p_mode text,p_body text,p_consent boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare target bigint; caller uuid:=auth.uid(); existing private.project_announcement_comments%rowtype; cleaned text;
begin
 if caller is null or p_comment is null or p_revision is null or p_revision<0 or p_mode is null or p_mode not in ('create','edit','delete') then return false;end if;
 select s.project_id into target from private.project_publications s where s.public_id=p_public_id for share;
 if not found or private.project_discussion_post(p_public_id,p_post) is distinct from target then return false;end if;
 perform 1 from private.project_announcements where id=p_post and project_id=target and active for update;
 if not found then return false;end if;
 if p_mode<>'delete' then
  if not private.project_discussion_can_write(target) or p_consent is not true or p_body is null then return false;end if;
  cleaned:=btrim(p_body);
  if char_length(cleaned) not between 1 and 2000 or regexp_replace(cleaned,E'[\\n\\r\\t]','','g') ~ '[[:cntrl:]]' or cleaned !~ '[^[:space:]]' then return false;end if;
 end if;
 select * into existing from private.project_announcement_comments where id=p_comment for update;
 if p_mode='create' then
  if p_revision<>0 then return false;end if;
  if found then return existing.announcement_id=p_post and existing.author_id=caller and existing.active and existing.body=cleaned;end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:announcement-comment:'||caller,0));
  if (select count(*) from private.project_announcement_comments where author_id=caller and created_at>clock_timestamp()-interval '1 minute')>=6
   or (select count(*) from private.project_announcement_comments where author_id=caller and created_at>clock_timestamp()-interval '1 day')>=100
   or (select count(*) from private.project_announcement_comments where announcement_id=p_post and active)>=1000 then return false;end if;
  insert into private.project_announcement_comments(id,announcement_id,author_id,body) values(p_comment,p_post,caller,cleaned) on conflict do nothing;
  return found;
 end if;
 if not found or existing.announcement_id<>p_post or not existing.active or existing.revision<>p_revision then return false;end if;
 if p_mode='edit' then
  if existing.author_id<>caller then return false;end if;
  update private.project_announcement_comments set body=cleaned,updated_at=clock_timestamp(),revision=revision+1 where id=p_comment;
 else
  if existing.author_id<>caller and (not private.project_discussion_can_write(target) or not private.is_project_admin(target)) then return false;end if;
  update private.project_announcement_comments set active=false,updated_at=clock_timestamp(),revision=revision+1 where id=p_comment;
 end if;
 return found;
end $$;

-- Publication only, never edit/repost history: new announcements get one event.
-- Existing records are not backfilled. Comment creation gets one event, edits
-- never generate another notification; deletion hides the previous event.
create function private.record_project_announcement_update() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.active and private.project_discussion_enabled() and auth.uid() is not null and private.community_actor_allowed() then
  insert into private.project_community_events(announcement_id,actor_id,kind) values(new.id,auth.uid(),'update') on conflict do nothing;
 end if;
 return new;
end $$;
create trigger record_project_announcement_update after insert on private.project_announcements for each row execute function private.record_project_announcement_update();
create function private.record_project_announcement_comment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.active and private.project_discussion_enabled() then
  insert into private.project_community_events(announcement_id,actor_id,kind,comment_id) values(new.announcement_id,new.author_id,'comment',new.id) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger record_project_announcement_comment after insert on private.project_announcement_comments for each row execute function private.record_project_announcement_comment();
create function private.suspend_project_announcement_discussion() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.active and not new.active then
  update private.project_announcement_comments set active=false,revision=revision+1 where announcement_id=new.id and active;
  update private.project_announcement_likes set active=false where announcement_id=new.id and active;
  update private.project_community_events set active=false where announcement_id=new.id and active;
 end if;
 return new;
end $$;
create trigger suspend_project_announcement_discussion after update of active on private.project_announcements for each row execute function private.suspend_project_announcement_discussion();

-- Preserve #455 follow behavior; a follow timestamp changes only for a new
-- follow/re-follow. No retrospective events and no follower identity exposure.
create or replace function public.set_project_following(p_public_id uuid,p_follow boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare target bigint;
begin
 if p_follow is null or auth.uid() is null then return false;end if;
 select s.project_id into target from private.project_publications s where s.public_id=p_public_id for share;
 if not found then return false;end if;
 if not p_follow then
   delete from private.project_followers where project_id=target and user_id=auth.uid();
   return found or coalesce(private.community_public_project(p_public_id)=target,false);
 end if;
 if private.community_public_project(p_public_id) is distinct from target or not private.community_actor_allowed()
  or (private.project_discussion_enabled() and not private.project_discussion_can_write(target)) then return false;end if;
 insert into private.project_followers(project_id,user_id,followed_at) values(target,auth.uid(),clock_timestamp())
 on conflict(project_id,user_id) do update set active=true,followed_at=case when private.project_followers.active then private.project_followers.followed_at else clock_timestamp() end;
 return true;
end $$;

-- Dynamic recipient projection avoids unbounded fanout and rechecks every
-- read/open against current public consent, follow/membership date and blocks.
-- A newly joined member or re-followed project cannot receive old events.
create function private.my_visible_community_events()
returns table(id uuid,kind text,public_id uuid,announcement_id uuid,project_title text,announcement_title text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
 with my_scope as materialized (
  select f.project_id from private.project_followers f where f.user_id=auth.uid() and f.active
  union select m.project_id from public.project_members m where m.user_id=auth.uid()
 )
 select e.id,e.kind,s.public_id,a.id,s.title,a.title,e.created_at,r.read_at
 from my_scope scope join private.project_announcements a on a.project_id=scope.project_id
 join private.project_community_events e on e.announcement_id=a.id
 join private.project_publications s on s.project_id=a.project_id
 join public.projects p on p.id=a.project_id
 left join private.project_community_event_reads r on r.event_id=e.id and r.user_id=auth.uid()
 where private.project_discussion_enabled() and private.community_actor_allowed() and e.active and a.active and s.published
  and s.consented_by=p.owner_id and s.consented_at is not null and e.actor_id<>auth.uid()
  and not private.interaction_blocked(e.actor_id) and not private.interaction_blocked(p.owner_id)
  and (
   (e.kind='update' and exists(select 1 from private.project_followers f where f.project_id=p.id and f.user_id=auth.uid() and f.active and f.followed_at<=e.created_at))
   or (e.kind='comment' and exists(select 1 from public.project_members m where m.project_id=p.id and m.user_id=auth.uid() and m.created_at<=e.created_at)
      and exists(select 1 from private.project_announcement_comments c where c.id=e.comment_id and c.announcement_id=a.id and c.active and private.project_discussion_author_live(c.author_id)))
  )
$$;
create function public.project_community_activity_summary() returns jsonb language sql stable security definer set search_path='' as $$
 select case when private.project_discussion_enabled() and private.community_actor_allowed()
 then jsonb_build_object('enabled',true,'unread',(select count(*) from private.my_visible_community_events() where read_at is null))
 else jsonb_build_object('enabled',false,'unread',0) end
$$;
create function public.my_project_community_notifications(p_before timestamptz,p_before_id uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.project_discussion_enabled() or not private.community_actor_allowed() or p_limit is null or p_limit not between 1 and 50 or (p_before is null)<>(p_before_id is null) then return null;end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) into result from (
  select * from private.my_visible_community_events() e where p_before is null or (e.created_at,e.id)<(p_before,p_before_id)
  order by e.created_at desc,e.id desc limit p_limit+1
 )q;
 return jsonb_build_object('items',result,'unread',(select count(*) from private.my_visible_community_events() where read_at is null));
end $$;
create function public.open_project_community_notification(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare event record;
begin
 if p_id is null or auth.uid() is null then return null;end if;
 select * into event from private.my_visible_community_events() where id=p_id;
 if not found then return null;end if;
 insert into private.project_community_event_reads(event_id,user_id) values(event.id,auth.uid()) on conflict do nothing;
 return jsonb_build_object('public_id',event.public_id,'announcement_id',event.announcement_id);
end $$;

revoke all on function private.project_discussion_enabled(),private.project_discussion_author_live(uuid),private.project_discussion_public_identity(uuid),private.project_discussion_post(uuid,uuid),private.project_discussion_can_write(bigint),private.project_discussion_summary(uuid,bigint),private.record_project_announcement_update(),private.record_project_announcement_comment(),private.suspend_project_announcement_discussion(),private.my_visible_community_events(),public.read_project_announcement_discussion_summaries(uuid),public.read_project_announcement_comments(uuid,uuid,timestamptz,uuid,integer),public.set_project_announcement_like(uuid,uuid,boolean),public.set_project_announcement_comment(uuid,uuid,uuid,bigint,text,text,boolean),public.project_community_activity_summary(),public.my_project_community_notifications(timestamptz,uuid,integer),public.open_project_community_notification(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_project_announcement_discussion_summaries(uuid),public.read_project_announcement_comments(uuid,uuid,timestamptz,uuid,integer) to anon,authenticated;
grant execute on function public.set_project_announcement_like(uuid,uuid,boolean),public.set_project_announcement_comment(uuid,uuid,uuid,bigint,text,text,boolean),public.project_community_activity_summary(),public.my_project_community_notifications(timestamptz,uuid,integer),public.open_project_community_notification(uuid) to authenticated;
commit;
