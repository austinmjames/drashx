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

-- A resolved branch shows once, as the reply that was resolved. Mentions and
-- direct replies in a resolved branch leave the list, as they do today.
create function private.my_notification_rows(p_project bigint)
returns table(key text,kind text,project_id bigint,project_slug text,project_title text,book_slug text,book_title text,chapter_number integer,verse_number integer,
 commentary_id bigint,article_id bigint,reply_id bigint,item_title text,author_id uuid,snippet text,created_at timestamptz,read_at timestamptz,resolved_at timestamptz,
 mentioned boolean,direct_reply boolean,needs_attention boolean,counts boolean)
language sql stable security invoker set search_path='' as $$
 select r.source_kind||':'||r.reply_id,r.source_kind,r.project_id,r.project_slug,r.project_title,r.book_slug,r.book_title,r.chapter_number,r.verse_number,
  r.commentary_id,r.article_id,r.reply_id,r.item_title,r.reply_author_id,r.reply_snippet,r.created_at,r.read_at,r.resolved_at,
  r.mentioned,r.direct_reply,r.resolved_at is null,r.resolved_at is null and (r.unresolved_on_mine or ((r.mentioned or r.direct_reply) and r.read_at is null))
 from private.review_branch_rows(p_project) r
 where r.resolved_at is null or (r.own_commentary and r.resolved_ancestor_id=r.reply_id)
 union all
 select u.kind||':'||u.id,u.kind,u.project_id,p.slug,u.project_title,null,null,null,null,null,null,null,u.announcement_title,null,null,u.created_at,u.read_at,null,
  false,false,false,u.read_at is null
 -- The slug is known only to someone who can already open the project.
 from private.my_notification_updates(p_project) u left join public.projects p on p.id=u.project_id
$$;
revoke all on function private.my_notification_rows(bigint) from public,anon,authenticated,service_role;
grant execute on function private.my_notification_rows(bigint) to authenticated;

-- One page, newest first, with the badge count of everything in the scope.
-- Null means the list cannot be read, never that it is empty.
create function public.my_notifications(p_project bigint,p_attention boolean,p_before timestamptz,p_before_key text,p_limit integer)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare items jsonb;waiting bigint;
begin
 if auth.uid() is null or not private.reply_branches_enabled() or p_limit is null or p_limit not between 1 and 50
  or (p_before is null)<>(p_before_key is null) or char_length(p_before_key)>60 then return null;end if;
 with mine as materialized (select * from private.my_notification_rows(p_project)),
 page as (
  select m.* from mine m where (not coalesce(p_attention,false) or m.needs_attention)
   and (p_before is null or (m.created_at,m.key collate "C")<(p_before,p_before_key collate "C"))
  order by m.created_at desc,m.key collate "C" desc limit p_limit+1
 )
 select (select coalesce(jsonb_agg(to_jsonb(p)-'counts'-'needs_attention' order by p.created_at desc,p.key collate "C" desc),'[]'::jsonb) from page p),
  (select count(*) from mine m where m.counts) into items,waiting;
 return jsonb_build_object('items',items,'waiting',waiting);
end $$;
revoke all on function public.my_notifications(bigint,boolean,timestamptz,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.my_notifications(bigint,boolean,timestamptz,text,integer) to authenticated;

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
