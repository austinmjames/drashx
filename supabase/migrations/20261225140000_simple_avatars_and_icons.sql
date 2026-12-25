-- #332: one avatar maker and one project icon maker. Every saved avatar and project icon goes back to the plain
-- default, and the five stages of the old makers are removed. Approved by the owner before launch.
--
-- Impact: clears public_profile_drafts.avatar_style (and its two visibility flags), avatars waiting for an email
--   confirmation, project_badges, and the icon on published project pages. Nothing is unpublished. Names, bios, photos,
--   projects, commentary, translations and articles are not touched. The previous app version keeps reading, but cannot
--   save an avatar or a new icon after this runs, so release the matching app right after it.
-- Before running, keep a copy: select user_id,avatar_style,show_avatar_public,show_avatar_project from
--   public.public_profile_drafts where avatar_style is not null; select * from public.project_badges;
--   select project_id,badge from private.project_publications where badge is not null.
-- Rollback: the previous app reads the empty values as its own defaults, so it can be redeployed alone. Old choices only
--   come back from that copy, after restoring the previous checks from 20261224080001 and 20261224030000.
begin;

-- Avatars.
update public.public_profile_drafts set avatar_style=null,show_avatar_public=false,show_avatar_project=false where avatar_style is not null;
delete from private.registration_avatar_pending;
alter table public.public_profile_drafts drop constraint profile_avatar_style_valid;
alter table private.registration_avatar_pending drop constraint registration_avatar_pending_recipe_check, drop constraint registration_avatar_no_legacy_studio;

-- Known questions with short plain answers. The app knows the exact choices and shows the default for anything else,
-- so new artwork does not need a migration.
create or replace function private.valid_custom_avatar_recipe(r jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare fields constant text[]:=array['face','skin','marks','age','blush','noseSize','hair','hairColor','beard','mustache','sidelocks','brows','browHeight','eyes','eyeSize','mouth','mouthSize','glasses','hat','hatColor','outfit','outfitColor','necklace','ears','extra','background'];
begin
 if r is null or jsonb_typeof(r)<>'object' then return false;end if;
 return r ?& fields and r-fields='{}'::jsonb
  and not exists(select 1 from jsonb_each(r) e where jsonb_typeof(e.value)<>'string' or e.value#>>'{}' !~ '^[a-z0-9-]{1,24}$');
end $$;
alter table public.public_profile_drafts add constraint profile_avatar_style_valid check (avatar_style is null or private.valid_custom_avatar_recipe(avatar_style));
alter table private.registration_avatar_pending add constraint registration_avatar_pending_recipe_check check (private.valid_custom_avatar_recipe(recipe));

create or replace function private.guard_custom_avatar_creation() returns trigger language plpgsql security invoker set search_path='' as $$ begin
 if new.avatar_style is null or (tg_op='UPDATE' and new.avatar_style is not distinct from old.avatar_style) then return new;end if;
 if not private.custom_avatar_enabled() then raise exception 'Custom avatar editing is not enabled' using errcode='55000';end if;
 return new;
end $$;
create or replace function public.registration_custom_avatar_available() returns boolean language sql stable security definer set search_path='' as $$
 select private.custom_avatar_enabled() and coalesce((select enabled from private.registration_avatar_controls where singleton),false)
$$;
create or replace function private.capture_registration_avatar() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen jsonb; confirmed boolean:=nullif(to_jsonb(new)->>'email_confirmed_at','') is not null;
begin
 if tg_op='INSERT' then
  if not public.registration_custom_avatar_available() then return new;end if;
  chosen:=new.raw_user_meta_data->'drashx_registration_avatar';
  if chosen is null or pg_column_size(chosen)>4096 or not private.valid_custom_avatar_recipe(chosen) then return new;end if;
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
   -- reject an unrelated auth context or the maker was just paused.
   null;
  end;
 end if;
 return new;
end $$;
-- Sign-up no longer offers the old single icon as an avatar.
create or replace function private.insert_profile_for_user() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen text;
begin
 chosen:=nullif(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'collaboration_name',''),'[[:space:]]+',' ','g')),'');
 if char_length(chosen)>80 or chosen ~ '[[:cntrl:]]' then chosen:=null;end if;
 insert into public.profiles(id,full_name,religion,details_prompted_at,collaboration_name)
 select new.id,parsed.full_name,parsed.religion,parsed.details_prompted_at,chosen
 from private.profile_from_metadata(new.raw_user_meta_data) parsed on conflict(id) do nothing;
 return new;
end $$;
drop function public.registration_custom_avatar_redesign_available();
drop function public.profile_custom_avatar_redesign_capability();
drop function public.profile_custom_avatar_studio_capability();
drop function public.profile_custom_avatar_slots_capability();
drop function public.profile_custom_avatar_expanded_capability();
drop function private.valid_custom_avatar_recipe_before_redesign(jsonb);
drop function private.valid_custom_avatar_recipe_before_studio(jsonb);
drop function private.custom_avatar_redesign_enabled();
drop function private.custom_avatar_studio_enabled();
drop function private.custom_avatar_slots_enabled();
drop function private.custom_avatar_expanded_enabled();
drop table private.custom_avatar_redesign_controls;
drop table private.custom_avatar_studio_controls;
drop table private.custom_avatar_slots_controls;
drop table private.custom_avatar_expanded_controls;

-- Project icons. The public copy is cleared here rather than by its trigger, which needs a signed-in owner. The page's
-- revision stays the same, so what the owner approved to be public stays public.
alter table public.project_badges disable trigger sync_public_project_badge;
delete from public.project_badges;
alter table public.project_badges enable trigger sync_public_project_badge;
update private.project_publications set badge=null where badge is not null;
drop trigger guard_project_icon_config on public.project_badges;
drop function private.guard_project_icon_config();
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'fill',fill,'symbol',symbol,'ink',ink,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
alter table public.project_badges drop column icon_config,
 drop constraint project_badges_shape_check, drop constraint project_badges_fill_check,
 drop constraint project_badges_symbol_check, drop constraint project_badges_ink_check;
-- Plain names, as for avatars: the app knows the exact shapes, colors and symbols.
alter table public.project_badges
 add constraint project_badges_shape_check check (shape ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_fill_check check (fill ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_symbol_check check (symbol ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_ink_check check (ink ~ '^[a-z0-9-]{1,32}$');
drop function public.project_icon_builder_available();
drop table private.project_icon_builder_controls;

commit;
