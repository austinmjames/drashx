-- The number of replies needing attention in each project, asked for on every signed-in page (#737).
-- Same replies counted as before. Membership is checked once per project instead of again for every reply,
-- and resolved threads are found together instead of one reply at a time.
create function private.my_project_attention(p_threads boolean)
returns table(project_id bigint,attention bigint)
language sql stable security definer set search_path=''
as $$
 with recursive mine as materialized (
  select m.project_id from public.project_members m where m.user_id=auth.uid()
 ), blocked as materialized (
  select b.blocked_id as id from private.user_blocks b where b.blocker_id=auth.uid()
  union select b.blocker_id from private.user_blocks b where b.blocked_id=auth.uid()
 ), verse_ids as (
  select d.id from public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
   where c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is null
  union
  select d.id from public.project_commentary_discussions d
   where d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)) and d.resolved_at is null
  union
  select t.reply_id from private.commentary_direct_reply_targets t where p_threads and t.recipient_id=auth.uid()
 ), verse_open as materialized (
  select d.id,d.commentary_id,d.reply_to_id,d.thread_root_id,c.project_id
  from verse_ids x join public.project_commentary_discussions d on d.id=x.id
  join public.commentaries c on c.id=d.commentary_id
  left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=auth.uid()
  where d.resolved_at is null and c.project_id in (select m.project_id from mine m) and not exists(select 1 from blocked b where b.id=d.author_id)
   -- An unresolved reply to my note counts even once read. A mention or a direct reply counts until it is read.
   and ((c.author_id=auth.uid() and d.author_id<>auth.uid()) or rr.read_at is null or rr.read_at<coalesce(d.edited_at,d.created_at))
 ), verse_chain(start_id,id,commentary_id,reply_to_id,thread_root_id,resolved) as (
  select o.id,o.id,o.commentary_id,o.reply_to_id,o.thread_root_id,false from verse_open o
  union
  -- The reply above, or the start of the thread when that one is gone.
  select chain.start_id,up.id,up.commentary_id,up.reply_to_id,up.thread_root_id,up.resolved_at is not null
  from verse_chain chain cross join lateral (
   select d.id,d.commentary_id,d.reply_to_id,d.thread_root_id,d.resolved_at from public.project_commentary_discussions d
   where d.commentary_id=chain.commentary_id and d.id in (chain.reply_to_id,chain.thread_root_id)
   order by (d.id=chain.reply_to_id) desc limit 1
  ) up where chain.reply_to_id is not null and not chain.resolved
 ), article_ids as (
  select t.reply_id from private.article_direct_reply_targets t where p_threads and t.recipient_id=auth.uid()
  union
  select t.reply_id from private.article_mention_targets t where p_threads and t.recipient_id=auth.uid()
 ), article_open as materialized (
  select n.id,n.article_id,n.parent_id,n.thread_root_id,a.project_id
  from article_ids x join public.chapter_intro_notes n on n.id=x.reply_id
  join public.chapter_intro_articles a on a.id=n.article_id
  left join private.article_activity_receipts rr on rr.reply_id=n.id and rr.user_id=auth.uid()
  where n.resolved_at is null and rr.read_at is null and a.project_id in (select m.project_id from mine m)
   and not exists(select 1 from blocked b where b.id=n.author_id)
 ), article_chain(start_id,id,article_id,parent_id,thread_root_id,resolved) as (
  select o.id,o.id,o.article_id,o.parent_id,o.thread_root_id,false from article_open o
  union
  select chain.start_id,up.id,up.article_id,up.parent_id,up.thread_root_id,up.resolved_at is not null
  from article_chain chain cross join lateral (
   select n.id,n.article_id,n.parent_id,n.thread_root_id,n.resolved_at from public.chapter_intro_notes n
   where n.article_id=chain.article_id and n.id in (chain.parent_id,chain.thread_root_id)
   order by (n.id=chain.parent_id) desc limit 1
  ) up where chain.parent_id is not null and not chain.resolved
 ), needing as (
  select o.project_id from verse_open o where o.id not in (select v.start_id from verse_chain v where v.resolved)
  union all
  select o.project_id from article_open o where o.id not in (select v.start_id from article_chain v where v.resolved)
 ) select n.project_id,count(*) from needing n group by n.project_id
$$;
revoke all on function private.my_project_attention(boolean) from public,anon,authenticated;
grant execute on function private.my_project_attention(boolean) to authenticated;

create or replace function public.personal_review_project_attention()
returns table(project_id bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select a.project_id,a.attention from private.my_project_attention(false) a $$;
create or replace function public.review_activity_project_attention()
returns table(project_id bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select a.project_id,a.attention from private.my_project_attention(true) a where private.reply_threads_enabled() $$;
create or replace function public.review_branch_project_attention()
returns table(project_id bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select a.project_id,a.attention from private.my_project_attention(true) a where private.reply_branches_enabled() $$;
