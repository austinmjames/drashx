-- #449: effective resolution inherits from the highest surviving resolved ancestor.
-- Default-off capability; activate only after protected QA and owner-approved release.
begin;
create table private.reply_branch_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.reply_branch_controls(singleton,enabled) values(true,false);
alter table private.reply_branch_controls enable row level security;
revoke all on private.reply_branch_controls from public,anon,authenticated,service_role;
create function private.reply_branches_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select private.review_filters_enabled() and coalesce((select enabled from private.reply_branch_controls where singleton),false) $$;
revoke all on function private.reply_branches_enabled() from public,anon,authenticated,service_role;
grant execute on function private.reply_branches_enabled() to authenticated;
create function public.reply_branch_capability() returns boolean
language sql stable security invoker set search_path=''
as $$ select auth.uid() is not null and private.reply_branches_enabled() $$;
revoke all on function public.reply_branch_capability() from public,anon,authenticated,service_role;
grant execute on function public.reply_branch_capability() to authenticated;

-- Article discussions previously had no resolution status. Only this column
-- is mutable by the original thread's author (with resolve permission) or a
-- project admin; never expose broader private-note editing permissions.
alter table public.chapter_intro_notes add column resolved_at timestamptz;
create function private.can_resolve_article_branch(p_note bigint) returns boolean
language sql stable security invoker set search_path=''
as $$ select coalesce((select private.project_post_access(a.project_id,r.author_id,'resolve_replies')
 from public.chapter_intro_notes n join public.chapter_intro_articles a on a.id=n.article_id
 left join public.chapter_intro_notes r on r.id=coalesce(n.thread_root_id,n.id) and r.article_id=n.article_id
 where n.id=p_note and private.can_read(a.project_id)),false) $$;
revoke all on function private.can_resolve_article_branch(bigint) from public,anon,authenticated,service_role;
grant execute on function private.can_resolve_article_branch(bigint) to authenticated;
grant update(resolved_at) on public.chapter_intro_notes to authenticated;
create policy article_reply_resolution_update on public.chapter_intro_notes for update to authenticated
 using(private.reply_branches_enabled() and private.can_resolve_article_branch(id))
 with check(private.reply_branches_enabled() and private.can_resolve_article_branch(id));
create function private.stamp_article_reply_resolution() returns trigger
language plpgsql security invoker set search_path=''
as $$ begin
 if not private.reply_branches_enabled() then raise exception 'Resolution is not available' using errcode='42501'; end if;
 if new.resolved_at is not null and old.resolved_at is null then new.resolved_at=statement_timestamp();
 elsif new.resolved_at is not null and old.resolved_at is not null then new.resolved_at=old.resolved_at; end if;
 return new;
end $$;
revoke all on function private.stamp_article_reply_resolution() from public,anon,authenticated,service_role;
create trigger article_reply_resolution_stamp before update of resolved_at on public.chapter_intro_notes for each row execute function private.stamp_article_reply_resolution();

-- A root can remain visible after an intermediary is deleted. When the
-- immediate parent is absent, only a same-discussion surviving root may
-- supply inherited resolution. Missing roots do not invent resolution.
-- These functions run under caller RLS, never a privileged account.
create function private.commentary_resolution_source(p_reply bigint) returns table(reply_id bigint,resolved_at timestamptz)
language sql stable security invoker set search_path=''
as $$
 with recursive ancestry as (
  select d.id,d.commentary_id,d.reply_to_id,d.thread_root_id,d.resolved_at,0 as depth,array[d.id] as path
  from public.project_commentary_discussions d where d.id=p_reply
  union all
  select parent.id,parent.commentary_id,parent.reply_to_id,parent.thread_root_id,parent.resolved_at,chain.depth+1,chain.path||parent.id
  from ancestry chain cross join lateral (
   select d.id,d.commentary_id,d.reply_to_id,d.thread_root_id,d.resolved_at from public.project_commentary_discussions d
   where d.commentary_id=chain.commentary_id and (d.id=chain.reply_to_id or d.id=chain.thread_root_id)
   order by (d.id=chain.reply_to_id) desc limit 1
  ) parent where chain.reply_to_id is not null and not parent.id=any(chain.path)
 ) select a.id,a.resolved_at from ancestry a where a.resolved_at is not null order by a.depth desc limit 1
