-- #70 private follow graph, using the #69 block model. Public count
-- visibility belongs to #269. No relationship creation is enabled here.
begin;
create table private.user_follow_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.user_follow_controls(singleton,enabled) values(true,false);
alter table private.user_follow_controls enable row level security;
revoke all on private.user_follow_controls from public,anon,authenticated,service_role;
create table private.user_follows(
 follower_id uuid not null references auth.users(id) on delete cascade,
 followed_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(follower_id,followed_id),
 check(follower_id<>followed_id)
);
create index user_follows_reverse_idx on private.user_follows(followed_id,follower_id);
alter table private.user_follows enable row level security;
revoke all on private.user_follows from public,anon,authenticated,service_role;
grant select on private.user_follows to authenticated;
create policy user_follows_own on private.user_follows for select to authenticated using(follower_id=(select auth.uid()));

create function private.follow_creation_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select private.block_creation_enabled() and coalesce((select enabled from private.user_follow_controls where singleton),false) $$;
revoke all on function private.follow_creation_enabled() from public,anon,authenticated,service_role;

-- Serialize competing follow/block writes for the same unordered pair.
-- An advisory hash collision only serializes unrelated pairs, never expands
-- authorization. This private lock helper is unavailable to API roles.
create function private.lock_relationship_pair(p_a uuid,p_b uuid) returns void
language plpgsql security definer set search_path=''
as $$ begin
 if p_a is null or p_b is null or p_a=p_b then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(p_a::text,p_b::text)||':'||greatest(p_a::text,p_b::text),70413));
end $$;
revoke all on function private.lock_relationship_pair(uuid,uuid) from public,anon,authenticated,service_role;

create function private.lock_block_follow_pair() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if tg_op='DELETE' then perform private.lock_relationship_pair(old.blocker_id,old.blocked_id); return old; end if;
 perform private.lock_relationship_pair(new.blocker_id,new.blocked_id); return new;
end $$;
revoke all on function private.lock_block_follow_pair() from public,anon,authenticated,service_role;
create trigger lock_block_follow_pair before insert or delete on private.user_blocks
for each row execute function private.lock_block_follow_pair();

create function private.delete_blocked_follows() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 delete from private.user_follows f where
 (f.follower_id=new.blocker_id and f.followed_id=new.blocked_id) or
 (f.follower_id=new.blocked_id and f.followed_id=new.blocker_id);
 return new;
end $$;
revoke all on function private.delete_blocked_follows() from public,anon,authenticated,service_role;
create trigger delete_blocked_follows after insert on private.user_blocks
for each row execute function private.delete_blocked_follows();

-- The follow table is never written directly by authenticated clients.
-- This guard also covers trusted imports/maintenance: no blocked pair
-- may be inserted, and pair identity cannot be silently changed.
create function private.guard_user_follow_pair() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
 if tg_op='UPDATE' then
   if new.follower_id is distinct from old.follower_id or new.followed_id is distinct from old.followed_id then raise exception 'Relationship identity cannot be changed' using errcode='42501'; end if;
   return new;
 end if;
 perform private.lock_relationship_pair(new.follower_id,new.followed_id);
 if exists(select 1 from private.user_blocks b where
 (b.blocker_id=new.follower_id and b.blocked_id=new.followed_id) or
 (b.blocker_id=new.followed_id and b.blocked_id=new.follower_id)) then
   raise exception 'Relationship unavailable' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_user_follow_pair() from public,anon,authenticated,service_role;
create trigger guard_user_follow_pair before insert or update on private.user_follows
for each row execute function private.guard_user_follow_pair();

