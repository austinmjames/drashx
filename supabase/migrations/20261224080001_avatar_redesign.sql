-- #528 additive redesign capability, disabled by default; no existing avatar rewrites.
begin;
create table private.custom_avatar_redesign_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.custom_avatar_redesign_controls default values;
alter table private.custom_avatar_redesign_controls enable row level security;
revoke all on private.custom_avatar_redesign_controls from public,anon,authenticated,service_role;
create function private.custom_avatar_redesign_enabled() returns boolean language sql stable security definer set search_path='' as $$ select private.custom_avatar_studio_enabled() and coalesce((select enabled from private.custom_avatar_redesign_controls where singleton),false) $$;
revoke all on function private.custom_avatar_redesign_enabled() from public,anon,authenticated,service_role;
grant execute on function private.custom_avatar_redesign_enabled() to authenticated,service_role;
create function public.profile_custom_avatar_redesign_capability() returns boolean language sql stable security invoker set search_path='' as $$ select auth.uid() is not null and private.custom_avatar_redesign_enabled() $$;
revoke all on function public.profile_custom_avatar_redesign_capability() from public,anon,authenticated,service_role;
grant execute on function public.profile_custom_avatar_redesign_capability() to authenticated;
create function public.registration_custom_avatar_redesign_available() returns boolean language sql stable security definer set search_path='' as $$ select public.registration_custom_avatar_available() and private.custom_avatar_redesign_enabled() $$;
revoke all on function public.registration_custom_avatar_redesign_available() from public,anon,authenticated,service_role;
grant execute on function public.registration_custom_avatar_redesign_available() to anon,authenticated;
create function private.valid_custom_avatar_recipe_before_redesign(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $$
 select case when jsonb_typeof(r)='object' and r ? 'shirtSecondaryColor' then coalesce(
 r ?& array['audio','neckwear','badge','hairAccessory','peyot','shirtColor','headwear','glasses','expression','shirtSecondaryColor']
 and r->'version'='2'::jsonb
 and jsonb_typeof(r->'shirtSecondaryColor')='string'
 and r->>'shirtSecondaryColor' in ('white','black','navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust')
 and jsonb_typeof(r->'shirtColor')='string'
 and jsonb_typeof(r->'headwear')='string'
 and jsonb_typeof(r->'glasses')='string'
 and jsonb_typeof(r->'expression')='string'
 and private.valid_custom_avatar_recipe_before_studio(
  (r-'shirtSecondaryColor')
  || case when r->>'shirtColor'='black' then jsonb_build_object('shirtColor','charcoal') else '{}'::jsonb end
  || case when r->>'headwear'='flat-cap' then jsonb_build_object('headwear','cap') else '{}'::jsonb end
  || case when r->>'glasses' in ('aviator','small-round','square','aviator-shades','round-shades','square-shades') then jsonb_build_object('glasses','none') else '{}'::jsonb end
  || case when r->>'expression' in ('smile','straight-face','smirk','open-smile') then jsonb_build_object('expression','automatic') else '{}'::jsonb end
 ),false)
 else private.valid_custom_avatar_recipe_before_studio(r) end
$$;
revoke all on function private.valid_custom_avatar_recipe_before_redesign(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.valid_custom_avatar_recipe_before_redesign(jsonb) to authenticated,service_role;
create or replace function private.valid_custom_avatar_recipe(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $$
 select case when jsonb_typeof(r)='object' and r ?| array['mustache','eyeSpacing','earSize','earShape','headwearSecondaryColor','playful','garment','halo','wings'] then coalesce(
 r ?& array['mustache','eyeSpacing','earSize','earShape','headwearSecondaryColor','playful','garment','halo','wings','shirtSecondaryColor']
 and r->>'presentation'='neutral'
 and jsonb_typeof(r->'mustache')='string' and r->>'mustache' in ('none','classic-mustache','pencil-mustache','chevron-mustache','handlebar','horseshoe','parted-mustache','walrus-mustache','stubble')
 and jsonb_typeof(r->'eyeSpacing')='string' and r->>'eyeSpacing' in ('close','normal','wide')
 and jsonb_typeof(r->'earSize')='string' and r->>'earSize' in ('small','medium','large')
 and jsonb_typeof(r->'earShape')='string' and r->>'earShape' in ('oval','round','pointed')
 and jsonb_typeof(r->'headwearSecondaryColor')='string' and r->>'headwearSecondaryColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and jsonb_typeof(r->'playful')='string' and r->>'playful' in ('none','shoulder-duck','cigar','party-horn','book-badge','sparkles')
 and jsonb_typeof(r->'garment')='string' and r->>'garment' in ('none','tallit')
 and jsonb_typeof(r->'halo')='string' and r->>'halo' in ('none','halo')
 and jsonb_typeof(r->'wings')='string' and r->>'wings' in ('none','angel-wings')
 and private.valid_custom_avatar_recipe_before_redesign(
 (r-array['mustache','eyeSpacing','earSize','earShape','headwearSecondaryColor','playful','garment','halo','wings'])
 || case when r->>'faceShape'='diamond' then jsonb_build_object('faceShape','oval') else '{}'::jsonb end
 || case when r->>'hair' in ('mid-fade','skin-fade-pomp','taper-fade-curls','textured-quiff','messy-short') then jsonb_build_object('hair','short') else '{}'::jsonb end
 || case when r->>'shirt' in ('blouse','robe','sweatshirt','blazer-tshirt','blazer-open-shirt','v-neck') then jsonb_build_object('shirt','t-shirt') else '{}'::jsonb end
 || case when r->>'headwear' in ('baseball-cap') then jsonb_build_object('headwear','cap') else '{}'::jsonb end
 || case when r->>'expression' in ('kissy-face') then jsonb_build_object('expression','smile') else '{}'::jsonb end
 || case when r->>'eyeColor' in ('pure-white') then jsonb_build_object('eyeColor','gray') else '{}'::jsonb end
 || case when r->>'eyeColor' in ('pure-black') then jsonb_build_object('eyeColor','black') else '{}'::jsonb end
 || case when r->>'mole' in ('under-lip','upper-cheek') then jsonb_build_object('mole','near-lip') else '{}'::jsonb end
 || case when r->>'audio' in ('earbuds') then jsonb_build_object('audio','headphones') else '{}'::jsonb end
 || case when r->>'neckwear' in ('necktie-red','necktie-black','necktie-white') then jsonb_build_object('neckwear','necktie') else '{}'::jsonb end
 || case when r->>'neckwear' in ('bow-tie-red','bow-tie-black','bow-tie-white') then jsonb_build_object('neckwear','bow-tie') else '{}'::jsonb end
 ),false)
 else private.valid_custom_avatar_recipe_before_redesign(r) end
$$;
create or replace function private.guard_custom_avatar_creation() returns trigger language plpgsql security invoker set search_path='' as $$ begin
 if tg_op='UPDATE' and new.avatar_style is not distinct from old.avatar_style then return new; end if;
 if new.avatar_style->>'kind'='custom' and not private.custom_avatar_enabled() then raise exception 'Custom avatar editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style->'version'='2'::jsonb and not private.custom_avatar_expanded_enabled() then raise exception 'Expanded avatar editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style ?| array['audio','neckwear','badge','hairAccessory'] and not private.custom_avatar_slots_enabled() then raise exception 'Accessory editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style ? 'shirtSecondaryColor' and not private.custom_avatar_studio_enabled() then raise exception 'Avatar studio editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style ?| array['mustache','eyeSpacing','earSize','earShape','headwearSecondaryColor','playful','garment','halo','wings'] and not private.custom_avatar_redesign_enabled() then raise exception 'Avatar redesign editing is not enabled' using errcode='55000'; end if;
 return new;
end $$;
alter table private.registration_avatar_pending drop constraint registration_avatar_no_studio;
alter table private.registration_avatar_pending add constraint registration_avatar_no_legacy_studio check (not recipe ? 'shirtSecondaryColor' or recipe ? 'mustache');
create or replace function private.capture_registration_avatar() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen jsonb; confirmed boolean:=nullif(to_jsonb(new)->>'email_confirmed_at','') is not null;
begin
 if tg_op='INSERT' then
  if not public.registration_custom_avatar_available() then return new;end if;
  chosen:=new.raw_user_meta_data->'drashx_registration_avatar';
  if chosen is null or pg_column_size(chosen)>4096 or not (case when chosen ? 'mustache' then public.registration_custom_avatar_redesign_available() and private.valid_custom_avatar_recipe(chosen) else private.valid_custom_avatar_recipe_before_studio(chosen) end)
   or not chosen ?& array['audio','neckwear','badge','hairAccessory'] then return new;end if;
  insert into private.registration_avatar_pending(user_id,recipe) values(new.id,chosen) on conflict do nothing;
 elsif not confirmed or nullif(to_jsonb(old)->>'email_confirmed_at','') is not null then
  return new;
 end if;
 if not confirmed then return new;end if;
 -- The verified UUID is the only key; current editable metadata is ignored.
 delete from private.registration_avatar_pending where user_id=new.id returning recipe into chosen;
 if chosen is not null and public.registration_custom_avatar_available() and (not chosen ? 'mustache' or public.registration_custom_avatar_redesign_available()) and private.invitation_confirmed_account(new.id) then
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
commit;
