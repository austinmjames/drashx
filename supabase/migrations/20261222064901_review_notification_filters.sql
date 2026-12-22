-- #41 dependent Review filters. The current project remains mandatory;
-- filter status/author before typed keyset pagination. Default disabled.
begin;
create table private.review_filter_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.review_filter_controls(singleton,enabled) values(true,false);
alter table private.review_filter_controls enable row level security;
revoke all on private.review_filter_controls from public,anon,authenticated,service_role;
create function private.review_filters_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select private.reply_threads_enabled() and coalesce((select enabled from private.review_filter_controls where singleton),false) $$;
revoke all on function private.review_filters_enabled() from public,anon,authenticated,service_role;
grant execute on function private.review_filters_enabled() to authenticated;
create function public.review_filter_capability() returns boolean
language sql stable security invoker set search_path=''
as $$ select auth.uid() is not null and private.review_filters_enabled() $$;
revoke all on function public.review_filter_capability() from public,anon,authenticated,service_role;
grant execute on function public.review_filter_capability() to authenticated;

-- Own-commentary history includes resolved replies even when they were not
-- mentions or nested replies. The activity tab stays scoped to direct replies
-- and selected mentions. Unresolved activity is commentary-only; article
-- notes do not have resolution state. Badge calculations are unchanged.
create function private.review_filtered_candidates(p_mode text,p_status text,p_project bigint,p_author uuid)
returns table(source_kind text,reply_id bigint,project_id bigint,created_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,reply_author_id uuid)
language sql stable security invoker set search_path=''
as $$
 with existing as (
  select x.* from private.review_activity_candidates(p_project) x
  where p_mode='activity' and (x.mentioned or x.direct_reply)
 )
 select 'commentary'::text,d.id,c.project_id,d.created_at,
  case when rr.read_at>=coalesce(d.edited_at,d.created_at) then rr.read_at end,
  c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is null,
  d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)),
  exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id),d.author_id
 from public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
 left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=auth.uid()
 where private.review_filters_enabled() and p_mode='unresolved' and p_status in ('all','unresolved')
  and p_project is not null and c.project_id=p_project and private.can_read(p_project)
  and c.author_id=auth.uid() and d.author_id<>auth.uid() and not private.interaction_blocked(d.author_id)
  and (p_author is null or d.author_id=p_author) and (p_status='all' or d.resolved_at is null)
 union all
 select x.source_kind,x.reply_id,x.project_id,x.created_at,x.read_at,x.unresolved_on_mine,x.mentioned,x.direct_reply,d.author_id
 from existing x join public.project_commentary_discussions d on x.source_kind='commentary' and d.id=x.reply_id
 where private.review_filters_enabled() and p_project is not null and p_status in ('all','unresolved')
  and (p_author is null or d.author_id=p_author) and (p_status='all' or d.resolved_at is null)
 union all
 select x.source_kind,x.reply_id,x.project_id,x.created_at,x.read_at,x.unresolved_on_mine,x.mentioned,x.direct_reply,n.author_id
 from existing x join public.chapter_intro_notes n on x.source_kind='article' and n.id=x.reply_id
 where private.review_filters_enabled() and p_project is not null and p_status='all' and (p_author is null or n.author_id=p_author)
 $$;
