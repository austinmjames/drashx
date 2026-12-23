-- #451: narrowly scoped identity cards, not a public collaboration directory.
-- Default-off migration. Enable only after protected identity/privacy and browser QA.
begin;
create table private.identity_card_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.identity_card_controls(singleton,enabled) values(true,false);
alter table private.identity_card_controls enable row level security;
revoke all on private.identity_card_controls from public,anon,authenticated,service_role;
create function private.identity_cards_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.identity_card_controls where singleton),false) $$;
revoke all on function private.identity_cards_enabled() from public,anon,authenticated,service_role;
-- Respect the current Auth ban/deletion state, and any future application
-- access guard if it is installed. The optional function is invoked only if
-- present; its false/error result is never bypassed.
create function private.identity_card_actor_allowed() returns boolean
language plpgsql stable security definer set search_path='' as $$
declare allowed boolean:=false;
begin
 if auth.uid() is null then return false;end if;
 if not exists(select 1 from auth.users u where u.id=auth.uid()
   and to_jsonb(u)->>'deleted_at' is null
   and (to_jsonb(u)->>'banned_until' is null or (to_jsonb(u)->>'banned_until')::timestamptz<=now())) then return false;end if;
 if to_regprocedure('private.account_access_allowed()') is not null then
   execute 'select private.account_access_allowed()' into allowed;
   return coalesce(allowed,false);
 end if;
 return true;
 exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function private.identity_card_actor_allowed() from public,anon,authenticated,service_role;

-- Membership is checked against both accounts, not a client-provided project ID.
-- Public viewers only see already-published identities. No raw account IDs
-- are returned to clients; this helper is private and has no client grant.
create function private.identity_card_target(p_handle text) returns uuid
language sql stable security definer set search_path=''
as $$
 select n.user_id from private.usernames n
 where private.identity_cards_enabled() and (auth.uid() is null or private.identity_card_actor_allowed()) and n.handle=p_handle and p_handle ~ '^[a-z][a-z0-9-]{2,29}$'
 and (private.visible_profile_id(n.handle)=n.user_id or n.user_id=auth.uid() or exists(
  select 1 from public.project_members mine join public.project_members other on other.project_id=mine.project_id
  where mine.user_id=auth.uid() and other.user_id=n.user_id and private.can_read(mine.project_id)
 )) limit 1
$$;
revoke all on function private.identity_card_target(text) from public,anon,authenticated,service_role;

-- The output is an explicit allowlist. A private member's status/photo is
-- not a collaboration field unless already published with separate consent.
create function public.read_identity_card(p_handle text) returns jsonb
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
  'avatar_style',case when not blocked and (caller=target or (shared_count>0 and d.show_avatar_project)) then d.avatar_style when not blocked and public_visible then public_projection->'avatar_style' else null end,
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

-- All relationship writes re-check whether this card is available for the
-- actor. They use the existing pair lock and graph/block triggers.
create function public.set_identity_card_follow(p_handle text,p_following boolean) returns jsonb
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; begin
 if caller is null or p_following is null then return null; end if;
 target:=private.identity_card_target(p_handle);if target is null or target=caller then return null;end if;
 perform private.lock_relationship_pair(caller,target);
 if private.identity_card_target(p_handle) is distinct from target or private.interaction_blocked(target) then return null;end if;
 if p_following then
  if not private.follow_creation_enabled() then return null;end if;
  insert into private.user_follows(follower_id,followed_id) values(caller,target) on conflict do nothing;
 else delete from private.user_follows where follower_id=caller and followed_id=target;end if;
 return public.read_identity_card(p_handle);
end $$;
revoke all on function public.set_identity_card_follow(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_identity_card_follow(text,boolean) to authenticated;
create function public.set_identity_card_block(p_handle text,p_blocked boolean) returns jsonb
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; begin
 if caller is null or p_blocked is null then return null;end if;
 target:=private.identity_card_target(p_handle);if target is null or target=caller then return null;end if;
 perform private.lock_relationship_pair(caller,target);
 if private.identity_card_target(p_handle) is distinct from target then return null;end if;
 if p_blocked then
  if not private.block_creation_enabled() or (private.interaction_blocked(target) and not exists(select 1 from private.user_blocks where blocker_id=caller and blocked_id=target)) then return null;end if;
  insert into private.user_blocks(blocker_id,blocked_id) values(caller,target) on conflict do nothing;
 else delete from private.user_blocks where blocker_id=caller and blocked_id=target;end if;
 return public.read_identity_card(p_handle);
end $$;
revoke all on function public.set_identity_card_block(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_identity_card_block(text,boolean) to authenticated;
commit;
