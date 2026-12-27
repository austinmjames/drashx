-- #657 Draft: followed profile status notifications; disabled until new app reviewed.
-- One current event per author. No historical status text is stored, no backfill.
begin;
create table private.followed_status_notification_control (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into private.followed_status_notification_control(singleton,enabled) values(true,false);
create table private.followed_status_events (
  id uuid primary key default gen_random_uuid(),
  author_id uuid unique not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  legal_acceptance_id uuid not null references public.legal_acceptances(id) on delete cascade,
  legal_accepted_at timestamptz not null
);
-- Snapshot only follows visible to this status-save transaction. Exact follow timestamp is checked again at read.
create table private.followed_status_audience (
  event_id uuid not null references private.followed_status_events(id) on delete cascade,
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_at timestamptz not null,
  primary key(event_id,follower_id)
);
create index followed_status_audience_follower_idx on private.followed_status_audience(follower_id,event_id);
create table private.followed_status_receipts (
  event_id uuid not null references private.followed_status_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(event_id,user_id)
);
create index followed_status_receipts_user_idx on private.followed_status_receipts(user_id,event_id);
alter table private.followed_status_notification_control enable row level security;
alter table private.followed_status_events enable row level security;
alter table private.followed_status_audience enable row level security;
alter table private.followed_status_receipts enable row level security;
revoke all on private.followed_status_notification_control,private.followed_status_events,private.followed_status_audience,private.followed_status_receipts from public,anon,authenticated;

create function private.followed_status_notifications_enabled() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select enabled from private.followed_status_notification_control where singleton),false)
$$;
revoke all on function private.followed_status_notifications_enabled() from public,anon,authenticated;
grant execute on function private.followed_status_notifications_enabled() to authenticated;

create function private.record_followed_status_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare consent record; event uuid;
begin
  -- A private/unlisted/hidden/empty status invalidates its previous event and associated receipts.
  if not coalesce(new.published and new.search_discoverable and new.show_status_public
      and new.publication_consent_at is not null and nullif(btrim(new.status),'') is not null,false) then
    delete from private.followed_status_events e where e.author_id=new.user_id;
    return new;
  end if;
  -- No status change: never emit an event on a name, bio, visibility, consent or other profile edit.
  if new.status is not distinct from old.status then
    if new.publication_privacy_version is distinct from old.publication_privacy_version
       or old.published is not true or old.search_discoverable is not true or old.show_status_public is not true then
      delete from private.followed_status_events e where e.author_id=new.user_id;
    end if;
    return new;
  end if;
  delete from private.followed_status_events e where e.author_id=new.user_id;
  if auth.uid() is distinct from new.user_id or not private.followed_status_notifications_enabled() then return new;end if;
  select a.id,a.accepted_at into consent from public.legal_acceptances a
    where a.user_id=new.user_id and a.slug='privacy' and a.version=new.publication_privacy_version
    order by a.accepted_at desc,a.id limit 1;
  if found then
    insert into private.followed_status_events(author_id,legal_acceptance_id,legal_accepted_at)
      values(new.user_id,consent.id,consent.accepted_at) returning id into event;
    insert into private.followed_status_audience(event_id,follower_id,followed_at)
      select event,f.follower_id,f.created_at from private.user_follows f join auth.users u on u.id=f.follower_id
      where f.followed_id=new.user_id and f.follower_id<>new.user_id and not private.interaction_blocked(f.follower_id)
      -- Skip incompatible account-row locks (e.g. deletion) rather than roll back the author's profile save.
      for key share of u skip locked;
  end if;
  return new;
end $$;
revoke all on function private.record_followed_status_event() from public,anon,authenticated;
create trigger record_followed_status_event after update of status,published,search_discoverable,show_status_public,publication_privacy_version,publication_consent_at
  on public.public_profile_drafts for each row execute function private.record_followed_status_event();

-- Do not resurrect an old event on unfollow/re-follow (even same-time writes in one transaction).
create function private.remove_followed_status_audience() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from private.followed_status_audience z using private.followed_status_events e
    where z.event_id=e.id and e.author_id=old.followed_id and z.follower_id=old.follower_id;
  return old;
end $$;
revoke all on function private.remove_followed_status_audience() from public,anon,authenticated;
create trigger remove_followed_status_audience after delete on private.user_follows for each row execute function private.remove_followed_status_audience();

