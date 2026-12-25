-- #528 synthetic capability/validation: existing recipe survives pauses.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
do $$ declare old_recipe jsonb:='{"kind":"custom","version":2,"presentation":"neutral","ageAppearance":"adult","skin":"medium","shirt":"button-up","shirtColor":"navy","eyes":"almond","eyeColor":"brown","nose":"straight","mouth":"soft-smile","hair":"short","hairColor":"brown","facialHair":"none","facialHairColor":"brown","glasses":"none","earrings":"hoop","necklace":"none","jewelryColor":"gold","accessory":"none","headwear":"none","headwearColor":"navy","background":"blue","faceShape":"automatic","expression":"automatic","peyot":"none","lipstick":"none","lipstickColor":"rose","freckles":"none","mole":"none","eyebrowThickness":"natural","eyebrowShape":"natural","audio":"none","neckwear":"none","badge":"none","hairAccessory":"none"}'; new_recipe jsonb; k text;
begin
 new_recipe:=old_recipe||'{"shirtSecondaryColor":"white","faceShape":"diamond","presentation":"neutral","hair":"skin-fade-pomp","shirt":"blazer-open-shirt","headwear":"baseball-cap","expression":"kissy-face","eyeColor":"pure-white","mole":"under-lip","audio":"earbuds","neckwear":"bow-tie-white","mustache":"classic-mustache","eyeSpacing":"wide","earSize":"large","earShape":"pointed","headwearSecondaryColor":"gold","playful":"shoulder-duck","garment":"tallit","halo":"halo","wings":"angel-wings"}';
 if not private.valid_custom_avatar_recipe(old_recipe) or not private.valid_custom_avatar_recipe(new_recipe) then raise exception 'old or redesign recipe invalid';end if;
 for k in select jsonb_object_keys(new_recipe) loop
  if private.valid_custom_avatar_recipe(new_recipe-k) then raise exception 'missing key accepted: %',k;end if;
 end loop;
 if private.valid_custom_avatar_recipe(new_recipe||'{"extra":1}') or private.valid_custom_avatar_recipe(new_recipe||'{"eyeSpacing":null}') or private.valid_custom_avatar_recipe(new_recipe||'{"mustache":"untrusted"}') or private.valid_custom_avatar_recipe(new_recipe||'{"presentation":"masculine"}') then raise exception 'invalid redesign accepted';end if;
 perform set_config('drashx.redesign.old',old_recipe::text,true);perform set_config('drashx.redesign.new',new_recipe::text,true);
end $$;
insert into auth.users(id,email,email_confirmed_at) values('38280001-0000-4000-8000-000000000001','avatar-redesign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select '38280001-0000-4000-8000-000000000001',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
update private.custom_avatar_controls set enabled=true;
update private.custom_avatar_expanded_controls set enabled=true;
update private.custom_avatar_slots_controls set enabled=true;
update private.custom_avatar_studio_controls set enabled=true;
update private.registration_avatar_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','38280001-0000-4000-8000-000000000001',true);
insert into public.public_profile_drafts(user_id,avatar_style) values(auth.uid(),current_setting('drashx.redesign.old')::jsonb);
do $$ begin
 if public.profile_custom_avatar_redesign_capability() or public.registration_custom_avatar_redesign_available() then raise exception 'default-off capability leaks';end if;
 begin update public.public_profile_drafts set avatar_style=current_setting('drashx.redesign.new')::jsonb where user_id=auth.uid();raise exception 'redesign write before gate';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
update private.custom_avatar_redesign_controls set enabled=true;
set local role authenticated;
update public.public_profile_drafts set avatar_style=current_setting('drashx.redesign.new')::jsonb where user_id=auth.uid();
do $$ begin
 if not public.profile_custom_avatar_redesign_capability() or not public.registration_custom_avatar_redesign_available() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.redesign.new')::jsonb) then raise exception 'enabled redesign roundtrip failed';end if;
end $$;
reset role;
update private.custom_avatar_redesign_controls set enabled=false;
set local role authenticated;
update public.public_profile_drafts set bio='preserve existing recipe' where user_id=auth.uid();
do $$ begin
 if public.profile_custom_avatar_redesign_capability() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.redesign.new')::jsonb) then raise exception 'disabled gate destroyed stored recipe';end if;
 begin update public.public_profile_drafts set avatar_style=avatar_style||'{"eyeSpacing":"close"}' where user_id=auth.uid();raise exception 'disabled gate accepted changed styling';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
rollback;
