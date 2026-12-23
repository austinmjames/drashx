-- #469: optional illustrated registration avatar. Capture only a newly
-- inserted auth account's validated choice, then consume only on verification.
begin;
create table private.registration_avatar_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.registration_avatar_controls default values;
alter table private.registration_avatar_controls enable row level security;
revoke all on private.registration_avatar_controls from public,anon,authenticated,service_role;
create table private.registration_avatar_pending(
 user_id uuid primary key references auth.users(id) on delete cascade,
 recipe jsonb not null check(private.valid_custom_avatar_recipe(recipe) and recipe->>'kind'='custom' and recipe ?& array['audio','neckwear','badge','hairAccessory'])
);
alter table private.registration_avatar_pending enable row level security;
revoke all on private.registration_avatar_pending from public,anon,authenticated,service_role;
create function public.registration_custom_avatar_available() returns boolean language sql stable security definer set search_path='' as $$
 select private.custom_avatar_slots_enabled() and coalesce((select enabled from private.registration_avatar_controls where singleton),false)
$$;
revoke all on function public.registration_custom_avatar_available() from public,anon,authenticated,service_role;
grant execute on function public.registration_custom_avatar_available() to anon,authenticated;
create function private.capture_registration_avatar() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen jsonb; confirmed boolean:=nullif(to_jsonb(new)->>'email_confirmed_at','') is not null;
begin
 if tg_op='INSERT' then
  if not public.registration_custom_avatar_available() then return new;end if;
  chosen:=new.raw_user_meta_data->'drashx_registration_avatar';
  if chosen is null or pg_column_size(chosen)>4096 or not private.valid_custom_avatar_recipe(chosen)
   or not chosen ?& array['audio','neckwear','badge','hairAccessory'] then return new;end if;
  insert into private.registration_avatar_pending(user_id,recipe) values(new.id,chosen) on conflict do nothing;
 elsif not confirmed or nullif(to_jsonb(old)->>'email_confirmed_at','') is not null then
  return new;
 end if;
 if not confirmed then return new;end if;
 -- The verified UUID is the only key; current editable metadata is ignored.
 delete from private.registration_avatar_pending where user_id=new.id returning recipe into chosen;
 if chosen is not null and public.registration_custom_avatar_available() and private.invitation_confirmed_account(new.id) then
  begin
   insert into public.public_profile_drafts(user_id,handle,avatar_style,show_avatar_public,show_avatar_project)
   values(new.id,private.ensure_username(new.id),chosen,true,true) on conflict(user_id) do nothing;
  exception when insufficient_privilege or object_not_in_prerequisite_state then
   -- Optional styling must never block confirmation when identity guards
   -- reject an unrelated auth context or a capability was just paused.
   null;
  end;
 end if;
 return new;
end $$;
revoke all on function private.capture_registration_avatar() from public,anon,authenticated,service_role;
do $$ begin if exists(select 1 from pg_roles where rolname='supabase_auth_admin') then
 grant execute on function private.capture_registration_avatar() to supabase_auth_admin;
end if;end $$;
-- Alphabetical trigger order follows the existing username/profile setup.
-- UPDATE uses row JSON rather than a column list to support the minimal CI auth stub.
create trigger zz_capture_registration_avatar after insert or update on auth.users for each row execute function private.capture_registration_avatar();
commit;
