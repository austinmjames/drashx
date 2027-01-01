-- #65: the notifications list can show only resolved replies. Filtered before paging, and no count or badge changes.
-- The new argument is optional, so code from before this keeps working.
drop function public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer);
create function public.my_notifications(p_project bigint, p_only bigint, p_attention boolean, p_unread boolean, p_type text, p_author uuid, p_before timestamp with time zone, p_before_key text, p_limit integer, p_resolved boolean default null)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;
 -- Replies and mentions belong to Project; statuses, project updates and their comments to Social. Null, as before, is everything.
 v_social constant boolean:=case when p_type in ('social','status','update','comment') then true when p_type is not null then false end;
begin
 if auth.uid() is null or p_limit is null or p_limit not between 1 and 50 or p_type not in ('project','social','reply','mention','update','comment','status')
  or (p_before is null)<>(p_before_key is null) or char_length(p_before_key)>60 then return null;end if;
 with mine as materialized (select * from private.my_notification_rows(p_project)),
 page as (
  select m.* from mine m where (not coalesce(p_attention,false) or m.needs_attention) and (not coalesce(p_unread,false) or m.unread)
   and (p_only is null or m.project_id=p_only) and (p_author is null or m.author_id=p_author) and (p_resolved is null or m.resolved=p_resolved)
   and (v_social is null or (m.reply_id is null)=v_social) and (p_type is null or case p_type when 'project' then true when 'social' then true when 'mention' then m.mentioned when 'reply' then m.reply_id is not null and (m.direct_reply or not m.mentioned) else m.kind=p_type end)
   and (p_before is null or (m.created_at,m.key collate "C")<(p_before,p_before_key collate "C"))
  order by m.created_at desc,m.key collate "C" desc limit p_limit+1
 )
 select jsonb_build_object(
  'items',(select coalesce(jsonb_agg((to_jsonb(p)-'counts'-'needs_attention') || case when p.kind='status' then jsonb_build_object('avatar_look',s.avatar_look) else '{}'::jsonb end order by p.created_at desc,p.key collate "C" desc),'[]'::jsonb) from page p left join private.my_followed_status_rows() s on p.kind='status' and p.author_id=s.author_id),
  'waiting',(select count(*) from mine m where m.counts),
  'waiting_project',(select count(*) from mine m where m.counts and m.reply_id is not null),
  'waiting_social',(select count(*) from mine m where m.counts and m.reply_id is null),
  'waiting_elsewhere',(select count(*) from mine m where m.counts and m.reply_id is not null and m.project_id<>p_only),
  'resolved_filter',true,
  'status_enabled',private.followed_status_notifications_enabled(),
  'people',(select coalesce(jsonb_agg(jsonb_build_object('id',a.author_id,'project_id',a.project_id,'public_name',a.public_name) order by a.author_id),'[]'::jsonb)
   from (select m.author_id,min(m.project_id) as project_id,max(m.item_title) filter(where m.kind='status') as public_name from mine m where m.author_id is not null and (v_social is null or ((m.reply_id is null)=v_social and (p_only is null or m.project_id=p_only))) group by m.author_id order by m.author_id limit 200) a),
  'projects',(select coalesce(jsonb_agg(jsonb_build_object('id',a.project_id,'title',a.title) order by a.title,a.project_id),'[]'::jsonb)
   from (select distinct on (m.project_id) m.project_id,m.project_title as title from mine m where m.project_id is not null and (v_social is null or (m.reply_id is null)=v_social) order by m.project_id,m.reply_id is null,m.created_at desc limit 200) a)) into result;
 return result;
end $function$;
revoke all on function public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer,boolean) to authenticated;
notify pgrst,'reload schema';
