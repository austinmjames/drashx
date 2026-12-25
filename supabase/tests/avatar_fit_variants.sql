-- #381: exact prior recipe decoding and new detailed variants, no hosted writes.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
do $$ declare base jsonb:='{"kind":"custom","version":1,"presentation":"neutral","ageAppearance":"adult","skin":"medium","shirt":"button-up","shirtColor":"navy","eyes":"almond","eyeColor":"brown","nose":"straight","mouth":"soft-smile","hair":"short","hairColor":"brown","facialHair":"none","facialHairColor":"brown","glasses":"none","earrings":"none","necklace":"none","jewelryColor":"gold","accessory":"none","headwear":"kippah","headwearColor":"navy","background":"blue"}';
 prior jsonb; detailed jsonb; new_recipe jsonb;
begin
 prior:=base||'{"version":2,"faceShape":"automatic","expression":"automatic"}'::jsonb;
 detailed:=prior||'{"peyot":"none","lipstick":"none","lipstickColor":"rose","freckles":"none","mole":"none","eyebrowThickness":"natural","eyebrowShape":"natural"}'::jsonb;
 new_recipe:=detailed||'{"headwear":"kippah-large","background":"gradient-rainbow"}'::jsonb;
 if not private.valid_custom_avatar_recipe(base) or not private.valid_custom_avatar_recipe(prior) or not private.valid_custom_avatar_recipe(detailed) or not private.valid_custom_avatar_recipe(new_recipe) then raise exception 'prior or new recipes rejected';end if;
 if private.valid_custom_avatar_recipe(base||'{"headwear":"kippah-large"}') or private.valid_custom_avatar_recipe(prior||'{"background":"gradient-rainbow"}') or private.valid_custom_avatar_recipe(new_recipe||'{"background":"raw-css"}') or private.valid_custom_avatar_recipe(new_recipe||'{"unexpected":true}') then raise exception 'invalid recipe accepted';end if;
 -- Existing gender/wardrobe combinations retain storage compatibility.
 if not private.valid_custom_avatar_recipe(detailed||'{"presentation":"masculine","headwear":"niqab"}') then raise exception 'legacy gender combinations lost';end if;
 perform set_config('drashx.avatar_fit.recipe',new_recipe::text,true);
 if private.custom_avatar_expanded_enabled() then raise exception 'expanded gate unexpectedly active';end if;
 if has_function_privilege('anon','private.valid_custom_avatar_recipe(jsonb)','execute') then raise exception 'unexpected anonymous validator grant';end if;
end $$;
insert into auth.users(id,email,email_confirmed_at) values('38174600-0000-4000-8000-000000000001','avatar-fit@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select '38174600-0000-4000-8000-000000000001',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','38174600-0000-4000-8000-000000000001',true);
insert into public.public_profile_drafts(user_id) values(auth.uid());
do $$ begin
 begin update public.public_profile_drafts set avatar_style=current_setting('drashx.avatar_fit.recipe')::jsonb where user_id=auth.uid();raise exception 'default-off write accepted';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
update private.custom_avatar_controls set enabled=true;
update private.custom_avatar_expanded_controls set enabled=true;
set local role authenticated;
update public.public_profile_drafts set avatar_style=current_setting('drashx.avatar_fit.recipe')::jsonb where user_id=auth.uid();
do $$ begin if not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style->>'headwear'='kippah-large' and avatar_style->>'background'='gradient-rainbow') then raise exception 'new variant roundtrip failure';end if;end $$;
reset role;
update private.custom_avatar_expanded_controls set enabled=false;
set local role authenticated;
update public.public_profile_drafts set bio='unchanged avatar' where user_id=auth.uid();
do $$ begin
 if not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_style->>'headwear'='kippah-large') then raise exception 'paused gate lost saved recipe';end if;
 begin update public.public_profile_drafts set avatar_style=avatar_style||'{"background":"blue"}' where user_id=auth.uid();raise exception 'paused gate accepted changed recipe';exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
rollback;
