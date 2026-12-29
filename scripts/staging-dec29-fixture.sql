-- STAGING ONLY, run by the release owner before the rest of the #818 check (verify_dec29_rest). One transaction: all or nothing.
-- Makes three disposable projects: one per screen width owned by the synthetic writer, ten days old with three notes, and
-- one owned by a made-up account where the writer may only read. No password is set, so nobody can sign in as that account.
-- Turns project tools and saved avatars on and gives the writer an avatar for the menu check.
-- Refuses to start unless nothing of this check is there yet. First it writes down, in private.qa_818_*: both switches, the
-- writer's whole profile, how many rows there are, and the exact id of each project. Always finish with staging-dec29-cleanup.sql.
begin;
do $$
declare writer uuid;other constant uuid:='81800000-0000-4000-a000-000000000001';person uuid;project bigint;s text;v bigint;note bigint;
 look constant jsonb:='{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","sidelocks":"none","beard":"none","mustache":"none","beardColor":"brown","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","lipColor":"none","glasses":"none","glassesColor":"ink","glassesSecond":"ink","hat":"none","hatColor":"ink","hatSecond":"gray","outfit":"sweater","outfitColor":"blue","outfitSecond":"white","necklace":"none","ears":"none","extra":"none","background":"gray"}';
begin
 select id into writer from auth.users where email='qa-writer@drashx-staging.example.invalid';
 if writer is null then raise exception 'Not the staging database: the synthetic writer is required';end if;
 if to_regclass('private.qa_818_state') is not null or to_regclass('private.qa_818_projects') is not null then raise exception 'An earlier run is still here: run the cleanup first';end if;
 if exists(select 1 from public.projects where slug like 'qa-818%') then raise exception 'A project named qa-818 already exists';end if;
 if exists(select 1 from auth.users where id=other or email='qa-818-owner@drashx-staging.example.invalid') then raise exception 'The made-up account already exists';end if;
 if exists(select 1 from public.public_profile_drafts where user_id=writer and avatar_look is not null) then raise exception 'The synthetic writer already has an avatar';end if;
 if (select count(*) from private.project_tool_controls)<>1 or (select count(*) from private.custom_avatar_controls)<>1 then raise exception 'Each switch must be exactly one row';end if;
 if not exists(select 1 from public.profiles where id=writer) then raise exception 'The synthetic writer has no profile';end if;

 create table private.qa_818_state(singleton boolean primary key default true check(singleton),started_at timestamptz not null,writer uuid not null,tools_on boolean not null,avatars_on boolean not null,
  profile jsonb not null,public_profile jsonb,users bigint not null,projects bigint not null,commentaries bigint not null,revisions bigint not null,maps bigint not null);
 create table private.qa_818_projects(id bigint primary key,slug text not null unique,owner_id uuid not null);
 alter table private.qa_818_state enable row level security;alter table private.qa_818_projects enable row level security;
 revoke all on private.qa_818_state,private.qa_818_projects from public,anon,authenticated;
 insert into private.qa_818_state(started_at,writer,tools_on,avatars_on,profile,public_profile,users,projects,commentaries,revisions,maps)
  select now(),writer,(select enabled from private.project_tool_controls),(select enabled from private.custom_avatar_controls),(select to_jsonb(p) from public.profiles p where p.id=writer),(select to_jsonb(d) from public.public_profile_drafts d where d.user_id=writer),
   (select count(*) from auth.users),(select count(*) from public.projects),(select count(*) from public.commentaries),(select count(*) from private.project_revisions),(select count(*) from private.project_maps);

 insert into auth.users(id,email,email_confirmed_at) values(other,'qa-818-owner@drashx-staging.example.invalid',now());
 insert into public.legal_acceptances(user_id,slug,version) select other,slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
 update private.project_tool_controls set enabled=true;update private.custom_avatar_controls set enabled=true;
 foreach s in array array['390','1280','viewer'] loop
  person:=case when s='viewer' then other else writer end;
  perform set_config('request.jwt.claim.sub',person::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'role','authenticated')::text,true);
  insert into public.projects(slug,title,owner_id,created_at) values('qa-818-'||s,'QA 818 '||s,person,now()-interval '10 days') returning id into project;
  insert into private.qa_818_projects values(project,'qa-818-'||s,person);
  for n in 1..3 loop
   select id into strict v from public.verses where osis_id='Gen.1.'||n;
   insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(project,v,person,0,'note','QA 818 fixture '||n,'Before, synthetic note '||n) returning id into note;
  end loop;
  -- A contributor without an approved Credit would block every export.
  insert into private.project_credit_choices(user_id,project_id,project_label,mode,credit) values(person,project,'QA 818 '||s,'custom','QA writer')
   on conflict(user_id,project_id) do update set mode='custom',credit='QA writer';
  if s='viewer' then
   insert into public.project_members(project_id,user_id,role) values(project,writer,'viewer');
   -- One earlier version for the viewer to look for.
   update public.commentaries set body='After, synthetic note 3' where id=note;
   if not exists(select 1 from private.project_revisions where project_id=project) then raise exception 'The earlier version was not kept';end if;
  end if;
 end loop;
 perform set_config('request.jwt.claim.sub',writer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',writer,'role','authenticated')::text,true);
 insert into public.public_profile_drafts(user_id,avatar_look) values(writer,look) on conflict(user_id) do update set avatar_look=excluded.avatar_look;
end $$;
commit;
select 'project '||id as what,slug||' owned by '||owner_id as value from private.qa_818_projects
union all select 'before',format('%s users, %s projects, %s notes, tools %s, avatars %s',users,projects,commentaries,tools_on,avatars_on) from private.qa_818_state
union all select 'project tools on',enabled::text from private.project_tool_controls union all select 'saved avatars on',enabled::text from private.custom_avatar_controls;
