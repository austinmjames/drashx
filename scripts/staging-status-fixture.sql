-- STAGING ONLY, run by the release owner before the followed-status check (#657), after its migration.
-- Makes three disposable accounts with public profiles: two that the synthetic writer follows and one nobody follows.
-- No password is set, so nobody can sign in as them. Running it again starts over.
-- Turns the follow, block, avatar and status controls on, remembering how each was. Always finish with staging-status-cleanup.sql.
begin;
do $$
declare writer uuid;v text;n integer;person uuid;h text;
 names constant text[]:=array['QA 657 author one','QA 657 author two','QA 657 not followed'];
 look constant jsonb:='{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","sidelocks":"none","beard":"none","mustache":"none","beardColor":"brown","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","lipColor":"none","glasses":"none","glassesColor":"ink","glassesSecond":"ink","hat":"none","hatColor":"ink","hatSecond":"gray","outfit":"sweater","outfitColor":"blue","outfitSecond":"white","necklace":"none","ears":"none","extra":"none","background":"gray"}';
begin
 select id into writer from auth.users where email='qa-writer@drashx-staging.example.invalid';
 if writer is null then raise exception 'Not the staging database: the synthetic writer is required';end if;
 create table if not exists private.qa_657_controls(name text primary key,enabled boolean not null);
 alter table private.qa_657_controls enable row level security;revoke all on private.qa_657_controls from public,anon,authenticated;
 -- A second run keeps what the first one remembered.
 insert into private.qa_657_controls(name,enabled)
  select 'user_follow_controls',enabled from private.user_follow_controls union all select 'user_block_controls',enabled from private.user_block_controls
  union all select 'custom_avatar_controls',enabled from private.custom_avatar_controls union all select 'followed_status_notification_control',enabled from private.followed_status_notification_control
  on conflict do nothing;
 delete from auth.users where email like 'qa-657-_@drashx-staging.example.invalid' and id::text like '65700000-0000-4000-a000-00000000000_';
 update private.user_block_controls set enabled=true;update private.user_follow_controls set enabled=true;
 update private.custom_avatar_controls set enabled=true;update private.followed_status_notification_control set enabled=true;
 select version into strict v from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1;
 for n in 1..3 loop
  person:=('65700000-0000-4000-a000-00000000000'||n)::uuid;
  insert into auth.users(id,email,email_confirmed_at) values(person,'qa-657-'||n||'@drashx-staging.example.invalid',now());
  insert into public.legal_acceptances(user_id,slug,version) select person,slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
  select handle into strict h from private.usernames where user_id=person;
  perform set_config('request.jwt.claim.sub',person::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'role','authenticated')::text,true);
  insert into public.public_profile_drafts(user_id,handle,public_name,status,published,search_discoverable,show_status_public,publication_consent_at,publication_privacy_version,avatar_look)
   values(person,h,names[n],'Before',true,true,true,now(),v,look)
   on conflict(user_id) do update set public_name=excluded.public_name,status=excluded.status,published=true,search_discoverable=true,show_status_public=true,
    publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version,avatar_look=excluded.avatar_look;
  -- The writer follows the first two the way the Follow button does.
  if n<3 then
   perform set_config('request.jwt.claim.sub',writer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',writer,'role','authenticated')::text,true);
   if public.set_profile_follow(h,true)->>'following' is distinct from 'true' then raise exception 'The writer could not follow %',names[n];end if;
  end if;
 end loop;
end $$;
commit;
-- Each status is saved in its own transaction, as that person, after the follows exist.
begin;
do $$
declare n integer;person uuid;
begin
 for n in 1..3 loop
  person:=('65700000-0000-4000-a000-00000000000'||n)::uuid;
  perform set_config('request.jwt.claim.sub',person::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'role','authenticated')::text,true);
  set local role authenticated;
  update public.public_profile_drafts set status='QA 657 status '||n where user_id=person;
  if not found then raise exception 'Status % was not saved',n;end if;
  reset role;
 end loop;
 if (select count(*) from private.followed_status_audience z join private.followed_status_events e on e.id=z.event_id where e.author_id::text like '65700000-0000-4000-a000-00000000000_')<>2 then raise exception 'Expected the writer in two audiences';end if;
end $$;
commit;
