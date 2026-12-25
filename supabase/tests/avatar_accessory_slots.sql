begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
do $$ declare old_recipe jsonb:='{"kind":"custom","version":2,"presentation":"neutral","ageAppearance":"adult","skin":"medium","shirt":"button-up","shirtColor":"navy","eyes":"almond","eyeColor":"brown","nose":"straight","mouth":"soft-smile","hair":"short","hairColor":"brown","facialHair":"none","facialHairColor":"brown","glasses":"none","earrings":"hoop","necklace":"none","jewelryColor":"gold","accessory":"headphones","headwear":"none","headwearColor":"navy","background":"blue","faceShape":"automatic","expression":"automatic","peyot":"none","lipstick":"none","lipstickColor":"rose","freckles":"none","mole":"none","eyebrowThickness":"natural","eyebrowShape":"natural"}'; slots jsonb; freckle text;
begin
 slots:=old_recipe||'{"accessory":"none","audio":"headphones","neckwear":"necktie","badge":"name-badge","hairAccessory":"hair-clip","earrings":"gauge-large"}'::jsonb;
 if not private.valid_custom_avatar_recipe(old_recipe) or not private.valid_custom_avatar_recipe(slots) or not private.valid_custom_avatar_recipe(slots||'{"earrings":"gauge-medium","audio":"hearing-aid","neckwear":"bow-tie","hair":"mohawk","hairColor":"black-green"}') then raise exception 'valid old or slot recipe rejected';end if;
 if private.valid_custom_avatar_recipe(slots-'badge') or private.valid_custom_avatar_recipe(slots||'{"accessory":"headphones"}') or private.valid_custom_avatar_recipe(old_recipe||'{"earrings":"gauge-medium"}') or private.valid_custom_avatar_recipe(old_recipe||'{"hair":"mullet"}') or private.valid_custom_avatar_recipe(old_recipe||'{"hairColor":"black-blue"}') or private.valid_custom_avatar_recipe(slots||'{"audio":["headphones","hearing-aid"]}') or private.valid_custom_avatar_recipe(slots||'{"neckwear":"bow-tie and necktie"}') then raise exception 'malformed or overlapping slot accepted';end if;
 foreach freckle in array array['6-light','6-dark','12-light','12-dark','18-light','18-dark','24-light','24-dark'] loop
 if not private.valid_custom_avatar_recipe(slots||jsonb_build_object('freckles',freckle)) or private.valid_custom_avatar_recipe(old_recipe||jsonb_build_object('freckles',freckle)) then raise exception 'freckle gate parity failure'; end if; end loop;
 if private.valid_custom_avatar_recipe(slots||'{"freckles":"25-light"}') then raise exception 'invalid freckles accepted';end if;
 slots:=slots||'{"freckles":"24-dark"}';
 perform set_config('drashx.slots.old',old_recipe::text,true);perform set_config('drashx.slots.new',slots::text,true);
end $$;
insert into auth.users(id,email,email_confirmed_at) values('38174700-0000-4000-8000-000000000001','avatar-slots@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select '38174700-0000-4000-8000-000000000001',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
update private.custom_avatar_controls set enabled=true;
update private.custom_avatar_expanded_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','38174700-0000-4000-8000-000000000001',true);
insert into public.public_profile_drafts(user_id,avatar_style) values(auth.uid(),current_setting('drashx.slots.old')::jsonb);
do $$ begin
 if public.profile_custom_avatar_slots_capability() then raise exception 'default-off slots gate exposed';end if;
 begin update public.public_profile_drafts set avatar_style=current_setting('drashx.slots.new')::jsonb where user_id=auth.uid();raise exception 'slot write allowed before gate';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
update private.custom_avatar_slots_controls set enabled=true;
set local role authenticated;
update public.public_profile_drafts set avatar_style=current_setting('drashx.slots.new')::jsonb where user_id=auth.uid();
do $$ begin
 if not public.profile_custom_avatar_slots_capability() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.slots.new')::jsonb) then raise exception 'new slot write/roundtrip failed';end if;
end $$;
reset role;
update private.custom_avatar_slots_controls set enabled=false;
set local role authenticated;
update public.public_profile_drafts set bio='keep slots unchanged' where user_id=auth.uid();
do $$ begin
 if public.profile_custom_avatar_slots_capability() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.slots.new')::jsonb) then raise exception 'paused gate removed saved slot recipe';end if;
 begin update public.public_profile_drafts set avatar_style=avatar_style||'{"audio":"hearing-aid"}' where user_id=auth.uid();raise exception 'paused gate allowed changed slot';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
rollback;
