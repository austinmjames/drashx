-- Disposable native-CI fixture. All rows and capability changes are rolled back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,raw_user_meta_data) values
 ('45110000-0000-4000-8000-000000000001','{"full_name":"Private fixture owner","collaboration_name":"Chosen owner"}'),
 ('45110000-0000-4000-8000-000000000002','{"full_name":"Private fixture member","collaboration_name":"Chosen member"}'),
 ('45110000-0000-4000-8000-000000000003','{"full_name":"Private outsider","collaboration_name":"Chosen outsider"}');
insert into public.projects(slug,title,owner_id) values
 ('identity-ci-one','CI identity one','45110000-0000-4000-8000-000000000001'),
 ('identity-ci-two','CI identity two','45110000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role)
 select id,'45110000-0000-4000-8000-000000000002','viewer' from public.projects where slug in ('identity-ci-one','identity-ci-two');
select set_config('drashx.fixture_identity_handle',(select handle from private.usernames where user_id='45110000-0000-4000-8000-000000000001'),true);
update private.custom_avatar_controls set enabled=true;
insert into public.public_profile_drafts(user_id,handle,avatar_style,show_avatar_public,show_avatar_project)
 values('45110000-0000-4000-8000-000000000001',current_setting('drashx.fixture_identity_handle'),'{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"}',true,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','45110000-0000-4000-8000-000000000002',true);
do $$begin
 if public.read_identity_card(current_setting('drashx.fixture_identity_handle')) is not null then raise exception 'identity card must default off';end if;
end$$;
reset role;
update private.identity_card_controls set enabled=true;
update private.user_block_controls set enabled=true;
update private.user_follow_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','45110000-0000-4000-8000-000000000002',true);
do $$declare card jsonb;begin
 card:=public.read_identity_card(current_setting('drashx.fixture_identity_handle'));
 if card is null or card->>'display_name' is distinct from 'Chosen owner' or (card->>'shared_projects')::int is distinct from 2
 or (card->>'profile_accessible')::boolean is distinct from false or card->'avatar_style'->>'hair' is distinct from 'tousled'
 or card::text like '%Private fixture owner%' or card::text like '%45110000-0000-4000-8000-000000000001%' then raise exception 'identity card privacy or shared count failed';end if;
 if (public.set_identity_card_follow(current_setting('drashx.fixture_identity_handle'),true)->>'following')::boolean is distinct from true then raise exception 'member follow failed';end if;
 if (public.set_identity_card_block(current_setting('drashx.fixture_identity_handle'),true)->>'blocked_by_me')::boolean is distinct from true then raise exception 'member block failed';end if;
 if (public.set_identity_card_block(current_setting('drashx.fixture_identity_handle'),false)->>'following')::boolean is distinct from false then raise exception 'unblock restored follow';end if;
end$$;
select set_config('request.jwt.claim.sub','45110000-0000-4000-8000-000000000003',true);
do $$begin
 if public.read_identity_card(current_setting('drashx.fixture_identity_handle')) is not null or public.set_identity_card_follow(current_setting('drashx.fixture_identity_handle'),true) is not null then raise exception 'outsider accessed private card';end if;
end$$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if public.read_identity_card(current_setting('drashx.fixture_identity_handle')) is not null then raise exception 'guest accessed private card';end if;
end$$;
reset role;
rollback;
