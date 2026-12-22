-- #413 additive, reversible application rollout gate. Feature remains disabled
-- in the database and the application until independently reviewed and approved.
begin;
create table private.reply_thread_controls (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.reply_thread_controls(singleton,enabled) values(true,false);
alter table private.reply_thread_controls enable row level security;
revoke all on private.reply_thread_controls from public,anon,authenticated,service_role;
create function private.reply_threads_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.reply_thread_controls where singleton),false) $$;
revoke all on function private.reply_threads_enabled() from public,anon;
grant execute on function private.reply_threads_enabled() to authenticated,service_role;
create function public.reply_thread_capability() returns boolean
language sql stable security invoker set search_path=''
as $$ select auth.uid() is not null and private.reply_threads_enabled() $$;
revoke all on function public.reply_thread_capability() from public,anon;
grant execute on function public.reply_thread_capability() to authenticated;

alter table public.project_commentary_discussions
  add column reply_to_id bigint,
  add column thread_root_id bigint,
  add constraint commentary_reply_thread_shape check (
    (reply_to_id is null and thread_root_id is null) or
    (reply_to_id is not null and thread_root_id is not null and reply_to_id>0
      and thread_root_id>0 and reply_to_id<>id and thread_root_id<>id)
  );

-- No cascading self references: when a reply is deleted by its authorized
-- author, structural IDs remain on descendants for neutral tombstones.
-- New links must nonetheless point to an existing visible same-note reply.
create function private.guard_commentary_reply_thread() returns trigger
language plpgsql security invoker set search_path=''
as $$
declare parent record;
begin
  if tg_op='UPDATE' then
    if new.reply_to_id is distinct from old.reply_to_id
        or new.thread_root_id is distinct from old.thread_root_id
        or new.commentary_id is distinct from old.commentary_id
        or new.author_id is distinct from old.author_id
        or new.id is distinct from old.id then
      raise exception 'Reply thread identity cannot be changed' using errcode='42501';
    end if;
    return new;
  end if;
  if new.thread_root_id is not null then
    raise exception 'Thread root is derived from the immediate parent' using errcode='22023';
  end if;
  if new.reply_to_id is null then return new; end if;
  if not private.reply_threads_enabled() then raise exception 'Nested replies are not enabled' using errcode='55000'; end if;
  if new.reply_to_id=new.id then raise exception 'A reply cannot target itself' using errcode='22023'; end if;
  select d.id,d.thread_root_id into parent
  from public.project_commentary_discussions d
  where d.id=new.reply_to_id and d.commentary_id=new.commentary_id;
  if not found then
    raise exception 'Reply target is unavailable in this discussion' using errcode='22023';
  end if;
  new.thread_root_id:=coalesce(parent.thread_root_id,parent.id);
  return new;
end $$;
revoke all on function private.guard_commentary_reply_thread() from public,anon,authenticated;
create trigger discussion_thread_identity_guard
before insert or update on public.project_commentary_discussions
for each row execute function private.guard_commentary_reply_thread();

-- Existing RLS continues to govern authorship, project membership, read,
-- edit, resolve and delete. Client can supply the immediate parent only.
grant insert(reply_to_id) on public.project_commentary_discussions to authenticated;
create index discussion_thread_root_order_idx on public.project_commentary_discussions
  (commentary_id,thread_root_id,created_at,id) where thread_root_id is not null;

alter table public.chapter_intro_notes add column thread_root_id bigint;

-- The historical UI allowed only a root as parent, but the original table
-- allowed deeper same-article inserts through the API. Backfill every valid
-- historical chain; abort on an orphan/cycle rather than re-parenting content.
with recursive ancestry as (
  select n.id,n.article_id,n.id as root_id
  from public.chapter_intro_notes n where n.parent_id is null
  union all
  select n.id,n.article_id,a.root_id from public.chapter_intro_notes n
  join ancestry a on a.article_id=n.article_id and a.id=n.parent_id
)
update public.chapter_intro_notes n set thread_root_id=a.root_id
from ancestry a where a.id=n.id and a.article_id=n.article_id and n.parent_id is not null;
do $$ begin
  if exists(select 1 from public.chapter_intro_notes where parent_id is not null and thread_root_id is null) then
    raise exception 'Article discussion ancestry requires review before migration' using errcode='22023';
  end if;
end $$;

