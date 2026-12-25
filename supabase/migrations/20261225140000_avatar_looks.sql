-- #332: one avatar maker, beside the old ones. Avatars from the new maker go in their own column. Nothing old is
-- changed, moved or cleared.
--
-- Impact: adds public_profile_drafts.avatar_look, a private table for an avatar chosen at sign-up, and the
--   functions and triggers they need. Three functions return one more value, avatar_look; nothing they returned before changes. The app before
--   this release ignores the addition and keeps working in full, before and after, so the order is free.
-- Who sees it: the same people as before. A new avatar is shown wherever that function already showed the person's
--   avatar, and is saved only by the person, after the same Privacy Policy check. Old avatars stay as private as they were.
-- Undo: release the previous app version. It shows and edits the old avatars. New ones stay stored for the next try.
-- Later, once nobody would go back: a separate migration may remove avatar_style and the old makers' functions.
begin;
-- Known questions with short plain answers. The app knows the exact choices and shows the default for anything else,
-- so new artwork does not need a migration.
create function private.valid_avatar_look(r jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare fields constant text[]:=array['face','skin','marks','age','blush','noseSize','hair','hairColor','beard','mustache','sidelocks','brows','browHeight','eyes','eyeSize','mouth','mouthSize','glasses','hat','hatColor','outfit','outfitColor','necklace','ears','extra','background'];
begin
 if r is null or jsonb_typeof(r)<>'object' then return false;end if;
 return r ?& fields and r-fields='{}'::jsonb
  and not exists(select 1 from jsonb_each(r) e where jsonb_typeof(e.value)<>'string' or e.value#>>'{}' !~ '^[a-z0-9-]{1,24}$');
end $$;
revoke all on function private.valid_avatar_look(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.valid_avatar_look(jsonb) to authenticated,service_role;
alter table public.public_profile_drafts add column avatar_look jsonb
 constraint profile_avatar_look_valid check (avatar_look is null or private.valid_avatar_look(avatar_look));

-- The avatar switch pauses this maker too. Removing an avatar always works.
create function private.guard_avatar_look() returns trigger language plpgsql security invoker set search_path='' as $$ begin
 if new.avatar_look is null or (tg_op='UPDATE' and new.avatar_look is not distinct from old.avatar_look) then return new;end if;
 if not private.custom_avatar_enabled() then raise exception 'Avatar editing is not enabled' using errcode='55000';end if;
 return new;
end $$;
revoke all on function private.guard_avatar_look() from public,anon,authenticated,service_role;
create trigger guard_avatar_look before insert or update of avatar_look on public.public_profile_drafts
 for each row execute function private.guard_avatar_look();

-- Whether sign-up offers an avatar: the two switches that already decide it, without the retired makers' own.
create function public.registration_look_available() returns boolean language sql stable security definer set search_path='' as $$
 select private.custom_avatar_enabled() and coalesce((select enabled from private.registration_avatar_controls where singleton),false)
$$;
revoke all on function public.registration_look_available() from public,anon,authenticated,service_role;
grant execute on function public.registration_look_available() to anon,authenticated;
-- An avatar chosen at sign-up waits here until the email address is confirmed, as the old ones do in their own table.
create table private.registration_look_pending(
 user_id uuid primary key references auth.users(id) on delete cascade,
 look jsonb not null check (private.valid_avatar_look(look)),
 created_at timestamptz not null default now());
alter table private.registration_look_pending enable row level security;
revoke all on private.registration_look_pending from public,anon,authenticated,service_role;
create function private.capture_registration_look() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen jsonb; confirmed boolean:=nullif(to_jsonb(new)->>'email_confirmed_at','') is not null;
begin
 if tg_op='INSERT' then
  if not public.registration_look_available() then return new;end if;
  chosen:=new.raw_user_meta_data->'drashx_registration_look';
  if chosen is null or pg_column_size(chosen)>4096 or not private.valid_avatar_look(chosen) then return new;end if;
  insert into private.registration_look_pending(user_id,look) values(new.id,chosen) on conflict do nothing;
 elsif not confirmed or nullif(to_jsonb(old)->>'email_confirmed_at','') is not null then
  return new;
 end if;
 if not confirmed then return new;end if;
 -- The confirmed account is the only key; what its metadata says now is ignored.
 delete from private.registration_look_pending where user_id=new.id returning look into chosen;
 if chosen is not null and public.registration_look_available() and private.invitation_confirmed_account(new.id) then
  begin
   insert into public.public_profile_drafts(user_id,handle,avatar_look)
   values(new.id,private.ensure_username(new.id),chosen) on conflict(user_id) do nothing;
  exception when insufficient_privilege or object_not_in_prerequisite_state then
   -- An avatar never blocks confirming an account.
   null;
  end;
 end if;
 return new;
end $$;
revoke all on function private.capture_registration_look() from public,anon,authenticated,service_role;
create trigger zz_capture_registration_look after insert or update on auth.users for each row execute function private.capture_registration_look();

-- The same functions as before with avatar_look added, for the same viewers.
CREATE OR REPLACE FUNCTION private.message_person(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select jsonb_build_object('handle',n.handle,'name',case when private.visible_profile_id(n.handle)=p_user then d.public_name end,
  'avatar',case when private.visible_profile_id(n.handle)=p_user and d.show_avatar_public then d.avatar_style end,
  'avatar_look',case when private.visible_profile_id(n.handle)=p_user then d.avatar_look end)
 from (select p_user) u left join private.usernames n on n.user_id=p_user left join public.public_profile_drafts d on d.user_id=p_user $function$;
CREATE OR REPLACE FUNCTION public.read_public_profile(p_handle text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object(
  'public_name',d.public_name,'handle',d.handle,
  'bio',case when d.show_bio_public then d.bio else '' end,
  'status',case when d.show_status_public then d.status else '' end,
  'image_data',case when not private.custom_avatar_enabled() and d.avatar_style is null and d.show_photo_public then d.image_data else null end,
  'avatar_style',case when private.custom_avatar_enabled() then case when d.show_avatar_public and d.show_avatar_project then coalesce(d.avatar_style,'{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb) else '{"background":"blue","foreground":"navy","icon":"user","letter":null}'::jsonb end when d.show_avatar_public then d.avatar_style else null end,
  'avatar_look',case when private.custom_avatar_enabled() then d.avatar_look end,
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
$function$;
CREATE OR REPLACE FUNCTION public.read_identity_card(p_handle text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ declare caller uuid:=auth.uid(); target uuid; shared_count bigint:=0; public_visible boolean; own_block boolean:=false; blocked boolean:=false; following boolean:=false; mutual boolean:=false; can_follow boolean:=false; can_block boolean:=false; result jsonb; public_projection jsonb; begin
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
  'avatar_look',case when blocked then null when private.custom_avatar_enabled() and (caller=target or shared_count>0) then d.avatar_look when public_visible then public_projection->'avatar_look' end,
  'image_data',case when not blocked and public_visible then public_projection->>'image_data' else null end,
  'profile_accessible',public_visible and not blocked,
  'self',caller is not null and caller=target,
  'shared_projects',case when caller is null or caller=target or blocked then null else shared_count end,
  'following',following,'mutual',mutual,'can_follow',can_follow,'can_block',can_block,'blocked_by_me',own_block
 ) into result from private.usernames n left join public.profiles p on p.id=n.user_id left join public.public_profile_drafts d on d.user_id=n.user_id where n.user_id=target;
 return result;
end $function$;

-- Project members, without the people who blocked the caller or whom the caller blocked. The same rows as
-- studio_member_avatars, whose shape cannot change under the running app.
create function public.studio_member_looks(p_project bigint) returns table(user_id uuid,avatar_look jsonb)
language sql stable security definer set search_path='' as $$
 select m.user_id,d.avatar_look from public.project_members m left join public.public_profile_drafts d on d.user_id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project) and private.custom_avatar_enabled()
  and (m.user_id=auth.uid() or not private.interaction_blocked(m.user_id))
$$;
revoke all on function public.studio_member_looks(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_looks(bigint) to authenticated;
commit;
