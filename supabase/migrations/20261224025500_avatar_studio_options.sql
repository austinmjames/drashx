-- Add an optional studio palette without rewriting existing v1/v2 recipes.
begin;
create table private.custom_avatar_studio_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.custom_avatar_studio_controls default values;
alter table private.custom_avatar_studio_controls enable row level security;
revoke all on private.custom_avatar_studio_controls from public,anon,authenticated,service_role;
create function private.custom_avatar_studio_enabled() returns boolean language sql stable security definer set search_path='' as $$ select private.custom_avatar_slots_enabled() and coalesce((select enabled from private.custom_avatar_studio_controls where singleton),false) $$;
revoke all on function private.custom_avatar_studio_enabled() from public,anon,authenticated,service_role;
grant execute on function private.custom_avatar_studio_enabled() to authenticated,service_role;
create function public.profile_custom_avatar_studio_capability() returns boolean language sql stable security invoker set search_path='' as $$ select auth.uid() is not null and private.custom_avatar_studio_enabled() $$;
revoke all on function public.profile_custom_avatar_studio_capability() from public,anon,authenticated,service_role;
grant execute on function public.profile_custom_avatar_studio_capability() to authenticated;
create function private.valid_custom_avatar_recipe_before_studio(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $$
with slots as (select r as raw,coalesce(r ?| array['audio','neckwear','badge','hairAccessory'],false) as has_slots),
normalized as (
 select raw,has_slots,case when has_slots then
 (raw-array['audio','neckwear','badge','hairAccessory'])
 || case when raw->>'freckles' in ('6-light','6-dark','12-light','12-dark','18-light','18-dark','24-light','24-dark') then jsonb_build_object('freckles','none') else '{}'::jsonb end
 || case when raw->>'earrings' in ('gauge-medium','gauge-large') then jsonb_build_object('earrings','stud') else '{}'::jsonb end
 || case when raw->>'hair' in ('mohawk','mullet','man-bun') then jsonb_build_object('hair','short') else '{}'::jsonb end
 || case when raw->>'hairColor' in ('vibrant-red','pink','blue','green','black-red','black-pink','black-blue','black-green') then jsonb_build_object('hairColor','black') else '{}'::jsonb end
 else raw end as base_recipe from slots
)
select coalesce((not has_slots or (
 raw ?& array['audio','neckwear','badge','hairAccessory','peyot']
 and raw->'version'='2'::jsonb and raw->>'accessory'='none'
 and raw->>'audio' in ('none','headphones','hearing-aid')
 and raw->>'neckwear' in ('none','necktie','bow-tie','scarf')
 and raw->>'badge' in ('none','name-badge')
 and raw->>'hairAccessory' in ('none','hair-clip')
)) and (coalesce(((
 jsonb_typeof(base_recipe)='object' and base_recipe ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background']
 and base_recipe-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background']='{}'::jsonb
 and base_recipe->>'kind'='custom' and base_recipe->'version'='1'::jsonb
 and base_recipe->>'presentation' in ('neutral','masculine','feminine')
 and base_recipe->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and base_recipe->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and base_recipe->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket')
 and base_recipe->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and base_recipe->>'eyes' in ('almond','round','narrow','happy','wide')
 and base_recipe->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and base_recipe->>'nose' in ('small','rounded','straight','broad','long')
 and base_recipe->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and base_recipe->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids')
 and base_recipe->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and base_recipe->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee')
 and base_recipe->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and base_recipe->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and base_recipe->>'earrings' in ('none','stud','hoop','drop')
 and base_recipe->>'necklace' in ('none','chain','pendant')
 and base_recipe->>'jewelryColor' in ('gold','silver')
 and base_recipe->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip')
 and base_recipe->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora')
 and base_recipe->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and base_recipe->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
 ) or (
jsonb_typeof(base_recipe)='object' and base_recipe ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression']
 and base_recipe-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression']='{}'::jsonb
 and base_recipe->>'kind'='custom' and base_recipe->'version'='2'::jsonb
 and base_recipe->>'presentation' in ('neutral','masculine','feminine')
 and base_recipe->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and base_recipe->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and base_recipe->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket','hoodie','suit-open','suit-tie','tallit','kittel','pastor-robe','clerical-shirt','cassock','missionary-shirt','thobe','abaya','burqa')
 and base_recipe->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and base_recipe->>'eyes' in ('almond','round','narrow','happy','wide')
 and base_recipe->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and base_recipe->>'nose' in ('small','rounded','straight','broad','long')
 and base_recipe->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and base_recipe->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids','buzz-cut','bob','ponytail','afro','locs')
 and base_recipe->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and base_recipe->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee','long-beard','handlebar')
 and base_recipe->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and base_recipe->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and base_recipe->>'earrings' in ('none','stud','hoop','drop')
 and base_recipe->>'necklace' in ('none','chain','pendant')
 and base_recipe->>'jewelryColor' in ('gold','silver')
 and base_recipe->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip','headphones','necktie','name-badge')
 and base_recipe->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora','kufi','hijab','tichel','biretta','nun-veil','zucchetto')
 and base_recipe->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and base_recipe->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
 and base_recipe->>'faceShape' in ('automatic','oval','round','square','heart','long')
 and base_recipe->>'expression' in ('automatic','calm','happy','thoughtful','serious','surprised')
) or (
jsonb_typeof(base_recipe)='object' and base_recipe ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression','peyot','lipstick','lipstickColor','freckles','mole','eyebrowThickness','eyebrowShape']
 and base_recipe-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression','peyot','lipstick','lipstickColor','freckles','mole','eyebrowThickness','eyebrowShape']='{}'::jsonb
 and base_recipe->>'kind'='custom' and base_recipe->'version'='2'::jsonb
 and base_recipe->>'presentation' in ('neutral','masculine','feminine')
 and base_recipe->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and base_recipe->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and base_recipe->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket','hoodie','suit-open','suit-tie','tallit','kittel','pastor-robe','clerical-shirt','cassock','missionary-shirt','thobe','abaya','burqa')
 and base_recipe->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and base_recipe->>'eyes' in ('almond','round','narrow','happy','wide','upturned','downturned','hooded','monolid','deep-set')
 and base_recipe->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and base_recipe->>'nose' in ('small','rounded','straight','broad','long')
 and base_recipe->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and base_recipe->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids','buzz-cut','bob','ponytail','afro','locs','side-part','crew-cut','undercut','slicked-back','shoulder-length','pixie')
 and base_recipe->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white','salt-pepper','white-gray','red')
 and base_recipe->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee','long-beard','handlebar','connected-beard','sideburns','horseshoe','pencil-mustache','chevron-mustache')
 and base_recipe->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white','salt-pepper','white-gray','red')
 and base_recipe->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and base_recipe->>'earrings' in ('none','stud','hoop','drop')
 and base_recipe->>'necklace' in ('none','chain','pendant','cross','star-of-david','crescent-moon')
 and base_recipe->>'jewelryColor' in ('gold','silver')
 and base_recipe->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip','headphones','necktie','name-badge')
 and base_recipe->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora','kufi','hijab','tichel','biretta','nun-veil','zucchetto','kippah-large')
 and base_recipe->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and base_recipe->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan','plain-white','plain-gray','plain-sand','pastel-mint','pastel-lilac','pastel-pink','pastel-sky','pastel-lemon','gradient-dawn','gradient-ocean','gradient-lavender','gradient-sunset','gradient-forest','gradient-slate','gradient-rainbow')
 and base_recipe->>'faceShape' in ('automatic','oval','round','square','heart','long')
 and base_recipe->>'expression' in ('automatic','calm','happy','thoughtful','serious','surprised')
 and base_recipe->>'peyot' in ('none','short','medium','long')
 and base_recipe->>'lipstick' in ('none','lipstick')
 and base_recipe->>'lipstickColor' in ('rose','red','berry','plum','coral','nude')
 and base_recipe->>'freckles' in ('none','light','many')
 and base_recipe->>'mole' in ('none','left-cheek','right-cheek','near-lip')
 and base_recipe->>'eyebrowThickness' in ('natural','thin','medium','thick')
 and base_recipe->>'eyebrowShape' in ('natural','straight','arched','rounded','angled')
)),false)),false) from normalized $$;
revoke all on function private.valid_custom_avatar_recipe_before_studio(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.valid_custom_avatar_recipe_before_studio(jsonb) to authenticated,service_role;
create or replace function private.valid_custom_avatar_recipe(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $$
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
create or replace function private.guard_custom_avatar_creation() returns trigger language plpgsql security invoker set search_path='' as $$ begin
 if tg_op='UPDATE' and new.avatar_style is not distinct from old.avatar_style then return new; end if;
 if new.avatar_style->>'kind'='custom' and not private.custom_avatar_enabled() then raise exception 'Custom avatar editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style->'version'='2'::jsonb and not private.custom_avatar_expanded_enabled() then raise exception 'Expanded avatar editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style ?| array['audio','neckwear','badge','hairAccessory'] and not private.custom_avatar_slots_enabled() then raise exception 'Accessory editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style ? 'shirtSecondaryColor' and not private.custom_avatar_studio_enabled() then raise exception 'Avatar studio editing is not enabled' using errcode='55000'; end if;
 return new;
end $$;
-- Signup remains the previously approved slots-only capability even if studio
-- editing is enabled later. Direct Auth metadata cannot bypass this boundary.
alter table private.registration_avatar_pending add constraint registration_avatar_no_studio check (not recipe ? 'shirtSecondaryColor');
create or replace function private.capture_registration_avatar() returns trigger language plpgsql security definer set search_path='' as $$
declare chosen jsonb; confirmed boolean:=nullif(to_jsonb(new)->>'email_confirmed_at','') is not null;
begin
 if tg_op='INSERT' then
  if not public.registration_custom_avatar_available() then return new;end if;
  chosen:=new.raw_user_meta_data->'drashx_registration_avatar';
  if chosen is null or pg_column_size(chosen)>4096 or not private.valid_custom_avatar_recipe_before_studio(chosen)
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
commit;