-- Original note-level FK cascade is incompatible with preserving another
-- person's descendants. Keep the article-level FK cascade and enforce local
-- parent validity on insertion. No new delete/update client permissions.
alter table public.chapter_intro_notes
  drop constraint chapter_intro_notes_article_id_parent_id_fkey,
  add constraint article_reply_thread_shape check(
    (parent_id is null and thread_root_id is null) or
    (parent_id is not null and thread_root_id is not null and parent_id>0
      and thread_root_id>0 and parent_id<>id and thread_root_id<>id)
  );

create function private.guard_article_reply_thread() returns trigger
language plpgsql security invoker set search_path=''
as $$
declare parent record;
begin
  if tg_op='UPDATE' then
    if new.parent_id is distinct from old.parent_id
      or new.thread_root_id is distinct from old.thread_root_id
      or new.id is distinct from old.id or new.article_id is distinct from old.article_id
      or (new.author_id is distinct from old.author_id and new.author_id is not null) then
      raise exception 'Article reply thread identity cannot be changed' using errcode='42501';
    end if;
    -- Existing auth-user deletion may null the author_id: preserve anonymity.
    return new;
  end if;
  if new.thread_root_id is not null then
    raise exception 'Thread root is derived from the immediate parent' using errcode='22023';
  end if;
  if new.parent_id is null then return new; end if;
  if new.parent_id=new.id then raise exception 'A reply cannot target itself' using errcode='22023'; end if;
  select n.id,n.thread_root_id into parent from public.chapter_intro_notes n
  where n.id=new.parent_id and n.article_id=new.article_id;
  if not found then raise exception 'Reply target is unavailable in this article' using errcode='22023'; end if;
  -- Historical root-level article replies remain available while disabled.
  if parent.thread_root_id is not null and not private.reply_threads_enabled() then raise exception 'Nested replies are not enabled' using errcode='55000'; end if;
  new.thread_root_id:=coalesce(parent.thread_root_id,parent.id);
  return new;
end $$;
revoke all on function private.guard_article_reply_thread() from public,anon,authenticated;
create trigger article_reply_thread_guard before insert or update on public.chapter_intro_notes
for each row execute function private.guard_article_reply_thread();
create index article_reply_thread_root_order_idx on public.chapter_intro_notes
  (article_id,thread_root_id,created_at,id) where thread_root_id is not null;


-- Preserve the immediate recipient even if the original target is deleted.
-- These tables are not exposed to the Data API. Current membership is
-- checked at read time, not merely when the recipient was captured.
create table private.commentary_direct_reply_targets (
  reply_id bigint primary key references public.project_commentary_discussions(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade
);
create table private.article_direct_reply_targets (
  reply_id bigint primary key references public.chapter_intro_notes(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade
);
create index commentary_direct_recipient_idx on private.commentary_direct_reply_targets(recipient_id,reply_id);
create index article_direct_recipient_idx on private.article_direct_reply_targets(recipient_id,reply_id);
alter table private.commentary_direct_reply_targets enable row level security;
alter table private.article_direct_reply_targets enable row level security;
revoke all on private.commentary_direct_reply_targets,private.article_direct_reply_targets from public,anon,authenticated;
grant select on private.commentary_direct_reply_targets,private.article_direct_reply_targets to authenticated;
create policy commentary_direct_own on private.commentary_direct_reply_targets for select to authenticated using(
  recipient_id=(select auth.uid()) and exists(
    select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
    where d.id=reply_id and private.can_read(c.project_id)
      and exists(select 1 from public.project_members m where m.project_id=c.project_id and m.user_id=auth.uid())
  )
);
create policy article_direct_own on private.article_direct_reply_targets for select to authenticated using(
  recipient_id=(select auth.uid()) and exists(
    select 1 from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
    where n.id=reply_id and private.can_read(a.project_id)
      and exists(select 1 from public.project_members m where m.project_id=a.project_id and m.user_id=auth.uid())
  )
);

-- Write only through private trigger functions. The prior invoker thread
-- guard derives and validates the parent/root. Recheck actual name-free
-- identity, membership, same discussion and self-notification exclusion.
create function private.capture_commentary_direct_reply() returns trigger
language plpgsql security definer set search_path=''
as $$ declare target uuid; begin
 if not private.reply_threads_enabled() or new.reply_to_id is null or auth.uid() is null or new.author_id<>auth.uid() then return new; end if;
 select parent.author_id into target
 from public.project_commentary_discussions parent
 join public.commentaries c on c.id=parent.commentary_id
 join public.project_members m on m.project_id=c.project_id and m.user_id=parent.author_id
 where parent.id=new.reply_to_id and parent.commentary_id=new.commentary_id
   and parent.author_id<>new.author_id and private.has_project_permission(c.project_id,'add_replies');
 if target is not null then insert into private.commentary_direct_reply_targets values(new.id,target) on conflict do nothing; end if;
 return new;
end $$;
create function private.capture_article_direct_reply() returns trigger
language plpgsql security definer set search_path=''
as $$ declare target uuid; begin
 if not private.reply_threads_enabled() or new.parent_id is null or auth.uid() is null or new.author_id is distinct from auth.uid() then return new; end if;
 select parent.author_id into target
 from public.chapter_intro_notes parent
 join public.chapter_intro_articles a on a.id=parent.article_id
 join public.project_members m on m.project_id=a.project_id and m.user_id=parent.author_id
 where parent.id=new.parent_id and parent.article_id=new.article_id
   and parent.author_id<>new.author_id and private.has_project_permission(a.project_id,'add_replies');
 if target is not null then insert into private.article_direct_reply_targets values(new.id,target) on conflict do nothing; end if;
 return new;
end $$;
revoke all on function private.capture_commentary_direct_reply(),private.capture_article_direct_reply() from public,anon,authenticated;
create trigger commentary_direct_reply_capture after insert on public.project_commentary_discussions
for each row execute function private.capture_commentary_direct_reply();
create trigger article_direct_reply_capture after insert on public.chapter_intro_notes
for each row execute function private.capture_article_direct_reply();

-- Old commentary read receipts remain per user/reply. Extend only their
-- authorization to the captured direct recipient; old list RPCs unchanged.
create or replace function private.review_reply_visible(p_reply bigint) returns boolean
language sql stable security invoker set search_path=''
as $$ select exists(select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
 where d.id=p_reply and private.can_read(c.project_id) and auth.uid() is not null and
 ((c.author_id=auth.uid() and d.author_id<>auth.uid())
  or d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text))
  or exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id and t.recipient_id=auth.uid()))) $$;