$$;
revoke all on function private.commentary_resolution_source(bigint) from public,anon,authenticated,service_role;
grant execute on function private.commentary_resolution_source(bigint) to authenticated;
create function private.commentary_effective_resolution(p_reply bigint) returns timestamptz language sql stable security invoker set search_path='' as $$ select resolved_at from private.commentary_resolution_source(p_reply) $$;
revoke all on function private.commentary_effective_resolution(bigint) from public,anon,authenticated,service_role;
grant execute on function private.commentary_effective_resolution(bigint) to authenticated;
create function private.article_resolution_source(p_reply bigint) returns table(reply_id bigint,resolved_at timestamptz)
language sql stable security invoker set search_path=''
as $$
 with recursive ancestry as (
  select n.id,n.article_id,n.parent_id,n.thread_root_id,n.resolved_at,0 as depth,array[n.id] as path
  from public.chapter_intro_notes n where n.id=p_reply
  union all
  select parent.id,parent.article_id,parent.parent_id,parent.thread_root_id,parent.resolved_at,chain.depth+1,chain.path||parent.id
  from ancestry chain cross join lateral (
   select n.id,n.article_id,n.parent_id,n.thread_root_id,n.resolved_at from public.chapter_intro_notes n
   where n.article_id=chain.article_id and (n.id=chain.parent_id or n.id=chain.thread_root_id)
   order by (n.id=chain.parent_id) desc limit 1
  ) parent where chain.parent_id is not null and not parent.id=any(chain.path)
 ) select a.id,a.resolved_at from ancestry a where a.resolved_at is not null order by a.depth desc limit 1
$$;
revoke all on function private.article_resolution_source(bigint) from public,anon,authenticated,service_role;
grant execute on function private.article_resolution_source(bigint) to authenticated;
create function private.article_effective_resolution(p_reply bigint) returns timestamptz language sql stable security invoker set search_path='' as $$ select resolved_at from private.article_resolution_source(p_reply) $$;
revoke all on function private.article_effective_resolution(bigint) from public,anon,authenticated,service_role;
grant execute on function private.article_effective_resolution(bigint) to authenticated;

-- New versioned Review RPCs coexist with #445 and optional #65 history.
-- This keeps an older history migration from overwriting the branch-aware
-- semantics. Only the branch-capable client calls these routes.
create function private.branch_review_history_enabled() returns boolean
language plpgsql stable security invoker set search_path=''
as $$ declare result boolean:=false; begin
 if to_regprocedure('private.review_history_enabled()') is not null then
  execute 'select private.review_history_enabled()' into result;
 end if;
 return coalesce(result,false);
end $$;
revoke all on function private.branch_review_history_enabled() from public,anon,authenticated,service_role;
grant execute on function private.branch_review_history_enabled() to authenticated;

