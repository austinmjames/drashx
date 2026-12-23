-- #381 versioned deterministic illustrated avatar recipes. Presets and
-- existing photos remain compatible; new custom creation defaults off.
begin;
create table private.custom_avatar_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.custom_avatar_controls(singleton,enabled) values(true,false);
alter table private.custom_avatar_controls enable row level security;
revoke all on private.custom_avatar_controls from public,anon,authenticated,service_role;
create function private.custom_avatar_enabled() returns boolean
language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.custom_avatar_controls where singleton),false) $$;
revoke all on function private.custom_avatar_enabled() from public,anon,authenticated,service_role;
grant execute on function private.custom_avatar_enabled() to authenticated,service_role;
create function public.profile_custom_avatar_capability() returns boolean
language sql stable security invoker set search_path=''
as $$ select auth.uid() is not null and private.custom_avatar_enabled() $$;
revoke all on function public.profile_custom_avatar_capability() from public,anon,authenticated,service_role;
grant execute on function public.profile_custom_avatar_capability() to authenticated;

-- Pure allowlist; no coordinates, arbitrary SVG/HTML, URL or identity
-- metadata. Every recipe contains exactly the versioned styling fields.
create function private.valid_custom_avatar_recipe(r jsonb) returns boolean
language sql immutable security invoker set search_path=''
as $$ select coalesce((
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
 ),false) $$;
revoke all on function private.valid_custom_avatar_recipe(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.valid_custom_avatar_recipe(jsonb) to authenticated,service_role;

alter table public.public_profile_drafts drop constraint profile_avatar_style_valid,
 add constraint profile_avatar_style_valid check (avatar_style is null or private.valid_custom_avatar_recipe(avatar_style) or (
  jsonb_typeof(avatar_style)='object' and avatar_style ?& array['background','foreground','icon','letter']
  and avatar_style-array['background','foreground','icon','letter']='{}'::jsonb
  and avatar_style->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
  and avatar_style->>'foreground' in ('navy','plum','forest','umber','charcoal','black')
  and avatar_style->>'icon' in ('user','book','scroll','leaf','star','flame','sparkles','feather','shield','letter')
  and ((avatar_style->>'icon'='letter' and jsonb_typeof(avatar_style->'letter')='string'
       and char_length(avatar_style->>'letter')=1 and avatar_style->>'letter' ~ '^[[:alpha:]]$')
    or (avatar_style->>'icon'<>'letter' and avatar_style->'letter'='null'::jsonb))
 ) is true);

-- A closed creation/editing gate still allows existing valid recipes to
-- remain displayed and be removed or replaced by a preset. Protect even
-- direct API writes; unrelated profile edits remain possible.
create function private.guard_custom_avatar_creation() returns trigger language plpgsql security invoker set search_path=''
as $$ begin
 if tg_op='UPDATE' and new.avatar_style is not distinct from old.avatar_style then return new; end if;
 if new.avatar_style->>'kind'='custom' and not private.custom_avatar_enabled() then
  raise exception 'Custom avatar editing is not enabled' using errcode='55000';
 end if;
 return new;
end $$;
revoke all on function private.guard_custom_avatar_creation() from public,anon,authenticated,service_role;
create trigger guard_custom_avatar_creation before insert or update of avatar_style on public.public_profile_drafts
for each row execute function private.guard_custom_avatar_creation();
commit;
