-- STAGING ONLY, run by the release owner before the rest of the #818 check (verify_dec29_rest).
-- Makes three disposable projects: one per screen width owned by the synthetic writer, ten days old with three notes, and
-- one owned by a made-up account where the writer may only read. No password is set, so nobody can sign in as that account.
-- Turns project tools and saved avatars on, remembering how each was, and gives the writer an avatar for the menu check.
-- Running it again starts over. Always finish with staging-dec29-cleanup.sql.
begin;
do $$
declare writer uuid;other constant uuid:='81800000-0000-4000-a000-000000000001';person uuid;project bigint;s text;v bigint;note bigint;
 look constant jsonb:='{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","sidelocks":"none","beard":"none","mustache":"none","beardColor":"brown","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","lipColor":"none","glasses":"none","glassesColor":"ink","glassesSecond":"ink","hat":"none","hatColor":"ink","hatSecond":"gray","outfit":"sweater","outfitColor":"blue","outfitSecond":"white","necklace":"none","ears":"none","extra":"none","background":"gray"}';
begin
 select id into writer from auth.users where email='qa-writer@drashx-staging.example.invalid';
 if writer is null then raise exception 'Not the staging database: the synthetic writer is required';end if;
 if exists(select 1 from public.projects where slug like 'qa-818-%' and owner_id not in(writer,other)) then raise exception 'A qa-818 project belongs to someone else';end if;
 create table if not exists private.qa_818_controls(name text primary key,enabled boolean not null);
 alter table private.qa_818_controls enable row level security;revoke all on private.qa_818_controls from public,anon,authenticated;
 -- A second run keeps what the first one remembered.
 insert into private.qa_818_controls(name,enabled) select 'project_tool_controls',enabled from private.project_tool_controls
  union all select 'custom_avatar_controls',enabled from private.custom_avatar_controls
  -- Remembered so that only a row made here is ever deleted.
  union all select 'writer_had_profile',exists(select 1 from public.public_profile_drafts where user_id=writer) on conflict do nothing;
 if exists(select 1 from public.public_profile_drafts where user_id=writer and avatar_look is not null and avatar_look<>look) then raise exception 'The synthetic writer already has another avatar';end if;
 delete from public.projects where slug like 'qa-818-%' and owner_id in(writer,other);
 insert into auth.users(id,email,email_confirmed_at) values(other,'qa-818-owner@drashx-staging.example.invalid',now()) on conflict do nothing;
 insert into public.legal_acceptances(user_id,slug,version) select other,slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
 update private.project_tool_controls set enabled=true;update private.custom_avatar_controls set enabled=true;
 foreach s in array array['390','1280','viewer'] loop
  person:=case when s='viewer' then other else writer end;
  perform set_config('request.jwt.claim.sub',person::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',person,'role','authenticated')::text,true);
  insert into public.projects(slug,title,owner_id,created_at) values('qa-818-'||s,'QA 818 '||s,person,now()-interval '10 days') returning id into project;
  for n in 1..3 loop
   select id into strict v from public.verses where osis_id='Gen.1.'||n;
   insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(project,v,person,0,'note','QA 818 fixture '||n,'Before, synthetic note '||n) returning id into note;
  end loop;
  -- A contributor without an approved Credit would block every export.
  insert into private.project_credit_choices(user_id,project_id,project_label,mode,credit) values(person,project,'QA 818 '||s,'custom','QA writer')
   on conflict(user_id,project_id) do update set mode='custom',credit='QA writer';
  if s='viewer' then
   insert into public.project_members(project_id,user_id,role) values(project,writer,'viewer');
   -- One earlier version for the viewer to read.
   update public.commentaries set body='After, synthetic note 3' where id=note;
   if not exists(select 1 from private.project_revisions where project_id=project) then raise exception 'The earlier version was not kept';end if;
  end if;
 end loop;
 perform set_config('request.jwt.claim.sub',writer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',writer,'role','authenticated')::text,true);
 insert into public.public_profile_drafts(user_id,avatar_look) values(writer,look) on conflict(user_id) do update set avatar_look=excluded.avatar_look;
end $$;
commit;
select 'project '||slug as what,created_at::date::text as value from public.projects where slug like 'qa-818-%'
union all select 'project tools on',enabled::text from private.project_tool_controls union all select 'saved avatars on',enabled::text from private.custom_avatar_controls;
