-- #381/#68: unified avatar projections after explicit custom-avatar activation.
-- Never widen prior consent or make a profile public. Legacy restricted
-- recipes stay stored privately and project/public viewers get a neutral
-- fallback until the owner explicitly applies a new avatar. Legacy photos
-- stay in storage and are not newly shared. The existing default-off gate
-- leaves all old production projection semantics unchanged until approved.
begin;
create or replace function public.studio_member_avatars(p_project bigint)
returns table(user_id uuid,avatar_style jsonb)
language sql stable security definer set search_path=''
as $$ select m.user_id,case
  when private.custom_avatar_enabled() and not coalesce(d.show_avatar_public and d.show_avatar_project and d.avatar_style is not null,false) then '{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb
  else d.avatar_style end from public.project_members m
 left join public.public_profile_drafts d on d.user_id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and (
   (not private.custom_avatar_enabled() and d.avatar_style is not null and (m.user_id=auth.uid() or (d.show_avatar_project and not private.interaction_blocked(m.user_id))))
   or (private.custom_avatar_enabled() and (m.user_id=auth.uid() or not private.interaction_blocked(m.user_id)))
 ) $$;
revoke all on function public.studio_member_avatars(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_avatars(bigint) to authenticated;
create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'public_name',d.public_name,'handle',d.handle,
  'bio',case when d.show_bio_public then d.bio else '' end,
  'status',case when d.show_status_public then d.status else '' end,
  'image_data',case when not private.custom_avatar_enabled() and d.avatar_style is null and d.show_photo_public then d.image_data else null end,
  'avatar_style',case when private.custom_avatar_enabled() then case when d.show_avatar_public and d.show_avatar_project then coalesce(d.avatar_style,'{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb) else '{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb end when d.show_avatar_public then d.avatar_style else null end,
  'author_url',case when d.show_author_website_public then d.author_url else '' end,
  'bookstore_url',case when d.show_bookstore_public then d.bookstore_url else '' end,
  'organization_name',case when d.show_organization_name_public then d.organization_name else '' end,
  'organization_url',case when d.show_organization_website_public then d.organization_url else '' end,
  'religion',case when d.show_religion then d.religion else '' end,
  'denomination',case when d.show_denomination then d.denomination else '' end,
  'project_titles',case when d.show_projects then d.project_titles else '{}'::text[] end,
  'interests',case when d.show_interests_public then d.interests else '{}'::text[] end,
  'primary_language',case when d.show_primary_language_public then d.primary_language else '' end,
  'followers_count',case when d.show_followers_public then
   (select count(*) from private.user_follows f where f.followed_id=d.user_id) else null end,
  'following_count',case when d.show_following_public then
   (select count(*) from private.user_follows f where f.follower_id=d.user_id) else null end
 )
 from public.public_profile_drafts d where d.published and d.publication_consent_at is not null and d.handle=p_handle
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id
   and a.slug='privacy' and a.version=d.publication_privacy_version);
$$;
revoke all on function public.read_public_profile(text) from public,anon,authenticated,service_role;
grant execute on function public.read_public_profile(text) to anon,authenticated;
create or replace function public.read_identity_card(p_handle text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; shared_count bigint:=0; public_visible boolean; own_block boolean:=false; blocked boolean:=false; following boolean:=false; mutual boolean:=false; can_follow boolean:=false; can_block boolean:=false; result jsonb; public_projection jsonb; begin
 target:=private.identity_card_target(p_handle);
 if target is null then return null; end if;
 public_visible:=coalesce(private.visible_profile_id(p_handle)=target,false);
 if public_visible then public_projection:=public.read_public_profile(p_handle);public_visible:=public_projection is not null;end if;
 if caller is not null and caller<>target then
  select exists(select 1 from private.user_blocks where blocker_id=caller and blocked_id=target) into own_block;
  blocked:=private.interaction_blocked(target);
  -- Do not disclose inbound blocking or private identity through a blocked card.
  if blocked and not own_block then return null; end if;
  if not blocked then
   select count(*) into shared_count from public.project_members mine join public.project_members other on other.project_id=mine.project_id where mine.user_id=caller and other.user_id=target and private.can_read(mine.project_id);
   select exists(select 1 from private.user_follows where follower_id=caller and followed_id=target) into following;
   mutual:=following and exists(select 1 from private.user_follows where follower_id=target and followed_id=caller);
   can_follow:=private.follow_creation_enabled() or following;
  end if;
  can_block:=own_block or private.block_creation_enabled();
 end if;
 select jsonb_build_object(
  'username',n.handle,
  'display_name',case when caller=target or shared_count>0 then coalesce(nullif(p.collaboration_name,''),'@'||n.handle)
    when public_visible and not blocked then coalesce(nullif(d.public_name,''),'@'||n.handle) else '@'||n.handle end,
  'status',case when not blocked and public_visible then coalesce(public_projection->>'status','') else '' end,
  'avatar_style',case when not blocked and private.custom_avatar_enabled() and (caller=target or shared_count>0) then case when d.show_avatar_public and d.show_avatar_project then coalesce(d.avatar_style,'{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb) else '{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb end when not blocked and (caller=target or (shared_count>0 and d.show_avatar_project)) then d.avatar_style when not blocked and public_visible then public_projection->'avatar_style' else null end,
  'image_data',case when not blocked and public_visible then public_projection->>'image_data' else null end,
  'profile_accessible',public_visible and not blocked,
  'self',caller is not null and caller=target,
  'shared_projects',case when caller is null or caller=target or blocked then null else shared_count end,
  'following',following,'mutual',mutual,'can_follow',can_follow,'can_block',can_block,'blocked_by_me',own_block
 ) into result from private.usernames n left join public.profiles p on p.id=n.user_id left join public.public_profile_drafts d on d.user_id=n.user_id where n.user_id=target;
 return result;
end $$;
revoke all on function public.read_identity_card(text) from public,anon,authenticated,service_role;
grant execute on function public.read_identity_card(text) to anon,authenticated;

commit;