create function private.review_branch_rows(p_project bigint)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean,resolved_ancestor_id bigint,own_commentary boolean)
language sql stable security invoker set search_path=''
as $$
 with commentary_ids as (
  select d.id from public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
   where c.author_id=auth.uid() and d.author_id<>auth.uid() and (p_project is null or c.project_id=p_project)
  union
  select d.id from public.project_commentary_discussions d where d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text))
  union
  select t.reply_id from private.commentary_direct_reply_targets t
 ), article_ids as (
  select t.reply_id from private.article_direct_reply_targets t
  union select t.reply_id from private.article_mention_targets t
 )
 select 'commentary'::text,d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,null::bigint,
 left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,resolution.resolved_at,
 case when rr.read_at>=coalesce(d.edited_at,d.created_at) then rr.read_at end,
 c.author_id=auth.uid() and d.author_id<>auth.uid() and resolution.resolved_at is null,
 d.mention_targets @> jsonb_build_array(jsonb_build_object('user_id',auth.uid()::text)),
 exists(select 1 from private.commentary_direct_reply_targets t where t.reply_id=d.id),
 private.project_post_access(c.project_id,c.author_id,'resolve_replies') and (resolution.reply_id is null or resolution.reply_id=d.id),resolution.reply_id,
 c.author_id=auth.uid() and d.author_id<>auth.uid()
 from commentary_ids x join public.project_commentary_discussions d on d.id=x.id
 join public.commentaries c on c.id=d.commentary_id join public.projects p on p.id=c.project_id
 join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
 left join public.review_reply_receipts rr on rr.reply_id=d.id and rr.user_id=auth.uid()
 left join lateral private.commentary_resolution_source(d.id) resolution on true
 where private.reply_branches_enabled() and auth.uid() is not null and not private.interaction_blocked(d.author_id)
 and private.can_read(c.project_id) and (p_project is null or c.project_id=p_project)
 union all
 select 'article'::text,n.id,a.project_id,p.slug,p.title,null::text,null::text,null::integer,null::integer,null::bigint,a.id,
 left(coalesce(nullif(btrim(a.title),''),'Untitled article'),120),n.author_id,left(n.body,320),n.created_at,resolution.resolved_at,rr.read_at,
 false,exists(select 1 from private.article_mention_targets mt where mt.reply_id=n.id),
 exists(select 1 from private.article_direct_reply_targets dt where dt.reply_id=n.id),
 private.can_resolve_article_branch(n.id) and (resolution.reply_id is null or resolution.reply_id=n.id),resolution.reply_id,false
 from article_ids x join public.chapter_intro_notes n on n.id=x.reply_id join public.chapter_intro_articles a on a.id=n.article_id
 join public.projects p on p.id=a.project_id left join private.article_activity_receipts rr on rr.reply_id=n.id and rr.user_id=auth.uid()
 left join lateral private.article_resolution_source(n.id) resolution on true
 where private.reply_branches_enabled() and auth.uid() is not null and not private.interaction_blocked(n.author_id)
 and private.can_read(a.project_id) and (p_project is null or a.project_id=p_project)
$$;
revoke all on function private.review_branch_rows(bigint) from public,anon,authenticated,service_role;
grant execute on function private.review_branch_rows(bigint) to authenticated;

create function private.review_branch_filtered(p_mode text,p_status text,p_project bigint,p_author uuid)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean,resolved_ancestor_id bigint,own_commentary boolean)
language sql stable security invoker set search_path=''
as $$ select r.* from private.review_branch_rows(p_project) r where p_project is not null
 and (p_author is null or r.reply_author_id=p_author)
 and (
  (p_mode='unresolved' and r.own_commentary and ((p_status='unresolved' and r.resolved_at is null)
    or (p_status='all' and (r.resolved_at is null or r.resolved_ancestor_id=r.reply_id))))
  or (p_mode='activity' and p_status in ('all','unresolved') and (r.mentioned or r.direct_reply) and r.resolved_at is null)
  or (p_mode='history' and private.branch_review_history_enabled() and (r.own_commentary or r.mentioned or r.direct_reply)
   and (p_status='all' or (p_status='unresolved' and r.resolved_at is null) or (p_status='resolved' and r.resolved_at is not null)))
 ) $$;
