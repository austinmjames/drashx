-- #657: disposable-only followed status privacy and notification behavior.
-- Test file must run against local/CI synthetic schema, never hosted user data.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.user_follow_controls set enabled=true;
update private.custom_avatar_controls set enabled=true where singleton;
insert into auth.users(id,email,email_confirmed_at)
 select ('65700000-0000-4000-8000-00000000000'||n)::uuid,'status-qa-'||n||'@example.test',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version)
 select ('65700000-0000-4000-8000-00000000000'||n)::uuid,slug,version from public.legal_documents,generate_series(1,4) n where requires_acceptance on conflict do nothing;
create function pg_temp.status_list(p bigint default null,attention boolean default false,unread boolean default false)
returns jsonb language sql as $$select public.my_notifications(p,null,attention,unread,'status',null,null,null,50)$$;
do $$
declare author uuid:='65700000-0000-4000-8000-000000000001'; follower uuid:='65700000-0000-4000-8000-000000000002';
 late uuid:='65700000-0000-4000-8000-000000000003'; outsider uuid:='65700000-0000-4000-8000-000000000004';
 v text; h text; k text; k2 text; s jsonb; event_uuid uuid;
 look constant jsonb:='{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","sidelocks":"none","beard":"none","mustache":"none","beardColor":"brown","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","lipColor":"none","glasses":"none","glassesColor":"ink","glassesSecond":"ink","hat":"none","hatColor":"ink","hatSecond":"gray","outfit":"sweater","outfitColor":"blue","outfitSecond":"white","necklace":"none","ears":"none","extra":"none","background":"gray"}'::jsonb;