revoke all on function private.review_filtered_candidates(text,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function private.review_filtered_candidates(text,text,bigint,uuid) to authenticated;

-- Apply predicates and the source-typed cursor before limiting the narrow
-- candidate set; load full presentation fields only for the selected slice.
create function public.review_filtered_page(p_mode text,p_status text,p_project bigint,p_author uuid default null,
 p_before timestamptz default null,p_before_kind text default null,p_before_id bigint default null,p_limit integer default 11)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$
 with selected as materialized (
  select c.* from private.review_filtered_candidates(p_mode,p_status,p_project,p_author) c
  where ((p_before is null and p_before_kind is null and p_before_id is null) or
  (p_before is not null and p_before_kind in ('article','commentary') and p_before_id>0
   and (c.created_at,c.source_kind,c.reply_id)<(p_before,p_before_kind,p_before_id)))
  order by c.created_at desc,c.source_kind desc,c.reply_id desc limit greatest(1,least(coalesce(p_limit,11),51))
 ), result as (
 select x.source_kind,d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,null::bigint,
 left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,d.resolved_at,x.read_at,
 x.unresolved_on_mine,x.mentioned,x.direct_reply,private.project_post_access(c.project_id,c.author_id,'resolve_replies')
 from selected x join public.project_commentary_discussions d on x.source_kind='commentary' and d.id=x.reply_id
 join public.commentaries c on c.id=d.commentary_id join public.projects p on p.id=c.project_id
 join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
 union all
 select x.source_kind,n.id,a.project_id,p.slug,p.title,null::text,null::text,null::integer,null::integer,null::bigint,a.id,
 left(coalesce(nullif(btrim(a.title),''),'Untitled article'),120),n.author_id,left(n.body,320),n.created_at,null::timestamptz,x.read_at,
 false,x.mentioned,x.direct_reply,false
 from selected x join public.chapter_intro_notes n on x.source_kind='article' and n.id=x.reply_id
 join public.chapter_intro_articles a on a.id=n.article_id join public.projects p on p.id=a.project_id
 )
 select * from result order by 15 desc,1 desc,2 desc
 $$;
revoke all on function public.review_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer) from public,anon,authenticated,service_role;
grant execute on function public.review_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer) to authenticated;

-- Candidate authors come from every eligible row in the selected tab,
-- independent of active status/page/author. No account email/private name.
create function public.review_filtered_authors(p_mode text,p_project bigint)
returns table(user_id uuid,label text)
language sql stable security invoker set search_path=''
as $$
 with authors as (select distinct c.reply_author_id from private.review_filtered_candidates(p_mode,'all',p_project,null) c where c.reply_author_id is not null)
 select a.reply_author_id,coalesce(m.label,'Collaborator · '||right(replace(a.reply_author_id::text,'-',''),8))
 from authors a left join private.review_mention_candidates(p_project) m on m.user_id=a.reply_author_id
 order by 2,1
 $$;
revoke all on function public.review_filtered_authors(text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.review_filtered_authors(text,bigint) to authenticated;

-- An exact open verifies that the target is still in this caller's filtered
-- set and marks only the corresponding source-typed receipt. This also
-- enables historical resolved own-commentary rows, formerly absent from
-- the activity candidate set.
create function public.open_review_filtered_reply(p_mode text,p_status text,p_project bigint,p_author uuid,p_kind text,p_reply bigint)
returns table(source_kind text,reply_id bigint,project_slug text,book_slug text,chapter_number integer,verse_number integer,
 commentary_id bigint,article_id bigint)
language plpgsql security invoker set search_path=''
as $$ declare eligible record; begin
 if p_project is null or p_kind not in ('commentary','article') or not private.review_filters_enabled() then return; end if;
 select c.* into eligible from private.review_filtered_candidates(p_mode,p_status,p_project,p_author) c
 where c.source_kind=p_kind and c.reply_id=p_reply;
 if not found then return; end if;
 if p_kind='commentary' then
   if not public.mark_review_reply_read(p_reply) then return; end if;
   return query select 'commentary'::text,d.id,p.slug,b.slug,ch.number,v.number,c.id,null::bigint
   from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
   join public.projects p on p.id=c.project_id join public.verses v on v.id=c.verse_id
   join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
   where d.id=p_reply and c.project_id=p_project;
 else
   insert into private.article_activity_receipts(user_id,reply_id) values(auth.uid(),p_reply)
   on conflict on constraint article_activity_receipts_pkey do update set read_at=now();
   return query select 'article'::text,n.id,p.slug,null::text,null::integer,null::integer,null::bigint,a.id
   from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
   join public.projects p on p.id=a.project_id where n.id=p_reply and a.project_id=p_project;
 end if;
end $$;
revoke all on function public.open_review_filtered_reply(text,text,bigint,uuid,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.open_review_filtered_reply(text,text,bigint,uuid,text,bigint) to authenticated;
commit;
