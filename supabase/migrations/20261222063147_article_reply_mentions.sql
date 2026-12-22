-- #413 article reply mention targets are independently discoverable only after
-- this additive migration. A separate owner-only article mention control
-- defaults false even on an installation that enabled nested replies earlier.
begin;
alter table private.reply_thread_controls add column article_mentions_enabled boolean not null default false;
create function private.article_mentions_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select coalesce((select enabled and article_mentions_enabled from private.reply_thread_controls where singleton),false) $$;
revoke all on function private.article_mentions_enabled() from public,anon;
grant execute on function private.article_mentions_enabled() to authenticated,service_role;

create function public.article_mention_capability() returns boolean
language sql stable security invoker set search_path=''
as $$ select auth.uid() is not null and private.article_mentions_enabled() $$;
revoke all on function public.article_mention_capability() from public,anon;
grant execute on function public.article_mention_capability() to authenticated;

alter table public.chapter_intro_notes add column mention_targets jsonb not null default '[]'::jsonb,
 add constraint article_reply_mention_shape check (jsonb_typeof(mention_targets)='array' and jsonb_array_length(mention_targets)<=5);
grant insert(mention_targets) on public.chapter_intro_notes to authenticated;

create table private.article_mention_targets(
 reply_id bigint not null references public.chapter_intro_notes(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 primary key(reply_id,recipient_id)
);
create index article_mention_recipient_idx on private.article_mention_targets(recipient_id,reply_id);
alter table private.article_mention_targets enable row level security;
revoke all on private.article_mention_targets from public,anon,authenticated,service_role;
grant select on private.article_mention_targets to authenticated;
create policy article_mentions_own on private.article_mention_targets for select to authenticated using(
 recipient_id=(select auth.uid()) and exists(
  select 1 from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
  where n.id=reply_id and private.can_read(a.project_id)
    and exists(select 1 from public.project_members m where m.project_id=a.project_id and m.user_id=auth.uid())
 )
);

-- Only selected stable member identities are accepted, not text matching an
-- arbitrary handle. Validate before capturing via the private write trigger.
create function private.guard_article_reply_mentions() returns trigger
language plpgsql security invoker set search_path=''
as $$ declare parent_project bigint; target jsonb; recipient uuid; mention_label text; recipients uuid[]:='{}'; begin
 if jsonb_typeof(new.mention_targets) is distinct from 'array' or jsonb_array_length(new.mention_targets)>5 then
   raise exception 'Choose up to five project members' using errcode='22023';
 end if;
 if jsonb_array_length(new.mention_targets)=0 then return new; end if;
 if not private.article_mentions_enabled() then raise exception 'Article mentions are not enabled' using errcode='55000'; end if;
 if new.parent_id is null then raise exception 'Choose a reply target' using errcode='22023'; end if;
 select a.project_id into parent_project from public.chapter_intro_articles a where a.id=new.article_id;
 if auth.uid() is null or new.author_id is distinct from auth.uid() or parent_project is null or
    not private.has_project_permission(parent_project,'add_replies') then
   raise exception 'Cannot mention project members' using errcode='42501';
 end if;
 for target in select value from jsonb_array_elements(new.mention_targets) loop
   if jsonb_typeof(target) is distinct from 'object' or target - array['user_id','label'] <> '{}'::jsonb or
     coalesce(target->>'user_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
     raise exception 'Invalid mention target' using errcode='22023';
   end if;
   recipient:=(target->>'user_id')::uuid; mention_label:=target->>'label';
   if recipient=new.author_id or recipient=any(recipients) or mention_label is null or
      char_length(mention_label) not between 2 and 80 or left(mention_label,1)<>'@' or mention_label ~ '[[:cntrl:]]' or
      position(mention_label in new.body)=0 or not exists(
       select 1 from private.review_mention_candidates(parent_project) c where c.user_id=recipient and c.label=mention_label
      ) then raise exception 'Choose an active project mention identity' using errcode='22023'; end if;
   recipients:=array_append(recipients,recipient);
 end loop;
 return new;
end $$;
revoke all on function private.guard_article_reply_mentions() from public,anon,authenticated,service_role;
create trigger article_reply_mentions_guard before insert on public.chapter_intro_notes
for each row execute function private.guard_article_reply_mentions();

create function private.capture_article_reply_mentions() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if jsonb_array_length(new.mention_targets)=0 or not private.article_mentions_enabled() or
    auth.uid() is null or new.author_id is distinct from auth.uid() or new.parent_id is null then return new; end if;
 insert into private.article_mention_targets(reply_id,recipient_id)
 select new.id,m.user_id from jsonb_array_elements(new.mention_targets) t
 join public.chapter_intro_articles a on a.id=new.article_id
 join public.project_members m on m.project_id=a.project_id and m.user_id=(t->>'user_id')::uuid
 where m.user_id<>new.author_id and private.has_project_permission(a.project_id,'add_replies')
 on conflict do nothing;
 return new;
end $$;
revoke all on function private.capture_article_reply_mentions() from public,anon,authenticated,service_role;
create trigger article_reply_mentions_capture after insert on public.chapter_intro_notes
for each row execute function private.capture_article_reply_mentions();

-- Existing receipt rows survive, with mention-only access added. Both
-- paths remain RLS-filtered, including current membership.
drop policy article_receipts_own_read on private.article_activity_receipts;
drop policy article_receipts_own_insert on private.article_activity_receipts;
drop policy article_receipts_own_update on private.article_activity_receipts;
create policy article_receipts_own_read on private.article_activity_receipts for select to authenticated using(
 user_id=(select auth.uid()) and (exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id) or exists(select 1 from private.article_mention_targets t where t.reply_id=article_activity_receipts.reply_id)));
create policy article_receipts_own_insert on private.article_activity_receipts for insert to authenticated with check(
 user_id=(select auth.uid()) and (exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id) or exists(select 1 from private.article_mention_targets t where t.reply_id=article_activity_receipts.reply_id)));
