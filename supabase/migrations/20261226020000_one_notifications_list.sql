-- #700: one notifications list. Replies come from the branch-aware review rows,
-- under the caller's own RLS. Project updates keep their existing visibility
-- rules. Changes no stored content, setting or receipt.
begin;
-- The existing update rows, with the project they belong to.
create function private.my_notification_updates(p_project bigint)
returns table(id uuid,project_id bigint,kind text,public_id uuid,announcement_id uuid,project_title text,announcement_title text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,a.project_id,e.kind,e.public_id,e.announcement_id,e.project_title,e.announcement_title,e.created_at,e.read_at
 from private.my_visible_community_events() e join private.project_announcements a on a.id=e.announcement_id
 where auth.uid() is not null and (p_project is null or a.project_id=p_project)
$$;
revoke all on function private.my_notification_updates(bigint) from public,anon,authenticated,service_role;
grant execute on function private.my_notification_updates(bigint) to authenticated;

-- Every reply, mention, project update and public comment for the caller.
-- With reply branches on, a resolved branch shows once, as the reply that was
-- resolved. With them off, each reply stands alone, as it does in Review today.
-- `counts` repeats the badge for the mode in use, so the two always agree.
create function private.my_notification_rows(p_project bigint)
returns table(key text,kind text,project_id bigint,project_slug text,project_title text,book_slug text,book_title text,chapter_number integer,verse_number integer,
 commentary_id bigint,article_id bigint,reply_id bigint,item_title text,author_id uuid,snippet text,created_at timestamptz,resolved boolean,unread boolean,
 mentioned boolean,direct_reply boolean,needs_attention boolean,counts boolean)
language sql stable security invoker set search_path='' as $$
 with mode as materialized (select private.reply_branches_enabled() as branches,private.reply_threads_enabled() as threads),
 replies as (
  select r.source_kind,r.reply_id,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,r.commentary_id,r.article_id,
   r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at,r.read_at,r.mentioned,r.direct_reply,r.resolved_at is null as needs_attention,
   r.resolved_at is null and (r.unresolved_on_mine or ((r.mentioned or r.direct_reply) and r.read_at is null)) as counts
  from private.review_branch_rows(p_project) r
  where r.resolved_at is null or (r.own_commentary and r.resolved_ancestor_id=r.reply_id)
  union all
  -- An article reply cannot be resolved in this mode, so reading it is enough.
  select r.source_kind,r.reply_id,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,r.commentary_id,r.article_id,
   r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.resolved_at,r.read_at,r.mentioned,r.direct_reply and m.threads,
   r.resolved_at is null and (r.source_kind='commentary' or r.read_at is null),
   r.unresolved_on_mine or ((r.mentioned or (r.direct_reply and m.threads)) and r.read_at is null)
  from mode m cross join private.review_activity_rows(p_project) r
  where not m.branches and (m.threads or (r.source_kind='commentary' and (r.unresolved_on_mine or r.mentioned)))
  union all
  -- Resolved replies to the caller's own commentary, which the rows above leave out.
  select 'commentary',d.id,c.project_id,p.slug,p.title,b.slug,b.title,ch.number,v.number,c.id,null,
   left(coalesce(nullif(btrim(c.title),''),c.body),120),d.author_id,left(d.body,320),d.created_at,d.resolved_at,null,false,false,false,false
  from mode m cross join public.commentaries c join public.project_commentary_discussions d on d.commentary_id=c.id
  join public.projects p on p.id=c.project_id join public.verses v on v.id=c.verse_id join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
  where not m.branches and c.author_id=auth.uid() and d.author_id<>auth.uid() and d.resolved_at is not null and (p_project is null or c.project_id=p_project)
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
$$;
revoke all on function private.my_notification_rows(bigint) from public,anon,authenticated,service_role;
grant execute on function private.my_notification_rows(bigint) to authenticated;

-- One page, newest first. `waiting` is the badge count and `people` and
-- `projects` the choices in the whole scope (a followed project by its public title); the filters narrow only the items.
-- Null means refused input, never an empty list.
create function public.my_notifications(p_project bigint,p_only bigint,p_attention boolean,p_unread boolean,p_type text,p_author uuid,p_before timestamptz,p_before_key text,p_limit integer)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or p_limit is null or p_limit not between 1 and 50 or p_type not in ('reply','mention','update','comment')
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
  'items',(select coalesce(jsonb_agg(to_jsonb(p)-'counts'-'needs_attention' order by p.created_at desc,p.key collate "C" desc),'[]'::jsonb) from page p),
  'waiting',(select count(*) from mine m where m.counts),
  'people',(select coalesce(jsonb_agg(jsonb_build_object('id',a.author_id,'project_id',a.project_id) order by a.author_id),'[]'::jsonb)
   from (select m.author_id,min(m.project_id) as project_id from mine m where m.author_id is not null group by m.author_id order by m.author_id limit 200) a),
  'projects',(select coalesce(jsonb_agg(jsonb_build_object('id',a.project_id,'title',a.title) order by a.title,a.project_id),'[]'::jsonb)
   from (select distinct on (m.project_id) m.project_id,m.project_title as title from mine m order by m.project_id,m.reply_id is null,m.created_at desc limit 200) a)) into result;
 return result;
end $$;
revoke all on function public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer) to authenticated;

-- Opens one item that is in the caller's list and records it as read, with the
-- existing receipts. Null when it is no longer there.
create function public.open_my_notification(p_key text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r record;
begin
 if auth.uid() is null or p_key is null or char_length(p_key)>60 then return null;end if;
 select * into r from private.my_notification_rows(null) x where x.key=p_key;
 if not found then return null;end if;
 if r.kind='commentary' then
  if not public.mark_review_reply_read(r.reply_id) then return null;end if;
 elsif r.kind='article' then
  insert into private.article_activity_receipts(user_id,reply_id) values(auth.uid(),r.reply_id) on conflict on constraint article_activity_receipts_pkey do update set read_at=now();
 else
  return public.open_project_community_notification(split_part(p_key,':',2)::uuid)||jsonb_build_object('kind',r.kind);
 end if;
 return jsonb_build_object('kind',r.kind,'reply_id',r.reply_id,'project_slug',r.project_slug,'book_slug',r.book_slug,'chapter_number',r.chapter_number,
  'verse_number',r.verse_number,'commentary_id',r.commentary_id,'article_id',r.article_id);
end $$;
revoke all on function public.open_my_notification(text) from public,anon,authenticated,service_role;
grant execute on function public.open_my_notification(text) to authenticated;
commit;