-- Public profile state is actor-specific, not an inbound follower list.
-- Mutual is true only when both directional relationships are present.
-- A blocked or unpublished profile gets no follow control.
create function public.profile_follow_state(p_handle text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; following boolean; mutual boolean; begin
 if caller is null then return null; end if;
 target:=private.visible_profile_id(p_handle);
 if target is null or caller=target or private.interaction_blocked(target) then return null; end if;
 select exists(select 1 from private.user_follows where follower_id=caller and followed_id=target) into following;
 if not following and not private.follow_creation_enabled() then return null; end if;
 select following and exists(select 1 from private.user_follows where follower_id=target and followed_id=caller) into mutual;
 return jsonb_build_object('following',following,'mutual',mutual,'can_follow',private.follow_creation_enabled());
end $$;
revoke all on function public.profile_follow_state(text) from public,anon,authenticated,service_role;
grant execute on function public.profile_follow_state(text) to authenticated;

create function public.set_profile_follow(p_handle text,p_following boolean) returns jsonb
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; mutual boolean:=false; begin
 if caller is null or p_following is null then return null; end if;
 target:=private.visible_profile_id(p_handle);
 if target is null or target=caller then return null; end if;
 perform private.lock_relationship_pair(caller,target);
 if p_following then
   if not private.follow_creation_enabled() or private.interaction_blocked(target) then return null; end if;
   insert into private.user_follows(follower_id,followed_id) values(caller,target) on conflict do nothing;
   select exists(select 1 from private.user_follows where follower_id=target and followed_id=caller) into mutual;
 else
   delete from private.user_follows where follower_id=caller and followed_id=target;
 end if;
 return jsonb_build_object('following',p_following,'mutual',mutual,'can_follow',private.follow_creation_enabled() and not private.interaction_blocked(target));
end $$;
revoke all on function public.set_profile_follow(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_profile_follow(text,boolean) to authenticated;

-- Private owner counts only. No incoming identities, public counts, or
-- exposure of unpublished profiles. Unfollow by stable ID remains possible
-- from the owner's outgoing list after a handle change or unpublication.
create function public.my_follow_management_available() returns boolean
language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and (private.follow_creation_enabled() or exists(
 select 1 from private.user_follows where follower_id=auth.uid() or followed_id=auth.uid()
)) $$;
revoke all on function public.my_follow_management_available() from public,anon,authenticated,service_role;
grant execute on function public.my_follow_management_available() to authenticated;
create function public.my_follow_counts() returns table(followers bigint,following bigint)
language sql stable security definer set search_path=''
as $$ select
 (select count(*) from private.user_follows where followed_id=auth.uid()),
 (select count(*) from private.user_follows where follower_id=auth.uid())
 where auth.uid() is not null $$;
revoke all on function public.my_follow_counts() from public,anon,authenticated,service_role;
grant execute on function public.my_follow_counts() to authenticated;

create function public.my_following_profiles() returns table(followed_id uuid,handle text,public_name text,followed_at timestamptz,mutual boolean)
language sql stable security definer set search_path=''
as $$ select f.followed_id,d.handle,d.public_name,f.created_at,
 exists(select 1 from private.user_follows back where back.follower_id=f.followed_id and back.followed_id=auth.uid())
 from private.user_follows f left join public.public_profile_drafts d on d.user_id=f.followed_id and d.published and d.publication_consent_at is not null
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version)
 where f.follower_id=auth.uid() order by f.created_at desc,f.followed_id $$;
revoke all on function public.my_following_profiles() from public,anon,authenticated,service_role;
grant execute on function public.my_following_profiles() to authenticated;
create function public.unfollow_my_profile_user(p_user uuid) returns boolean
language plpgsql security definer set search_path=''
as $$ begin
 if auth.uid() is null or p_user is null or p_user=auth.uid() then return false; end if;
 perform private.lock_relationship_pair(auth.uid(),p_user);
 delete from private.user_follows where follower_id=auth.uid() and followed_id=p_user;
 return found;
end $$;
revoke all on function public.unfollow_my_profile_user(uuid) from public,anon,authenticated,service_role;
grant execute on function public.unfollow_my_profile_user(uuid) to authenticated;

commit;