-- This internal definer only returns current, explicitly public status from an active follow created before the event.
-- No stored copied snippet, no historical text or unlisted disclosure, no direct client table access.
create function private.my_followed_status_rows()
returns table(event_id uuid,author_id uuid,public_name text,handle text,snippet text,created_at timestamptz,unread boolean,avatar_look jsonb)
language sql stable security definer set search_path='' as $$
  select e.id,e.author_id,coalesce(nullif(btrim(d.public_name),''),d.handle),d.handle,left(d.status,320),e.created_at,r.read_at is null,
    case when private.custom_avatar_enabled() then d.avatar_look end
  from private.followed_status_audience z join private.followed_status_events e on e.id=z.event_id
  join private.user_follows f on f.followed_id=e.author_id and f.follower_id=z.follower_id and f.created_at=z.followed_at
  join public.public_profile_drafts d on d.user_id=e.author_id
  join public.legal_acceptances a on a.id=e.legal_acceptance_id and a.user_id=e.author_id and a.slug='privacy'
    and a.version=d.publication_privacy_version and a.accepted_at=e.legal_accepted_at
  left join private.followed_status_receipts r on r.event_id=e.id and r.user_id=auth.uid()
  where auth.uid() is not null and z.follower_id=auth.uid() and f.follower_id=auth.uid() and e.author_id<>auth.uid()
    and private.followed_status_notifications_enabled() and d.published and d.search_discoverable and d.show_status_public
    and d.publication_consent_at is not null and nullif(btrim(d.status),'') is not null and nullif(btrim(d.handle),'') is not null
    and not private.interaction_blocked(e.author_id)
$$;
revoke all on function private.my_followed_status_rows() from public,anon;
grant execute on function private.my_followed_status_rows() to authenticated;

