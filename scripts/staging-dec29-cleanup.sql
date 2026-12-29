-- STAGING ONLY, always run after the rest of the #818 check, whether it passed, failed or stopped halfway.
-- Four steps, each its own transaction, so a problem in a later one never leaves the switches on. Safe to run again.
-- Deletes only the exact project ids the fixture wrote down and those the check started, and puts the writer's profile back.

-- 1. Both switches, back to what they were.
begin;
do $$
declare n integer;
begin
 if to_regclass('private.qa_818_state') is null then raise exception 'Nothing to clean up: the fixture has not been run';end if;
 if not exists(select 1 from private.qa_818_state q join auth.users u on u.id=q.writer where u.email='qa-writer@drashx-staging.example.invalid') then raise exception 'Not the staging database: the synthetic writer is required';end if;
 update private.project_tool_controls set enabled=(select tools_on from private.qa_818_state);get diagnostics n=row_count;if n<>1 then raise exception 'Project tools: % rows, not one',n;end if;
 update private.custom_avatar_controls set enabled=(select avatars_on from private.qa_818_state);get diagnostics n=row_count;if n<>1 then raise exception 'Saved avatars: % rows, not one',n;end if;
end $$;
commit;

-- 2. The projects, by id, and the made-up account.
begin;
do $$
declare q private.qa_818_state;other constant uuid:='81800000-0000-4000-a000-000000000001';odd text;expected integer;n integer;
begin
 select * into strict q from private.qa_818_state;
 -- The check starts one project per width, named after its workflow run. The fixture saw none, so each of these is from this run.
 insert into private.qa_818_projects select id,slug,owner_id from public.projects where owner_id=q.writer and created_at>=q.started_at
  and slug ~ '^qa-818-starter-[0-9]+-[0-9]+-(390|1280)$' and title='QA 818 starter '||replace(regexp_replace(slug,'^qa-818-starter-',''),'-',' ') on conflict do nothing;
 select string_agg(p.id||' '||p.slug,', ') into odd from public.projects p where p.slug like 'qa-818%' and not exists(select 1 from private.qa_818_projects x where x.id=p.id);
 if odd is not null then raise exception 'Not from this check, look at these first: %',odd;end if;
 select string_agg(p.id||' '||p.slug,', ') into odd from public.projects p join private.qa_818_projects x on x.id=p.id where (p.slug,p.owner_id) is distinct from (x.slug,x.owner_id);
 if odd is not null then raise exception 'Changed since it was written down, look at these first: %',odd;end if;
 select count(*) into expected from public.projects p join private.qa_818_projects x on x.id=p.id;
 delete from public.projects p using private.qa_818_projects x where p.id=x.id and p.slug=x.slug and p.owner_id=x.owner_id;
 get diagnostics n=row_count;if n<>expected then raise exception 'Deleted % projects, not %',n,expected;end if;
 delete from auth.users where id=other and email='qa-818-owner@drashx-staging.example.invalid';
end $$;
commit;

-- 3. The writer's profile, then compared with what was written down. Only the times and the name counter may differ.
begin;
do $$
declare q private.qa_818_state;old public.profiles;was public.public_profile_drafts;now_is jsonb;
begin
 select * into strict q from private.qa_818_state;old:=jsonb_populate_record(null::public.profiles,q.profile);
 perform set_config('request.jwt.claim.sub',q.writer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',q.writer,'role','authenticated')::text,true);
 update public.profiles set full_name=old.full_name,religion=old.religion,reader_prefs=old.reader_prefs,details_prompted_at=old.details_prompted_at,collaboration_name=old.collaboration_name where id=q.writer;
 select to_jsonb(p) into now_is from public.profiles p where p.id=q.writer;
 if now_is-'updated_at'-'collaboration_revision' is distinct from q.profile-'updated_at'-'collaboration_revision' then raise exception 'The writer’s account profile is not what it was';end if;
 if q.public_profile is null then delete from public.public_profile_drafts where user_id=q.writer;
 else
  was:=jsonb_populate_record(null::public.public_profile_drafts,q.public_profile);
  update public.public_profile_drafts set avatar_look=null,public_name=was.public_name,status=was.status,bio=was.bio where user_id=q.writer;
 end if;
 select to_jsonb(d) into now_is from public.public_profile_drafts d where d.user_id=q.writer;
 if now_is-'updated_at' is distinct from q.public_profile-'updated_at' then raise exception 'The writer’s public profile is not what it was';end if;
end $$;
commit;

-- 4. The counts and switches against the start. Only then is the record of this run removed.
begin;
do $$
declare q private.qa_818_state;
begin
 select * into strict q from private.qa_818_state;
 if (q.users,q.projects,q.commentaries,q.revisions,q.maps) is distinct from ((select count(*) from auth.users),(select count(*) from public.projects),(select count(*) from public.commentaries),(select count(*) from private.project_revisions),(select count(*) from private.project_maps))
  then raise exception 'Counts differ from the start: % users, % projects, % notes, % versions, % maps before',q.users,q.projects,q.commentaries,q.revisions,q.maps;end if;
 if (q.tools_on,q.avatars_on) is distinct from ((select enabled from private.project_tool_controls),(select enabled from private.custom_avatar_controls)) then raise exception 'A switch is not what it was';end if;
 drop table private.qa_818_projects;drop table private.qa_818_state;
end $$;
commit;
select 'all put back' as what,'yes' as value union all select 'accounts',count(*)::text from auth.users union all select 'projects',count(*)::text from public.projects
union all select 'project tools on',enabled::text from private.project_tool_controls union all select 'saved avatars on',enabled::text from private.custom_avatar_controls;