create table private.article_activity_receipts(
 user_id uuid not null references auth.users(id) on delete cascade,
 reply_id bigint not null references public.chapter_intro_notes(id) on delete cascade,
 read_at timestamptz not null default now(),primary key(user_id,reply_id)
);
alter table private.article_activity_receipts enable row level security;
revoke all on private.article_activity_receipts from public,anon,authenticated;
grant select,insert(user_id,reply_id),update(read_at) on private.article_activity_receipts to authenticated;
create policy article_receipts_own_read on private.article_activity_receipts for select to authenticated using(
 user_id=(select auth.uid()) and exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id));
create policy article_receipts_own_insert on private.article_activity_receipts for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id));
create policy article_receipts_own_update on private.article_activity_receipts for update to authenticated using(
 user_id=(select auth.uid()) and exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id))
 with check(user_id=(select auth.uid()) and exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id));
create trigger article_activity_receipt_stamp before insert or update on private.article_activity_receipts
for each row execute function private.stamp_review_receipt();

-- One source-typed identity per item, regardless of whether it is on own
-- commentary, an explicit mention, or a direct reply. Counts do not read text.
create function private.review_activity_candidates(p_project bigint)
returns table(source_kind text,reply_id bigint,project_id bigint,created_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean)
language sql stable security invoker set search_path=''
as $$
 with commentary_ids as (
   select r.reply_id from private.personal_review_candidates(p_project) r
   union
   select t.reply_id from private.commentary_direct_reply_targets t
 )
 select 'commentary'::text,d.id,c.project_id,d.created_at,
   case when rr.read_at>=coalesce(d.edited_at,d.created_at) then rr.read_at end,
   c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is null,
   d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)),
   exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id)
 from commentary_ids x join public.project_commentary_discussions d on d.id=x.reply_id
 join public.commentaries c on c.id=d.commentary_id
 left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=auth.uid()
 where auth.uid() is not null and private.can_read(c.project_id) and (p_project is null or c.project_id=p_project)
 union all
 select 'article'::text,n.id,a.project_id,n.created_at,rr.read_at,false,false,true
 from private.article_direct_reply_targets t join public.chapter_intro_notes n on n.id=t.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id
 left join private.article_activity_receipts rr on rr.reply_id=n.id and rr.user_id=auth.uid()
 where auth.uid() is not null and private.can_read(a.project_id) and (p_project is null or a.project_id=p_project)
$$;
revoke all on function private.review_activity_candidates(bigint) from public,anon;
grant execute on function private.review_activity_candidates(bigint) to authenticated;

