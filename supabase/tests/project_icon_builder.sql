begin;
insert into auth.users(id) values('41500000-0000-4000-8000-000000000001'),('41500000-0000-4000-8000-000000000002'),('41500000-0000-4000-8000-000000000003');
insert into public.projects(slug,title,owner_id) values('icon-fixture','Icon fixture','41500000-0000-4000-8000-000000000001');
select set_config('drashx.icon.project',(select id::text from public.projects where slug='icon-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.icon.project')::bigint,'41500000-0000-4000-8000-000000000002','editor','full_editor');
select set_config('drashx.icon.recipe','{"schemaVersion":1,"frame":"shield","palette":"vibrant-spectrum","texture":"linen","emblem":"menorah-light","accent":"pill","overlayMode":"hybrid","monogramText":"ש","font":"hebrew-display","fontWeight":700,"tracking":"normal","badgeText":"VOL I","emblemScale":1.04}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','41500000-0000-4000-8000-000000000001',true);
insert into public.project_badges(project_id,shape,fill,symbol,ink,letter) values(current_setting('drashx.icon.project')::bigint,'folder','gold','letter','navy','ש');
do $$ begin
 if public.project_icon_builder_available() then raise exception 'default gate enabled';end if;
 begin
 update public.project_badges set icon_config=current_setting('drashx.icon.recipe')::jsonb;
 raise exception 'disabled gate accepted config';
 exception when check_violation then null;end;
end $$;
reset role;
update private.project_icon_builder_controls set enabled=true;
set local role authenticated;
do $$ declare bad jsonb; begin
 if not public.project_icon_builder_available() then raise exception 'gate not enabled';end if;
 update public.project_badges set icon_config=current_setting('drashx.icon.recipe')::jsonb;
 if (select icon_config from public.project_badges) is distinct from current_setting('drashx.icon.recipe')::jsonb then raise exception 'save failed';end if;
 foreach bad in array array[current_setting('drashx.icon.recipe')::jsonb||'{"legacyMeta":{"private":"secret"}}',current_setting('drashx.icon.recipe')::jsonb||'{"customForeground":"url(https://example.invalid)"}',current_setting('drashx.icon.recipe')::jsonb||'{"emblemScale":"1"}',current_setting('drashx.icon.recipe')::jsonb-'frame',current_setting('drashx.icon.recipe')::jsonb||'{"schemaVersion":2}',current_setting('drashx.icon.recipe')::jsonb||'{"monogramText":"format\u202e"}'] loop
 begin update public.project_badges set icon_config=bad;raise exception 'invalid config accepted';exception when check_violation then null;end;
 end loop;
end $$;
select set_config('request.jwt.claim.sub','41500000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select icon_config from public.project_badges) is distinct from current_setting('drashx.icon.recipe')::jsonb then raise exception 'member cannot read config';end if;
 update public.project_badges set icon_config=null;
 if found then raise exception 'member changed owner config';end if;
end $$;
select set_config('request.jwt.claim.sub','41500000-0000-4000-8000-000000000003',true);
do $$ begin if exists(select 1 from public.project_badges) then raise exception 'nonmember sees config';end if;end $$;
reset role;
do $$ begin
 if private.project_public_badge(current_setting('drashx.icon.project')::bigint)->'icon_config' is distinct from current_setting('drashx.icon.recipe')::jsonb then raise exception 'reviewed snapshot lacks recipe';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','41500000-0000-4000-8000-000000000001',true);
update public.project_badges set fill='teal';
do $$begin if (select icon_config from public.project_badges) is not null then raise exception 'rollback legacy edit left stale config';end if;end$$;
reset role;
do $$begin
 if private.project_public_badge(current_setting('drashx.icon.project')::bigint) ? 'icon_config' then raise exception 'legacy snapshot changes shape';end if;
 if has_table_privilege('anon','public.project_badges','select') or has_function_privilege('anon','public.project_icon_builder_available()','execute') then raise exception 'anon grant';end if;
end$$;
rollback;
