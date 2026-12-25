-- #332: what counts as an avatar, the switch, and that the old makers are gone.
begin;
insert into auth.users(id) values('33200000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','33200000-0000-4000-8000-000000000001',true);
select set_config('drashx.avatar','{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"}',true);
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb; bad jsonb;begin
 if not private.valid_custom_avatar_recipe(good) then raise exception 'A complete avatar was rejected';end if;
 foreach bad in array array[good-'hat',good||'{"note":"hi"}',good||'{"hat":null}',good||'{"hat":"Two Words"}',good||'{"hat":"<svg>"}',good||'{"age":3}',good||jsonb_build_object('hat',repeat('a',25)),'[]','"x"','null','{}','{"background":"blue","foreground":"navy","icon":"book","letter":null}'] loop
  if private.valid_custom_avatar_recipe(bad) is not false then raise exception 'Bad avatar accepted: %',bad;end if;
 end loop;
end $$;
do $$ declare good jsonb:=current_setting('drashx.avatar')::jsonb;begin
 begin
  insert into public.public_profile_drafts(user_id,handle,avatar_style) values('33200000-0000-4000-8000-000000000001',private.ensure_username('33200000-0000-4000-8000-000000000001'),good);
  raise exception 'Saved while switched off' using errcode='P0002';
 exception when object_not_in_prerequisite_state then null;end;
 update private.custom_avatar_controls set enabled=true;
 insert into public.public_profile_drafts(user_id,handle,avatar_style,show_avatar_public,show_avatar_project) values('33200000-0000-4000-8000-000000000001',private.ensure_username('33200000-0000-4000-8000-000000000001'),good,true,true);
 begin
  update public.public_profile_drafts set avatar_style='{"icon":"book"}' where user_id='33200000-0000-4000-8000-000000000001';
  raise exception 'Old avatar accepted' using errcode='P0002';
 exception when check_violation then null;end;
 update public.public_profile_drafts set avatar_style=null,show_avatar_public=false,show_avatar_project=false where user_id='33200000-0000-4000-8000-000000000001';
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='project_badges' and column_name='icon_config') then raise exception 'Old icon column left behind';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prosrc ~ 'custom_avatar_(expanded|slots|studio|redesign)|icon_config|before_studio|before_redesign') then raise exception 'A function still uses the old makers';end if;
end $$;
rollback;