-- Authenticated users can only mark their own currently visible notification; return the canonical public handle.
create function private.open_followed_status_notification(p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r record;
begin
  if auth.uid() is null or p_event is null then return null;end if;
  select s.* into r from private.my_followed_status_rows() s where s.event_id=p_event;
  if not found then return null;end if;
  insert into private.followed_status_receipts(event_id,user_id) values(p_event,auth.uid())
    on conflict(event_id,user_id) do update set read_at=now();
  return jsonb_build_object('kind','status','handle',r.handle);
exception when foreign_key_violation then return null;
end $$;
revoke all on function private.open_followed_status_notification(uuid) from public,anon;
grant execute on function private.open_followed_status_notification(uuid) to authenticated;

-- Global navigation reads this passive unread count separately, not in project-specific attention.
create function public.my_followed_status_unread_count() returns bigint
language sql stable set search_path='' as $$
 select count(*) from private.my_followed_status_rows() s where s.unread
$$;
revoke all on function public.my_followed_status_unread_count() from public,anon;
grant execute on function public.my_followed_status_unread_count() to authenticated;

CREATE OR REPLACE FUNCTION private.my_notification_rows(p_project bigint)
 RETURNS TABLE(key text, kind text, project_id bigint, project_slug text, project_title text, book_slug text, book_title text, chapter_number integer, verse_number integer, commentary_id bigint, article_id bigint, reply_id bigint, item_title text, author_id uuid, snippet text, created_at timestamp with time zone, resolved boolean, unread boolean, mentioned boolean, direct_reply boolean, needs_attention boolean, counts boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with mode as materialized (select private.reply_branches_enabled() as branches,private.reply_threads_enabled() as threads),
 replies as (
  select r.source_kind,r.reply_id,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,r.commentary_id,r.article_id,
   r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at,r.read_at,r.mentioned,r.direct_reply,r.resolved_at is null as needs_attention,
   r.resolved_at is null and (r.unresolved_on_mine or ((r.mentioned or r.direct_reply) and r.read_at is null)) as counts
  from private.review_branch_rows(p_project) r
  where r.resolved_at is null or (r.own_commentary and r.resolved_ancestor_id=r.reply_id)
  union all
  -- An article reply cannot be resolved in this mode, so reading it is enough. One resolved earlier is left out, as with branches on.
  select r.source_kind,r.reply_id,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,r.commentary_id,r.article_id,
   r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at,r.read_at,r.mentioned,r.direct_reply and m.threads,
   r.resolved_at is null and (r.source_kind='commentary' or r.read_at is null),
   r.resolved_at is null and (r.unresolved_on_mine or ((r.mentioned or (r.direct_reply and m.threads)) and r.read_at is null))
  from mode m cross join private.review_activity_rows(p_project) r
  where not m.branches and (r.source_kind='commentary' or r.resolved_at is null) and (m.threads or (r.source_kind='commentary' and (r.unresolved_on_mine or r.mentioned)))
  union all
  -- Resolved replies to the caller's own commentary, which the rows above leave out.
  select 'commentary',d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,null,
   left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,d.resolved_at,null,false,false,false,false
  from mode m cross join public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
  join public.projects p on p.id=c.project_id join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
  where not m.branches and c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is not null and (select s.reply_id from private.commentary_resolution_source(d.id) s)=d.id and (p_project is null or c.project_id=p_project)
   and private.can_read(c.project_id) and not private.interaction_blocked(d.author_id)
   and not exists(select 1 from private.review_activity_candidates(p_project) x where x.source_kind='commentary' and x.reply_id=d.id and (m.threads or x.mentioned))
 )
 select r.source_kind||':'||r.reply_id,r.source_kind,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,
  r.commentary_id,r.article_id,r.reply_id,r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at is not null,r.read_at is null and (r.resolved_at is null or r.counts),
  r.mentioned,r.direct_reply,r.needs_attention,r.counts
 from replies r
 union all
 -- The slug is known only to someone who can already open the project.
 select u.kind||':'||u.id,u.kind,u.project_id,p.slug,u.project_title,null,null,null,null,null,null,null,u.announcement_title,null,null,u.created_at,false,u.read_at is null,
  false,false,false,u.read_at is null
 from private.my_notification_updates(p_project) u left join public.projects p on p.id=u.project_id
 union all
 select 'status:'||s.event_id,'status',null::bigint,null::text,''::text,null::text,null::text,null::integer,null::integer,null::bigint,null::bigint,null::bigint,
  s.public_name,s.author_id,s.snippet,s.created_at,false,s.unread,false,false,false,s.unread
 from private.my_followed_status_rows() s where p_project is null
$function$;

CREATE OR REPLACE FUNCTION public.my_notifications(p_project bigint, p_only bigint, p_attention boolean, p_unread boolean, p_type text, p_author uuid, p_before timestamp with time zone, p_before_key text, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or p_limit is null or p_limit not between 1 and 50 or p_type not in ('reply','mention','update','comment','status')
  or (p_before is null)<>(p_before_key is null) or char_length(p_before_key)>60 then return null;end if;
 with mine as materialized (select * from private.my_notification_rows(p_project)),
 page as (
  select m.* from mine m where (not coalesce(p_attention,false) or m.needs_attention) and (not coalesce(p_unread,false) or m.unread)
   and (p_only is null or m.project_id=p_only) and (p_author is null or m.author_id=p_author)
   and (p_type is null or case p_type when 'mention' then m.mentioned when 'reply' then m.reply_id is not null and (m.direct_reply or not m.mentioned) else m.kind=p_type end)
   and (p_before is null or (m.created_at,m.key collate "C")<(p_before,p_before_key collate "C"))
  order by m.created_at desc,m.key collate "C" desc limit p_limit+1
 )
 select jsonb_build_object(
  'items',(select coalesce(jsonb_agg((to_jsonb(p)-'counts'-'needs_attention') || case when p.kind='status' then jsonb_build_object('avatar_look',s.avatar_look) else '{}'::jsonb end order by p.created_at desc,p.key collate "C" desc),'[]'::jsonb) from page p left join private.my_followed_status_rows() s on p.kind='status' and p.author_id=s.author_id),
  'waiting',(select count(*) from mine m where m.counts),
  'status_enabled',private.followed_status_notifications_enabled(),
  'people',(select coalesce(jsonb_agg(jsonb_build_object('id',a.author_id,'project_id',a.project_id,'public_name',a.public_name) order by a.author_id),'[]'::jsonb)
   from (select m.author_id,min(m.project_id) as project_id,max(m.item_title) filter(where m.kind='status') as public_name from mine m where m.author_id is not null group by m.author_id order by m.author_id limit 200) a),
  'projects',(select coalesce(jsonb_agg(jsonb_build_object('id',a.project_id,'title',a.title) order by a.title,a.project_id),'[]'::jsonb)
   from (select distinct on (m.project_id) m.project_id,m.project_title as title from mine m where m.project_id is not null order by m.project_id,m.reply_id is null,m.created_at desc limit 200) a)) into result;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.open_my_notification(p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r record;
begin
 if auth.uid() is null or p_key is null or char_length(p_key)>60 then return null;end if;
 select * into r from private.my_notification_rows(null) x where x.key=p_key;
 if not found then return null;end if;
 if r.kind='commentary' then
  if not public.mark_review_reply_read(r.reply_id) then return null;end if;
 elsif r.kind='status' then
  return private.open_followed_status_notification(split_part(p_key,':',2)::uuid);
 elsif r.kind='article' then
  insert into private.article_activity_receipts(user_id,reply_id) values(auth.uid(),r.reply_id) on conflict on constraint article_activity_receipts_pkey do update set read_at=now();
 else
  return public.open_project_community_notification(split_part(p_key,':',2)::uuid)||jsonb_build_object('kind',r.kind);
 end if;
 return jsonb_build_object('kind',r.kind,'reply_id',r.reply_id,'project_slug',r.project_slug,'book_slug',r.book_slug,'chapter_number',r.chapter_number,
  'verse_number',r.verse_number,'commentary_id',r.commentary_id,'article_id',r.article_id);
end $function$;

commit;