begin
 select version into v from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1;
 perform set_config('request.jwt.claim.sub',author::text,true);
 select handle into h from private.usernames where user_id=author;
 if h is null then raise exception 'fixture username missing';end if;
 insert into public.public_profile_drafts(user_id,handle,public_name,status,published,search_discoverable,show_status_public,publication_consent_at,publication_privacy_version,avatar_look)
 values(author,h,'Status QA author','before',true,true,true,now(),v,look)
 on conflict(user_id) do update set public_name=excluded.public_name,status=excluded.status,published=true,search_discoverable=true,
 show_status_public=true,publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version,avatar_look=excluded.avatar_look;
 insert into private.user_follows(follower_id,followed_id) values(follower,author);
 -- Initial publication and changes while disabled are not backfilled.
 set local role authenticated;
 update public.public_profile_drafts set status='while disabled' where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.my_followed_status_unread_count()<>0 or pg_temp.status_list()->>'status_enabled' is distinct from 'false' then raise exception 'Status leaked while disabled';end if;
 reset role;update private.followed_status_notification_control set enabled=true where singleton;
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or pg_temp.status_list()->>'status_enabled' is distinct from 'true' then raise exception 'Old status backfilled';end if;
 -- A deliberate new status should notify current follower once.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='new public status' where user_id=author;
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Self notified';end if;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 s:=pg_temp.status_list();k:=s->'items'->0->>'key';
 if jsonb_array_length(s->'items')<>1 or k not like 'status:%' or s->'items'->0->>'snippet' is distinct from 'new public status'
  or s->'items'->0->>'project_id' is not null or public.my_followed_status_unread_count()<>1
  or (s->>'waiting')::bigint<>1 or s->'people'->0->>'public_name' is distinct from 'Status QA author'
  or s->'projects'<>'[]'::jsonb then raise exception 'Status missing or incorrect: %',s;end if;
 if not ((s->'items'->0) ? 'avatar_look') or s->'items'->0->'avatar_look' is distinct from look or s->'items'->0->'avatar_look' is distinct from (public.read_public_profile(h)->'avatar_look') then raise exception 'Status avatar is not the public avatar projection';end if;
 reset role;update private.custom_avatar_controls set enabled=false where singleton;
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if pg_temp.status_list()->'items'->0->'avatar_look' is distinct from 'null'::jsonb then raise exception 'Avatar gate bypassed';end if;
 reset role;update private.custom_avatar_controls set enabled=true where singleton;
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list(1)->'items')<>0 or jsonb_array_length(pg_temp.status_list(null,true)->'items')<>0 then raise exception 'Status appears in project/attention scope';end if;
 if public.open_my_notification(k)->>'handle' is distinct from h then raise exception 'Status did not open';end if;
 if public.my_followed_status_unread_count()<>0
  or jsonb_array_length(pg_temp.status_list(null,false,true)->'items')<>0 then raise exception 'Status receipt incorrectly read';end if;
 if public.open_my_notification(k)->>'handle' is distinct from h then raise exception 'Status open not idempotent';end if;
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='new public status',bio='changed unrelated field' where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if pg_temp.status_list()->'items'->0->>'key' is distinct from k or public.my_followed_status_unread_count()<>0 then raise exception 'Unchanged status repeated';end if;
 -- A later follower, and a nonfollower, get no event or receipt even with guessed exact key.
 reset role;insert into private.user_follows(follower_id,followed_id) values(late,author);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',late::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k) is not null then raise exception 'Later follow backfilled';end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k) is not null then raise exception 'Nonfollower accessed event';end if;
 -- Unlisted profile / hidden status removes existing event, reinstating visibility does not re-emit.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set search_discoverable=false where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k) is not null then raise exception 'Unlisted leaked';end if;
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set search_discoverable=true where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Relisting resurrected event';end if;
 -- New status notifies both current followers, and read state is separate.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='second public update' where user_id=author;
 perform set_config('request.jwt.claim.sub',late::text,true);
 k2:=pg_temp.status_list()->'items'->0->>'key';if k2 is null or k2=k then raise exception 'New event not issued';end if;
 if public.open_my_notification(k2)->>'handle' is distinct from h then raise exception 'Late follower failed current event';end if;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if public.my_followed_status_unread_count()<>1 or public.open_my_notification(k) is not null then raise exception 'Cross-user receipt or superseded event accessible';end if;
 -- An unfollow/re-follow in the same transaction cannot resurrect an old event.
 reset role;delete from private.user_follows where follower_id=follower and followed_id=author;
 insert into private.user_follows(follower_id,followed_id) values(follower,author);
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k2) is not null then raise exception 'Refollow resurrected event';end if;
 -- Blocking removes access, even to an event already read.
 reset role;insert into private.user_blocks(blocker_id,blocked_id) values(author,late);
 set local role authenticated;perform set_config('request.jwt.claim.sub',late::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k2) is not null then raise exception 'Blocked user accessed event';end if;
 -- Private/hidden status cannot create a notification, and re-show alone does not create one.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set show_status_public=false,status='private text' where user_id=author;
 update public.public_profile_drafts set show_status_public=true where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Hidden or re-shown text backfilled';end if;
 -- Legal acceptance withdrawal deletes the event; reaccepting without new status cannot backfill.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='consent test' where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 k:=pg_temp.status_list()->'items'->0->>'key';
 if k is null then raise exception 'Consent fixture missing';end if;
 reset role;delete from public.legal_acceptances where user_id=author and slug='privacy' and version=v;
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 or public.open_my_notification(k) is not null then raise exception 'Revoked legal consent leaked';end if;
 reset role;insert into public.legal_acceptances(user_id,slug,version) values(author,'privacy',v);
 set local role authenticated;perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Reacceptance backfilled';end if;
 -- Private profile and empty status must both invalidate prior notification, with no relisting backfill.
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='before private' where user_id=author;
 update public.public_profile_drafts set published=false where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Private profile leaked';end if;
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set published=true,search_discoverable=true,publication_consent_at=now(),publication_privacy_version=v where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Republishing backfilled';end if;
 perform set_config('request.jwt.claim.sub',author::text,true);
 update public.public_profile_drafts set status='before clear' where user_id=author;
 update public.public_profile_drafts set status='' where user_id=author;
 perform set_config('request.jwt.claim.sub',follower::text,true);
 if jsonb_array_length(pg_temp.status_list()->'items')<>0 then raise exception 'Cleared status leaked';end if;
 reset role;
 if has_table_privilege('authenticated','private.followed_status_events','SELECT') or has_table_privilege('authenticated','private.followed_status_audience','SELECT')
  or has_table_privilege('authenticated','private.followed_status_receipts','INSERT') or has_function_privilege('anon','public.my_followed_status_unread_count()','EXECUTE')
  or has_function_privilege('anon','private.my_followed_status_rows()','EXECUTE') or has_function_privilege('anon','private.open_followed_status_notification(uuid)','EXECUTE')
 then raise exception 'Status ACL too broad';end if;
end $$;
rollback;