create function private.review_activity_rows(p_project bigint)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$
 select x.source_kind,d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,null::bigint,
 left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,d.resolved_at,x.read_at,
 x.unresolved_on_mine,x.mentioned,x.direct_reply,private.project_post_access(c.project_id,c.author_id,'resolve_replies')
 from private.review_activity_candidates(p_project) x
 join public.project_commentary_discussions d on x.source_kind='commentary' and d.id=x.reply_id
 join public.commentaries c on c.id=d.commentary_id join public.projects p on p.id=c.project_id
 join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
 union all
 select x.source_kind,n.id,a.project_id,p.slug,p.title,null::text,null::text,null::integer,null::integer,null::bigint,a.id,
 left(coalesce(nullif(btrim(a.title),''),'Untitled article'),120),n.author_id,left(n.body,320),n.created_at,null::timestamptz,x.read_at,
 false,false,true,false
 from private.review_activity_candidates(p_project) x
 join public.chapter_intro_notes n on x.source_kind='article' and n.id=x.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id join public.projects p on p.id=a.project_id
$$;
revoke all on function private.review_activity_rows(bigint) from public,anon;
grant execute on function private.review_activity_rows(bigint) to authenticated;

-- Typed keyset cursor avoids collisions between article and commentary IDs.
-- An active project is mandatory; neither open nor list can silently switch.
create function public.review_activity_page(p_mode text,p_project bigint,p_before timestamptz default null,
 p_before_kind text default null,p_before_id bigint default null,p_limit integer default 11)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$ select r.* from private.review_activity_rows(p_project) r
 where private.reply_threads_enabled() and p_project is not null and (p_mode='unresolved' and r.unresolved_on_mine or p_mode='activity' and (r.mentioned or r.direct_reply))
 and ((p_before is null and p_before_kind is null and p_before_id is null) or
  (p_before is not null and p_before_kind in ('article','commentary') and p_before_id>0
   and (r.created_at,r.source_kind,r.reply_id)<(p_before,p_before_kind,p_before_id)))
 order by r.created_at desc,r.source_kind desc,r.reply_id desc limit greatest(1,least(coalesce(p_limit,11),51)) $$;
revoke all on function public.review_activity_page(text,bigint,timestamptz,text,bigint,integer) from public,anon;
grant execute on function public.review_activity_page(text,bigint,timestamptz,text,bigint,integer) to authenticated;

create function public.review_activity_summary(p_project bigint)
returns table(unresolved bigint,activity bigint,unread bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select count(*) filter(where c.unresolved_on_mine),count(*) filter(where c.mentioned or c.direct_reply),
 count(*) filter(where c.read_at is null),
 count(*) filter(where c.unresolved_on_mine or ((c.mentioned or c.direct_reply) and c.read_at is null))
 from private.review_activity_candidates(p_project) c where private.reply_threads_enabled() and p_project is not null $$;
revoke all on function public.review_activity_summary(bigint) from public,anon;
grant execute on function public.review_activity_summary(bigint) to authenticated;

create function public.review_activity_project_attention()
returns table(project_id bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select c.project_id,count(*) filter(where c.unresolved_on_mine or ((c.mentioned or c.direct_reply) and c.read_at is null))
 from private.review_activity_candidates(null) c where private.reply_threads_enabled() group by c.project_id $$;
revoke all on function public.review_activity_project_attention() from public,anon;
grant execute on function public.review_activity_project_attention() to authenticated;

create function public.open_review_activity(p_kind text,p_reply bigint,p_project bigint)
returns table(source_kind text,reply_id bigint,project_slug text,book_slug text,chapter_number integer,verse_number integer,
 commentary_id bigint,article_id bigint)
language plpgsql security invoker set search_path=''
as $$ declare r record; begin
 if not private.reply_threads_enabled() or p_project is null or p_kind not in ('commentary','article') then return; end if;
 select x.* into r from private.review_activity_rows(p_project) x where x.source_kind=p_kind and x.reply_id=p_reply;
 if not found then return; end if;
 if p_kind='commentary' then
   if not public.mark_review_reply_read(p_reply) then return; end if;
 else
   insert into private.article_activity_receipts(user_id,reply_id) values(auth.uid(),p_reply)
   on conflict on constraint article_activity_receipts_pkey do update set read_at=now();
 end if;
 return query select r.source_kind,r.reply_id,r.project_slug,r.book_slug,r.chapter_number,r.verse_number,r.commentary_id,r.article_id;
end $$;
revoke all on function public.open_review_activity(text,bigint,bigint) from public,anon;
grant execute on function public.open_review_activity(text,bigint,bigint) to authenticated;

commit;
