-- #332: what counts as an avatar in the new maker, its switch, who sees it, and that old avatars stay as they were.
begin;
insert into auth.users(id) values('33200000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','33200000-0000-4000-8000-000000000001',true);
select set_config('drashx.avatar','{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"}',true);
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb; bad jsonb; added jsonb:='{"beardColor":"brown","lipColor":"natural","glassesColor":"ink","glassesSecond":"ink","hatSecond":"gray","outfitSecond":"white"}';begin
 if not private.valid_avatar_look(good) then raise exception 'An avatar from before the second colors was rejected';end if;
 if not private.valid_avatar_look(good||added) then raise exception 'A complete avatar was rejected';end if;
 foreach bad in array array[good-'hat',good||added-'lipColor',good||added||'{"lipColor":"#fff"}',good||added||'{"hairSecond":"red"}',good||'{"note":"hi"}',good||'{"hat":null}',good||'{"hat":"Two Words"}',good||'{"hat":"<svg>"}',good||'{"age":3}',good||jsonb_build_object('hat',repeat('a',25)),'[]','"x"','null','{}','{"background":"blue","foreground":"navy","icon":"book","letter":null}'] loop
  if private.valid_avatar_look(bad) is not false then raise exception 'Bad avatar accepted: %',bad;end if;
 end loop;
end $$;
insert into auth.users(id,raw_user_meta_data) values
 ('33200000-0000-4000-8000-000000000002','{"collaboration_name":"Member"}'),('33200000-0000-4000-8000-000000000003','{"collaboration_name":"Outsider"}'),('33200000-0000-4000-8000-000000000004','{"collaboration_name":"Blocked"}');
insert into public.projects(slug,title,owner_id) values('look-fixture','Look fixture','33200000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role) select p.id,u::uuid,'viewer' from public.projects p,unnest(array['33200000-0000-4000-8000-000000000002','33200000-0000-4000-8000-000000000004']) u where p.slug='look-fixture';
insert into private.user_blocks(blocker_id,blocked_id) values('33200000-0000-4000-8000-000000000001','33200000-0000-4000-8000-000000000004');
select set_config('drashx.look.project',(select id::text from public.projects where slug='look-fixture'),true),
 set_config('drashx.look.handle',private.ensure_username('33200000-0000-4000-8000-000000000001'),true);
update private.identity_card_controls set enabled=true;
-- An old avatar the person had kept to themselves.
insert into public.public_profile_drafts(user_id,handle) values('33200000-0000-4000-8000-000000000001',current_setting('drashx.look.handle'));
set local role authenticated;
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb;begin
 begin
  update public.public_profile_drafts set avatar_look=good where user_id=auth.uid();
  raise exception 'Saved while switched off' using errcode='P0002';
 exception when object_not_in_prerequisite_state then null;end;
end $$;
reset role;
update private.custom_avatar_controls set enabled=true;
update public.public_profile_drafts set avatar_style='{"background":"blue","foreground":"navy","icon":"book","letter":null}' where user_id='33200000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb;begin
 update public.public_profile_drafts set avatar_look=good where user_id=auth.uid();
 if not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_look=good and avatar_style->>'icon'='book' and not show_avatar_public and not show_avatar_project)
  then raise exception 'The old avatar or its privacy changed';end if;
 begin
  update public.public_profile_drafts set avatar_look='{"icon":"book"}' where user_id=auth.uid();
  raise exception 'Old avatar accepted in the new column' using errcode='P0002';
 exception when check_violation then null;end;
 if public.read_identity_card(current_setting('drashx.look.handle'))->'avatar_look' is distinct from good then raise exception 'Own card is missing the avatar';end if;
end $$;
-- Project members see it. Strangers, blocked members and guests do not, and nobody receives the private old one.
select set_config('request.jwt.claim.sub','33200000-0000-4000-8000-000000000002',true);
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb;c jsonb:=public.read_identity_card(current_setting('drashx.look.handle'));begin
 if c->'avatar_look' is distinct from good or c->'avatar_style'->>'icon' is not distinct from 'book' then raise exception 'Member card wrong: %',c;end if;
 if (select count(*) from public.studio_member_looks(current_setting('drashx.look.project')::bigint))<>3
  or (select avatar_look from public.studio_member_looks(current_setting('drashx.look.project')::bigint) where user_id='33200000-0000-4000-8000-000000000001') is distinct from good then raise exception 'Members list wrong';end if;
 if exists(select 1 from public.public_profile_drafts where user_id<>auth.uid()) then raise exception 'Another draft is readable';end if;
end $$;
select set_config('request.jwt.claim.sub','33200000-0000-4000-8000-000000000003',true);
do $$ begin
 if public.read_identity_card(current_setting('drashx.look.handle')) is not null or exists(select 1 from public.studio_member_looks(current_setting('drashx.look.project')::bigint)) then raise exception 'Stranger saw an avatar';end if;
end $$;
select set_config('request.jwt.claim.sub','33200000-0000-4000-8000-000000000004',true);
do $$ begin
 if public.read_identity_card(current_setting('drashx.look.handle')) is not null
  or exists(select 1 from public.studio_member_looks(current_setting('drashx.look.project')::bigint) where user_id='33200000-0000-4000-8000-000000000001') then raise exception 'Blocked member saw an avatar';end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if public.read_identity_card(current_setting('drashx.look.handle')) is not null or public.read_public_profile(current_setting('drashx.look.handle')) is not null then raise exception 'Guest saw an unpublished avatar';end if;
 if has_function_privilege('anon','public.studio_member_looks(bigint)','execute') then raise exception 'Guests can call the members list';end if;
