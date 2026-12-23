-- #381 expanded illustrated wardrobe and expressions; retain exact v1 recipes.
-- Creation of v2 recipes is separately default-off until protected UX QA.
begin;
create table private.custom_avatar_expanded_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.custom_avatar_expanded_controls default values;
alter table private.custom_avatar_expanded_controls enable row level security;
revoke all on private.custom_avatar_expanded_controls from public,anon,authenticated,service_role;
create function private.custom_avatar_expanded_enabled() returns boolean language sql stable security definer set search_path='' as $$ select private.custom_avatar_enabled() and coalesce((select enabled from private.custom_avatar_expanded_controls where singleton),false) $$;
revoke all on function private.custom_avatar_expanded_enabled() from public,anon,authenticated,service_role;
grant execute on function private.custom_avatar_expanded_enabled() to authenticated,service_role;
create function public.profile_custom_avatar_expanded_capability() returns boolean language sql stable security invoker set search_path='' as $$ select auth.uid() is not null and private.custom_avatar_expanded_enabled() $$;
revoke all on function public.profile_custom_avatar_expanded_capability() from public,anon,authenticated,service_role;
grant execute on function public.profile_custom_avatar_expanded_capability() to authenticated;
create or replace function private.valid_custom_avatar_recipe(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $$ select coalesce(((
 jsonb_typeof(r)='object' and r ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background']
 and r-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background']='{}'::jsonb
 and r->>'kind'='custom' and r->'version'='1'::jsonb
 and r->>'presentation' in ('neutral','masculine','feminine')
 and r->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and r->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and r->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket')
 and r->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and r->>'eyes' in ('almond','round','narrow','happy','wide')
 and r->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and r->>'nose' in ('small','rounded','straight','broad','long')
 and r->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and r->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids')
 and r->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and r->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee')
 and r->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and r->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and r->>'earrings' in ('none','stud','hoop','drop')
 and r->>'necklace' in ('none','chain','pendant')
 and r->>'jewelryColor' in ('gold','silver')
 and r->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip')
 and r->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora')
 and r->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and r->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
 ) or (
jsonb_typeof(r)='object' and r ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression']
 and r-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression']='{}'::jsonb
 and r->>'kind'='custom' and r->'version'='2'::jsonb
 and r->>'presentation' in ('neutral','masculine','feminine')
 and r->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and r->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and r->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket','hoodie','suit-open','suit-tie','tallit','kittel','pastor-robe','clerical-shirt','cassock','missionary-shirt','thobe','abaya','burqa')
 and r->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and r->>'eyes' in ('almond','round','narrow','happy','wide')
 and r->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and r->>'nose' in ('small','rounded','straight','broad','long')
 and r->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and r->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids','buzz-cut','bob','ponytail','afro','locs')
 and r->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and r->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee','long-beard','handlebar')
 and r->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white')
 and r->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and r->>'earrings' in ('none','stud','hoop','drop')
 and r->>'necklace' in ('none','chain','pendant')
 and r->>'jewelryColor' in ('gold','silver')
 and r->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip','headphones','necktie','name-badge')
 and r->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora','kufi','hijab','tichel','biretta','nun-veil','zucchetto')
 and r->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and r->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
 and r->>'faceShape' in ('automatic','oval','round','square','heart','long')
 and r->>'expression' in ('automatic','calm','happy','thoughtful','serious','surprised')
) or (
jsonb_typeof(r)='object' and r ?& array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression','peyot','lipstick','lipstickColor','freckles','mole','eyebrowThickness','eyebrowShape']
 and r-array['kind','version','presentation','ageAppearance','skin','shirt','shirtColor','eyes','eyeColor','nose','mouth','hair','hairColor','facialHair','facialHairColor','glasses','earrings','necklace','jewelryColor','accessory','headwear','headwearColor','background','faceShape','expression','peyot','lipstick','lipstickColor','freckles','mole','eyebrowThickness','eyebrowShape']='{}'::jsonb
 and r->>'kind'='custom' and r->'version'='2'::jsonb
 and r->>'presentation' in ('neutral','masculine','feminine')
 and r->>'ageAppearance' in ('youth','adult','middle-aged','senior')
 and r->>'skin' in ('porcelain','fair','warm-light','medium','olive','tan','warm-brown','deep','rich-deep')
 and r->>'shirt' in ('t-shirt','button-up','polo','sweater','jacket','hoodie','suit-open','suit-tie','tallit','kittel','pastor-robe','clerical-shirt','cassock','missionary-shirt','thobe','abaya','burqa')
 and r->>'shirtColor' in ('navy','charcoal','olive','burgundy','cream','ochre','teal','lavender','rust','white')
 and r->>'eyes' in ('almond','round','narrow','happy','wide','upturned','downturned','hooded','monolid','deep-set')
 and r->>'eyeColor' in ('brown','hazel','green','blue','gray','black')
 and r->>'nose' in ('small','rounded','straight','broad','long')
 and r->>'mouth' in ('neutral','smile','soft-smile','full','thin')
 and r->>'hair' in ('bald','short','wavy','curly','sidelocks','long','bun','braids','buzz-cut','bob','ponytail','afro','locs','side-part','crew-cut','undercut','slicked-back','shoulder-length','pixie')
 and r->>'hairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white','salt-pepper','white-gray','red')
 and r->>'facialHair' in ('none','mustache','short-beard','full-beard','stubble','goatee','long-beard','handlebar','connected-beard','sideburns','horseshoe','pencil-mustache','chevron-mustache')
 and r->>'facialHairColor' in ('black','espresso','brown','chestnut','auburn','blond','silver','white','salt-pepper','white-gray','red')
 and r->>'glasses' in ('none','round-wire','rectangular','horn-rimmed','sunglasses')
 and r->>'earrings' in ('none','stud','hoop','drop')
 and r->>'necklace' in ('none','chain','pendant','cross','star-of-david','crescent-moon')
 and r->>'jewelryColor' in ('gold','silver')
 and r->>'accessory' in ('none','bow-tie','scarf','hearing-aid','hair-clip','headphones','necktie','name-badge')
 and r->>'headwear' in ('none','kippah','shtreimel','papal-mitre','burqa','niqab','turban','headscarf','cap','beanie','fedora','kufi','hijab','tichel','biretta','nun-veil','zucchetto')
 and r->>'headwearColor' in ('black','brown','navy','cream','burgundy','gray','white','olive','gold','blue')
 and r->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan','plain-white','plain-gray','plain-sand','pastel-mint','pastel-lilac','pastel-pink','pastel-sky','pastel-lemon','gradient-dawn','gradient-ocean','gradient-lavender','gradient-sunset','gradient-forest','gradient-slate')
 and r->>'faceShape' in ('automatic','oval','round','square','heart','long')
 and r->>'expression' in ('automatic','calm','happy','thoughtful','serious','surprised')
 and r->>'peyot' in ('none','short','medium','long')
 and r->>'lipstick' in ('none','lipstick')
 and r->>'lipstickColor' in ('rose','red','berry','plum','coral','nude')
 and r->>'freckles' in ('none','light','many')
 and r->>'mole' in ('none','left-cheek','right-cheek','near-lip')
 and r->>'eyebrowThickness' in ('natural','thin','medium','thick')
 and r->>'eyebrowShape' in ('natural','straight','arched','rounded','angled')
)),false) $$;
create or replace function private.guard_custom_avatar_creation() returns trigger language plpgsql security invoker set search_path='' as $$ begin
 if tg_op='UPDATE' and new.avatar_style is not distinct from old.avatar_style then return new; end if;
 if new.avatar_style->>'kind'='custom' and not private.custom_avatar_enabled() then raise exception 'Custom avatar editing is not enabled' using errcode='55000'; end if;
 if new.avatar_style->>'kind'='custom' and new.avatar_style->'version'='2'::jsonb and not private.custom_avatar_expanded_enabled() then raise exception 'Expanded avatar editing is not enabled' using errcode='55000'; end if;
 return new;
end $$;
commit;
