-- #332: one avatar maker and one project icon maker. Every saved avatar and project icon goes back to the plain
-- default. Approved by the owner before launch.
--
-- Nothing is lost: private.look_before_reset keeps each old avatar, icon and published icon, and the definition of every
--   function and check replaced here and in 20261225150000. The old makers' other functions, switches and columns stay in
--   place, unused. A later migration removes them and the copies once the new makers have settled.
-- Impact: clears public_profile_drafts.avatar_style (and its two visibility flags), avatars waiting for an email
--   confirmation, project_badges, and the icon on published project pages. Nothing is unpublished. Names, bios, photos,
--   projects, commentary, translations and articles are not touched. The previous app version keeps reading, but cannot
--   save an avatar or a new icon after this runs, so release the matching app right after it.
-- Undo: supabase/review/launch-reset-undo.sql puts the old choices, functions and checks back, whether or not
--   20261225150000 has run. Avatars and icons made in the new makers are dropped by it.
begin;

-- The copies. They go when the account or project goes. Only the database owner can read them.
create table private.look_before_reset(
 kind text not null check (kind in ('avatar','pending','icon','published','function','check')),
 name text not null,
 user_id uuid references auth.users(id) on delete cascade,
 project_id bigint references public.projects(id) on delete cascade,
 saved jsonb not null,
 primary key(kind,name));
create index look_before_reset_user on private.look_before_reset(user_id);
create index look_before_reset_project on private.look_before_reset(project_id);
alter table private.look_before_reset enable row level security;
revoke all on private.look_before_reset from public,anon,authenticated,service_role;
insert into private.look_before_reset(kind,name,user_id,saved)
 select 'avatar',user_id::text,user_id,jsonb_build_object('style',avatar_style,'public',show_avatar_public,'project',show_avatar_project)
 from public.public_profile_drafts where avatar_style is not null
 union all select 'pending',user_id::text,user_id,to_jsonb(p) from private.registration_avatar_pending p;
insert into private.look_before_reset(kind,name,project_id,saved)
 select 'icon',project_id::text,project_id,to_jsonb(b) from public.project_badges b
 union all select 'published',project_id::text,project_id,badge from private.project_publications where badge is not null;
insert into private.look_before_reset(kind,name,saved)
 select 'function',p.oid::regprocedure::text,to_jsonb(pg_get_functiondef(p.oid)) from pg_proc p where p.oid in (
  'private.valid_custom_avatar_recipe(jsonb)'::regprocedure,'private.guard_custom_avatar_creation()'::regprocedure,
  'public.registration_custom_avatar_available()'::regprocedure,'private.capture_registration_avatar()'::regprocedure,
  'private.insert_profile_for_user()'::regprocedure,'private.project_public_badge(bigint)'::regprocedure)
 union all select 'check',c.conname,jsonb_build_object('table',c.conrelid::regclass::text,'rule',pg_get_constraintdef(c.oid)) from pg_constraint c
 where (c.conrelid,c.conname) in (('public.public_profile_drafts'::regclass,'profile_avatar_style_valid'),
  ('private.registration_avatar_pending'::regclass,'registration_avatar_pending_recipe_check'),
  ('private.registration_avatar_pending'::regclass,'registration_avatar_no_legacy_studio'),
  ('public.project_badges'::regclass,'project_badges_shape_check'),('public.project_badges'::regclass,'project_badges_fill_check'),
  ('public.project_badges'::regclass,'project_badges_symbol_check'),('public.project_badges'::regclass,'project_badges_ink_check'));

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

-- Project icons. The public copy is cleared here rather than by its trigger, which needs a signed-in owner. The page's
-- revision stays the same, so what the owner approved to be public stays public.
alter table public.project_badges disable trigger sync_public_project_badge;
delete from public.project_badges;
alter table public.project_badges enable trigger sync_public_project_badge;
update private.project_publications set badge=null where badge is not null;
alter table public.project_badges disable trigger guard_project_icon_config;
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'fill',fill,'symbol',symbol,'ink',ink,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
alter table public.project_badges
 drop constraint project_badges_shape_check, drop constraint project_badges_fill_check,
 drop constraint project_badges_symbol_check, drop constraint project_badges_ink_check;
-- Plain names, as for avatars: the app knows the exact shapes, colors and symbols.
alter table public.project_badges
 add constraint project_badges_shape_check check (shape ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_fill_check check (fill ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_symbol_check check (symbol ~ '^[a-z0-9-]{1,32}$'),
 add constraint project_badges_ink_check check (ink ~ '^[a-z0-9-]{1,32}$');

commit;