end $$;
reset role;
rollback;
-- An avatar from the new maker chosen at sign-up: captured once, saved only after the address is confirmed (#332).
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
select set_config('drashx.registration.look','{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"}',true);
update private.custom_avatar_controls set enabled=true;
set local role anon;
do $$ begin
 if public.registration_look_available() then raise exception 'registration gate not default-off';end if;
end $$;
reset role;
insert into auth.users(id,email,raw_user_meta_data) values('46910000-0000-4000-8000-000000000001','closed@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb));
update private.registration_avatar_controls set enabled=true;
set local role anon;
do $$ begin if not public.registration_look_available() then raise exception 'enabled signup gate unavailable';end if;end $$;
reset role;
-- Optional/no choice, malformed/tampered choice, valid delayed confirmation,
-- and immediately verified signup. All UUIDs generated by auth, not payload.
insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values
 ('46910000-0000-4000-8000-000000000002','skip@example.invalid','{}',now()),
 ('46910000-0000-4000-8000-000000000003','bad@example.invalid','{"drashx_registration_look":{"face":"broad","user_id":"46910000-0000-4000-8000-000000000002"}}',now()),
 ('46910000-0000-4000-8000-000000000004','later@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb),null),
 ('46910000-0000-4000-8000-000000000005','instant@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb),now());
do $$ begin
 if (select count(*) from private.registration_look_pending where user_id::text like '46910000%')<>1 then raise exception 'invalid or unconfirmed capture';end if;
 if exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000004') then raise exception 'unverified avatar exposed';end if;
 if not exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000005' and avatar_look=current_setting('drashx.registration.look')::jsonb and not published and publication_consent_at is null) then raise exception 'instant verified avatar not saved privately';end if;
end $$;
-- The later confirmation must use immutable insert-time recipe, not a metadata
-- update or the metadata of a different user.
update auth.users set raw_user_meta_data=jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb||'{"hair":"curly"}') where id='46910000-0000-4000-8000-000000000004';
update auth.users set email_confirmed_at=now() where id='46910000-0000-4000-8000-000000000004';
update auth.users set raw_user_meta_data=jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb),email_confirmed_at=now() where id in ('46910000-0000-4000-8000-000000000001','46910000-0000-4000-8000-000000000002','46910000-0000-4000-8000-000000000003');
do $$ begin
 if not exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000004' and avatar_look=current_setting('drashx.registration.look')::jsonb and not published) then raise exception 'immutable signup capture lost';end if;
 if exists(select 1 from public.public_profile_drafts where user_id::text like '46910000%' and user_id not in ('46910000-0000-4000-8000-000000000004','46910000-0000-4000-8000-000000000005')) then raise exception 'existing or invalid account changed';end if;
 if exists(select 1 from private.registration_look_pending where user_id::text like '46910000%') then raise exception 'consumed pending row retained';end if;
end $$;
-- An avatar already authored by that verified user is never
-- overwritten, even if a valid signup choice was waiting.
insert into auth.users(id,email,raw_user_meta_data) values('46910000-0000-4000-8000-000000000006','already@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb));
insert into public.public_profile_drafts(user_id,handle,avatar_look) values('46910000-0000-4000-8000-000000000006',private.ensure_username('46910000-0000-4000-8000-000000000006'),current_setting('drashx.registration.look')::jsonb||'{"hair":"braid"}');
update auth.users set email_confirmed_at=now() where id='46910000-0000-4000-8000-000000000006';
do $$ begin
 if not exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000006' and avatar_look->>'hair'='braid') then raise exception 'existing profile overwritten';end if;
end $$;
-- An unrelated auth context cannot overwrite another account or prevent
-- verification of the new email when the optional avatar guard rejects it.
insert into auth.users(id,email,raw_user_meta_data) values('46910000-0000-4000-8000-000000000008','mismatched@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb));
select set_config('request.jwt.claim.sub','46910000-0000-4000-8000-000000000004',true);
update auth.users set email_confirmed_at=now() where id='46910000-0000-4000-8000-000000000008';
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if not exists(select 1 from auth.users where id='46910000-0000-4000-8000-000000000008' and email_confirmed_at is not null) or exists(select 1 from private.registration_look_pending where user_id='46910000-0000-4000-8000-000000000008') or exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000008') then raise exception 'optional mismatched context blocked auth or stored avatar';end if;
end $$;
-- Pause before confirmation: consume without activating a choice unexpectedly.
insert into auth.users(id,email,raw_user_meta_data) values('46910000-0000-4000-8000-000000000007','paused@example.invalid',jsonb_build_object('drashx_registration_look',current_setting('drashx.registration.look')::jsonb));
update private.registration_avatar_controls set enabled=false;
update auth.users set email_confirmed_at=now() where id='46910000-0000-4000-8000-000000000007';
do $$ begin
 if exists(select 1 from private.registration_look_pending where user_id='46910000-0000-4000-8000-000000000007') or exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000007') then raise exception 'pause not fail closed';end if;
 if has_table_privilege('anon','private.registration_look_pending','select') or has_table_privilege('authenticated','private.registration_look_pending','select') or has_table_privilege('service_role','private.registration_look_pending','insert') then raise exception 'pending recipe grants';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','46910000-0000-4000-8000-000000000004',true);
do $$ begin
 if not exists(select 1 from public.public_profile_drafts where user_id=auth.uid() and avatar_look=current_setting('drashx.registration.look')::jsonb) or exists(select 1 from public.public_profile_drafts where user_id='46910000-0000-4000-8000-000000000005') then raise exception 'private draft RLS lost';end if;
end $$;
reset role;
rollback;
