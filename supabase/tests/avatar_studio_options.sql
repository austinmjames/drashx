begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
do $$ declare old_recipe jsonb:='{"kind":"custom","version":2,"presentation":"neutral","ageAppearance":"adult","skin":"medium","shirt":"button-up","shirtColor":"navy","eyes":"almond","eyeColor":"brown","nose":"straight","mouth":"soft-smile","hair":"short","hairColor":"brown","facialHair":"none","facialHairColor":"brown","glasses":"none","earrings":"hoop","necklace":"none","jewelryColor":"gold","accessory":"none","headwear":"none","headwearColor":"navy","background":"blue","faceShape":"automatic","expression":"automatic","peyot":"none","lipstick":"none","lipstickColor":"rose","freckles":"none","mole":"none","eyebrowThickness":"natural","eyebrowShape":"natural","audio":"none","neckwear":"none","badge":"none","hairAccessory":"none"}'; new_recipe jsonb;
begin
 new_recipe:=old_recipe||'{"shirtColor":"black","shirtSecondaryColor":"white","headwear":"flat-cap","glasses":"aviator-shades","expression":"open-smile"}';
 if not private.valid_custom_avatar_recipe(old_recipe) or not private.valid_custom_avatar_recipe(new_recipe) then raise exception 'legacy or new recipe invalid';end if;
 if private.valid_custom_avatar_recipe(new_recipe-'shirtSecondaryColor') or private.valid_custom_avatar_recipe(new_recipe-'audio') or private.valid_custom_avatar_recipe(new_recipe||'{"shirtSecondaryColor":"#ffffff"}') or private.valid_custom_avatar_recipe(new_recipe||'{"shirtColor":["black"]}') or private.valid_custom_avatar_recipe(new_recipe||'{"extra":"unexpected"}') then raise exception 'malformed studio recipe accepted';end if;
 perform set_config('drashx.studio.old',old_recipe::text,true);perform set_config('drashx.studio.new',new_recipe::text,true);
end $$;
insert into auth.users(id,email,email_confirmed_at) values('38125500-0000-4000-8000-000000000001','avatar-studio@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select '38125500-0000-4000-8000-000000000001',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
update private.custom_avatar_controls set enabled=true;
update private.custom_avatar_expanded_controls set enabled=true;
update private.custom_avatar_slots_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','38125500-0000-4000-8000-000000000001',true);
insert into public.public_profile_drafts(user_id,avatar_style) values(auth.uid(),current_setting('drashx.studio.old')::jsonb);
do $$ begin
 if public.profile_custom_avatar_studio_capability() then raise exception 'default-off studio gate exposed';end if;
 begin update public.public_profile_drafts set avatar_style=current_setting('drashx.studio.new')::jsonb where user_id=auth.uid();raise exception 'studio write allowed before gate';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
update private.custom_avatar_studio_controls set enabled=true;
update private.registration_avatar_controls set enabled=true;
insert into auth.users(id,email,raw_user_meta_data) values('38125500-0000-4000-8000-000000000002','signup-studio@example.invalid',jsonb_build_object('drashx_registration_avatar',current_setting('drashx.studio.new')::jsonb));
do $$ begin
 if exists(select 1 from private.registration_avatar_pending where user_id='38125500-0000-4000-8000-000000000002') then raise exception 'studio recipe bypassed slots-only registration';end if;
end $$;
set local role authenticated;

update public.public_profile_drafts set avatar_style=current_setting('drashx.studio.new')::jsonb where user_id=auth.uid();
do $$ begin
 if not public.profile_custom_avatar_studio_capability() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.studio.new')::jsonb) then raise exception 'studio write/roundtrip failed';end if;
end $$;
reset role;
update private.custom_avatar_studio_controls set enabled=false;
set local role authenticated;
update public.public_profile_drafts set bio='keep studio unchanged' where user_id=auth.uid();
do $$ begin
 if public.profile_custom_avatar_studio_capability() or not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style=current_setting('drashx.studio.new')::jsonb) then raise exception 'paused gate removed saved studio recipe';end if;
 begin update public.public_profile_drafts set avatar_style=avatar_style||'{"glasses":"small-round"}' where user_id=auth.uid();raise exception 'paused studio gate allowed changed recipe';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
rollback;