revoke all on function private.review_branch_filtered(text,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function private.review_branch_filtered(text,text,bigint,uuid) to authenticated;

create function public.review_branch_summary(p_project bigint)
returns table(unresolved bigint,activity bigint,unread bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select count(*) filter(where r.unresolved_on_mine),count(*) filter(where r.mentioned or r.direct_reply),count(*) filter(where r.read_at is null),count(*) filter(where r.unresolved_on_mine or ((r.mentioned or r.direct_reply) and r.read_at is null)) from private.review_branch_rows(p_project) r where p_project is not null and r.resolved_at is null $$;
revoke all on function public.review_branch_summary(bigint) from public,anon,authenticated,service_role;
grant execute on function public.review_branch_summary(bigint) to authenticated;
create function public.review_branch_project_attention()
returns table(project_id bigint,attention bigint)
language sql stable security invoker set search_path=''
as $$ select r.project_id,count(*) filter(where r.unresolved_on_mine or ((r.mentioned or r.direct_reply) and r.read_at is null)) from private.review_branch_rows(null) r where r.resolved_at is null group by r.project_id $$;
revoke all on function public.review_branch_project_attention() from public,anon,authenticated,service_role;
grant execute on function public.review_branch_project_attention() to authenticated;
create function public.review_branch_filtered_page(p_mode text,p_status text,p_project bigint,p_author uuid default null,
 p_before timestamptz default null,p_before_kind text default null,p_before_id bigint default null,p_limit integer default 11)
returns table(source_kind text,reply_id bigint,project_id bigint,project_slug text,project_title text,book_slug text,
 book_title text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint,item_title text,
 reply_author_id uuid,reply_snippet text,created_at timestamptz,resolved_at timestamptz,read_at timestamptz,
 unresolved_on_mine boolean,mentioned boolean,direct_reply boolean,can_resolve boolean)
language sql stable security invoker set search_path=''
as $$ select r.source_kind,r.reply_id,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,r.commentary_id,r.article_id,r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at,r.read_at,r.unresolved_on_mine,r.mentioned,r.direct_reply,r.can_resolve
 from private.review_branch_filtered(p_mode,p_status,p_project,p_author) r
 where ((p_before is null and p_before_kind is null and p_before_id is null) or (p_before is not null and p_before_kind in ('article','commentary') and p_before_id>0 and (r.created_at,r.source_kind,r.reply_id)<(p_before,p_before_kind,p_before_id)))
 order by r.created_at desc,r.source_kind desc,r.reply_id desc limit greatest(1,least(coalesce(p_limit,11),51)) $$;
revoke all on function public.review_branch_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer) from public,anon,authenticated,service_role;
grant execute on function public.review_branch_filtered_page(text,text,bigint,uuid,timestamptz,text,bigint,integer) to authenticated;
create function public.review_branch_filtered_authors(p_mode text,p_project bigint)
returns table(user_id uuid,label text)
language sql stable security invoker set search_path=''
as $$ with authors as (select distinct r.reply_author_id from private.review_branch_filtered(p_mode,'all',p_project,null) r where r.reply_author_id is not null)
 select a.reply_author_id,coalesce(m.label,'Collaborator · '||right(replace(a.reply_author_id::text,'-',''),8)) from authors a left join private.review_mention_candidates(p_project) m on m.user_id=a.reply_author_id order by 2,1 $$;
revoke all on function public.review_branch_filtered_authors(text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.review_branch_filtered_authors(text,bigint) to authenticated;
create function public.open_review_branch_reply(p_mode text,p_status text,p_project bigint,p_author uuid,p_kind text,p_reply bigint)
returns table(source_kind text,reply_id bigint,project_slug text,book_slug text,chapter_number integer,verse_number integer,commentary_id bigint,article_id bigint)
language plpgsql security invoker set search_path=''
as $$ declare r record; begin
 select x.* into r from private.review_branch_filtered(p_mode,p_status,p_project,p_author) x where x.source_kind=p_kind and x.reply_id=p_reply;
 if not found then return; end if;
 if p_kind='commentary' then
  if not public.mark_review_reply_read(p_reply) then return; end if;
 elsif p_kind='article' then
  insert into private.article_activity_receipts(user_id,reply_id) values(auth.uid(),p_reply) on conflict on constraint article_activity_receipts_pkey do update set read_at=now();
 else return; end if;
 return query select r.source_kind,r.reply_id,r.project_slug,r.book_slug,r.chapter_number,r.verse_number,r.commentary_id,r.article_id;
end $$;
revoke all on function public.open_review_branch_reply(text,text,bigint,uuid,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.open_review_branch_reply(text,text,bigint,uuid,text,bigint) to authenticated;
commit;
