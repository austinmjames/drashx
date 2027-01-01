-- #71: whom an owner can invite from a public profile, and what the answer gives away.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.project_invitation_controls set enabled=true;
insert into auth.users(id,email,email_confirmed_at) select ('71000000-0000-4000-8000-00000000000'||n)::uuid,'invite'||n||'@example.test',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select ('71000000-0000-4000-8000-00000000000'||n)::uuid,slug,version from public.legal_documents,generate_series(1,3) n where requires_acceptance on conflict do nothing;
create function pg_temp.offered(who uuid,h text) returns text language plpgsql as $$begin perform set_config('request.jwt.claim.sub',coalesce(who::text,''),true);return (select string_agg(x->>'title',',' order by o) from jsonb_array_elements(public.profile_invite_projects(h)) with ordinality t(x,o));end$$;
create function pg_temp.publish(u uuid,h text) returns void language sql as $$insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version)
 select u,h,'Name',true,now(),version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1
 on conflict(user_id) do update set published=true,publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version$$;
do $$
declare owner uuid:='71000000-0000-4000-8000-000000000001';guest uuid:='71000000-0000-4000-8000-000000000002';other uuid:='71000000-0000-4000-8000-000000000003';h text;mine text;a bigint;b bigint;c bigint;
begin
 insert into public.projects(slug,title,owner_id) values('pi-a','Alpha',owner) returning id into a;insert into public.projects(slug,title,owner_id) values('pi-b','beta',owner) returning id into b;insert into public.projects(slug,title,owner_id) values('pi-c','Gamma',other) returning id into c;
 insert into public.project_members(project_id,user_id,role,access_level) values(c,owner,'viewer','admin');
 perform set_config('request.jwt.claim.sub',guest::text,true);h:=public.my_username_status()->>'handle';
 perform set_config('request.jwt.claim.sub',owner::text,true);mine:=public.my_username_status()->>'handle';
 if pg_temp.offered(owner,h) is not null then raise exception 'A private profile was offered';end if;
 perform set_config('request.jwt.claim.sub',guest::text,true);perform pg_temp.publish(guest,h);
 perform set_config('request.jwt.claim.sub',owner::text,true);perform pg_temp.publish(owner,mine);
 if pg_temp.offered(owner,h) is distinct from 'Alpha,beta' then raise exception 'Own projects only, in order: %',pg_temp.offered(owner,h);end if;
 if pg_temp.offered(owner,mine) is not null or pg_temp.offered(null,h) is not null or pg_temp.offered(owner,'nobody-here') is not null then raise exception 'Self, signed out or unknown';end if;
 insert into public.project_members(project_id,user_id,role,access_level) values(a,guest,'viewer','read_only');
 if pg_temp.offered(owner,h) is distinct from 'beta' then raise exception 'A member was offered';end if;
 perform public.request_username_project_invite(b,h,'read_only','{}');
 if pg_temp.offered(owner,h) is not null then raise exception 'A pending invitation was offered';end if;
 update private.direct_project_invites set expires_at=now()-interval '1 minute',created_at=now()-interval '15 days' where project_id=b;
 if pg_temp.offered(owner,h) is distinct from 'beta' then raise exception 'An expired invitation still blocks';end if;
 insert into private.user_blocks(blocker_id,blocked_id) values(guest,owner);
 if pg_temp.offered(owner,h) is not null then raise exception 'Blocked people were offered';end if;
 delete from private.user_blocks where blocker_id=guest;update private.project_invitation_controls set enabled=false;
 if pg_temp.offered(owner,h) is not null then raise exception 'Invitations are off';end if;
 if has_function_privilege('anon','public.profile_invite_projects(text)','EXECUTE') then raise exception 'Signed-out access';end if;
end $$;
rollback;
