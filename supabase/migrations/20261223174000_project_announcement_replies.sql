-- Public announcement nested replies: bounded immutable parent chain.
-- Existing flat comments unchanged; #461 off switch still applies to all.
begin;
alter table private.project_announcement_comments add column parent_id uuid references private.project_announcement_comments(id) on delete cascade,
 add column depth integer not null default 0 check(depth between 0 and 3),
 add constraint announcement_comment_parent_shape check((parent_id is null and depth=0) or (parent_id is not null and depth>0));
create index project_announcement_comments_parent_idx on private.project_announcement_comments(parent_id) where parent_id is not null;
create function private.project_discussion_comment_visible(p_comment uuid) returns boolean
language sql stable security definer set search_path='' as $$
 with recursive ancestors as (
  select c.id,c.parent_id,c.active,c.author_id,c.depth,c.announcement_id from private.project_announcement_comments c where c.id=p_comment
  union all select p.id,p.parent_id,p.active,p.author_id,p.depth,p.announcement_id
   from ancestors a join private.project_announcement_comments p on p.id=a.parent_id and p.depth=a.depth-1 and p.announcement_id=a.announcement_id
 )
 select coalesce(bool_and(active and private.project_discussion_author_live(author_id) and not private.interaction_blocked(author_id)),false)
 and bool_or(parent_id is null and depth=0) from ancestors
$$;
create or replace function private.project_discussion_summary(p_post uuid,p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p_post,'like_count',(select count(*) from private.project_announcement_likes l where l.announcement_id=p_post and l.active and not private.interaction_blocked(l.user_id) and private.project_discussion_author_live(l.user_id)),
 'comment_count',(select count(*) from private.project_announcement_comments c where c.announcement_id=p_post and private.project_discussion_comment_visible(c.id)),
 'liked',exists(select 1 from private.project_announcement_likes l where l.announcement_id=p_post and l.user_id=auth.uid() and l.active),
 'can_interact',private.project_discussion_can_write(p_project))
$$;
create or replace function public.read_project_announcement_comments(p_public_id uuid,p_post uuid,p_before timestamptz,p_before_id uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target bigint; result jsonb; can_write boolean;
begin
 target:=private.project_discussion_post(p_public_id,p_post);
 if target is null or p_limit is null or p_limit not between 1 and 25 or (p_before is null)<>(p_before_id is null) then return null;end if;
 can_write:=private.project_discussion_can_write(target);
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) into result from (
  select c.id,c.body,c.created_at,c.updated_at,c.revision,c.parent_id,c.depth,
    case when c.parent_id is not null then coalesce(private.project_discussion_public_identity(parent.author_id)->>'name','Reader') end reply_to_name,
    coalesce((private.project_discussion_public_identity(c.author_id)->>'name'),'Reader') name,
    private.project_discussion_public_identity(c.author_id)->>'handle' handle,
    exists(select 1 from public.project_members m where m.project_id=target and m.user_id=c.author_id) contributor,
    coalesce(c.author_id=auth.uid(),false) is_mine,
    coalesce(can_write and c.author_id=auth.uid(),false) can_edit,
    coalesce(can_write and (c.author_id=auth.uid() or private.is_project_admin(target)),false) can_delete
  from private.project_announcement_comments c left join private.project_announcement_comments parent on parent.id=c.parent_id
  where c.announcement_id=p_post and private.project_discussion_comment_visible(c.id)
   and (p_before is null or (c.created_at,c.id)<(p_before,p_before_id))
  order by c.created_at desc,c.id desc limit p_limit+1
 )q;
 -- Anonymous actor booleans must be false, never nullable.
 return jsonb_build_object('comments',result,'summary',private.project_discussion_summary(p_post,target));
end $$;
create function public.set_project_announcement_comment_reply(p_public_id uuid,p_post uuid,p_comment uuid,p_revision bigint,p_mode text,p_body text,p_consent boolean,p_parent uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare target bigint; caller uuid:=auth.uid(); existing private.project_announcement_comments%rowtype; cleaned text; parent private.project_announcement_comments%rowtype; parent_depth integer:=0;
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
  if found then return existing.announcement_id=p_post and existing.author_id=caller and existing.active and existing.body=cleaned and existing.parent_id is not distinct from p_parent and private.project_discussion_comment_visible(existing.id);end if;
  if p_parent is not null then
   select * into parent from private.project_announcement_comments where id=p_parent and announcement_id=p_post;
   if not found or parent.depth>=3 or not private.project_discussion_comment_visible(parent.id) then return false;end if;
   parent_depth:=parent.depth+1;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('drashx:announcement-comment:'||caller,0));
  if (select count(*) from private.project_announcement_comments where author_id=caller and created_at>clock_timestamp()-interval '1 minute')>=6
   or (select count(*) from private.project_announcement_comments where author_id=caller and created_at>clock_timestamp()-interval '1 day')>=100
   or (select count(*) from private.project_announcement_comments where announcement_id=p_post and active)>=1000 then return false;end if;
  insert into private.project_announcement_comments(id,announcement_id,author_id,body,parent_id,depth) values(p_comment,p_post,caller,cleaned,p_parent,parent_depth) on conflict do nothing;
  return found;
 end if;
 if not found or existing.announcement_id<>p_post or not existing.active or existing.revision<>p_revision then return false;end if;
 if p_mode='edit' then
  if existing.author_id<>caller or not private.project_discussion_comment_visible(existing.id) then return false;end if;
  update private.project_announcement_comments set body=cleaned,updated_at=clock_timestamp(),revision=revision+1 where id=p_comment;
 else
  if existing.author_id<>caller and (not private.project_discussion_can_write(target) or not private.is_project_admin(target)) then return false;end if;
  update private.project_announcement_comments set active=false,updated_at=clock_timestamp(),revision=revision+1 where id=p_comment;
 end if;
 return found;
end $$;
create or replace function private.my_visible_community_events()
returns table(id uuid,kind text,public_id uuid,announcement_id uuid,project_title text,announcement_title text,created_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
 with my_scope as materialized (
  select f.project_id from private.project_followers f where f.user_id=auth.uid() and f.active
  union select m.project_id from public.project_members m where m.user_id=auth.uid()
  union select a.project_id from private.project_announcement_comments parent join private.project_announcement_comments child on child.parent_id=parent.id join private.project_announcements a on a.id=child.announcement_id where parent.author_id=auth.uid() and parent.active and child.active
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
   or (e.kind='comment' and exists(select 1 from private.project_announcement_comments c where c.id=e.comment_id and c.announcement_id=a.id and private.project_discussion_comment_visible(c.id)
      and (exists(select 1 from public.project_members m where m.project_id=p.id and m.user_id=auth.uid() and m.created_at<=e.created_at)
      or exists(select 1 from private.project_announcement_comments parent where parent.id=c.parent_id and parent.author_id=auth.uid()))))
  )
$$;
-- Keep old client compatibility; old calls make root comments only.
create or replace function public.set_project_announcement_comment(p_public_id uuid,p_post uuid,p_comment uuid,p_revision bigint,p_mode text,p_body text,p_consent boolean)
returns boolean language sql security definer set search_path='' as $$
 select public.set_project_announcement_comment_reply(p_public_id,p_post,p_comment,p_revision,p_mode,p_body,p_consent,null)
$$;
revoke all on function private.project_discussion_comment_visible(uuid),public.set_project_announcement_comment_reply(uuid,uuid,uuid,bigint,text,text,boolean,uuid) from public,anon,authenticated,service_role;
grant execute on function public.set_project_announcement_comment_reply(uuid,uuid,uuid,bigint,text,text,boolean,uuid) to authenticated;
commit;