create policy article_receipts_own_update on private.article_activity_receipts for update to authenticated using(
 user_id=(select auth.uid()) and (exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id) or exists(select 1 from private.article_mention_targets t where t.reply_id=article_activity_receipts.reply_id)))
 with check(user_id=(select auth.uid()) and (exists(select 1 from private.article_direct_reply_targets t where t.reply_id=article_activity_receipts.reply_id) or exists(select 1 from private.article_mention_targets t where t.reply_id=article_activity_receipts.reply_id)));

create or replace function private.review_activity_candidates(p_project bigint)
returns table(source_kind text,reply_id bigint,project_id bigint,created_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean)
language sql stable security invoker set search_path=''
as $$
 with article_ids as (
   select t.reply_id from private.article_direct_reply_targets t
   union
   select t.reply_id from private.article_mention_targets t
 ), commentary_ids as (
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
 select 'article'::text,n.id,a.project_id,n.created_at,rr.read_at,false,
   exists(select 1 from private.article_mention_targets mt where mt.reply_id=n.id),
   exists(select 1 from private.article_direct_reply_targets dt where dt.reply_id=n.id)
 from article_ids t join public.chapter_intro_notes n on n.id=t.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id
 left join private.article_activity_receipts rr on rr.reply_id=n.id and rr.user_id=auth.uid()
 where auth.uid() is not null and private.can_read(a.project_id) and (p_project is null or a.project_id=p_project)
$$;
revoke all on function private.review_activity_candidates(bigint) from public,anon;
grant execute on function private.review_activity_candidates(bigint) to authenticated;

create or replace function private.review_activity_rows(p_project bigint)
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
 false,x.mentioned,x.direct_reply,false
 from private.review_activity_candidates(p_project) x
 join public.chapter_intro_notes n on x.source_kind='article' and n.id=x.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id join public.projects p on p.id=a.project_id
$$;
revoke all on function private.review_activity_rows(bigint) from public,anon;
grant execute on function private.review_activity_rows(bigint) to authenticated;

-- Typed keyset cursor avoids collisions between article and commentary IDs.
-- An active project is mandatory; neither open nor list can silently switch.
commit;
