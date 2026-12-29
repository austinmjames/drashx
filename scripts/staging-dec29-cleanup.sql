-- STAGING ONLY, always run after the rest of the #818 check, whether it passed or not.
-- Deletes the disposable projects (also the ones the check started), the made-up account and the menu avatar, and puts
-- project tools and saved avatars back as they were.
begin;
do $$
declare writer uuid;other constant uuid:='81800000-0000-4000-a000-000000000001';
begin
 select id into writer from auth.users where email='qa-writer@drashx-staging.example.invalid';
 if writer is null then raise exception 'Not the staging database: the synthetic writer is required';end if;
 if to_regclass('private.qa_818_controls') is null then raise exception 'Nothing to clean up: the fixture has not been run';end if;
 delete from public.projects where slug like 'qa-818-%' and owner_id in(writer,other);
 delete from auth.users where id=other and email='qa-818-owner@drashx-staging.example.invalid';
 perform set_config('request.jwt.claim.sub',writer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',writer,'role','authenticated')::text,true);
 if (select enabled from private.qa_818_controls where name='writer_had_profile') then update public.public_profile_drafts set avatar_look=null where user_id=writer;
 else delete from public.public_profile_drafts where user_id=writer;end if;
 update private.project_tool_controls c set enabled=q.enabled from private.qa_818_controls q where q.name='project_tool_controls';
 update private.custom_avatar_controls c set enabled=q.enabled from private.qa_818_controls q where q.name='custom_avatar_controls';
 drop table private.qa_818_controls;
 if exists(select 1 from public.projects where slug like 'qa-818-%') or exists(select 1 from auth.users where id=other)
  or exists(select 1 from public.public_profile_drafts where user_id=writer and avatar_look is not null) then raise exception 'Something is left over';end if;
end $$;
commit;
select 'accounts' as what,count(*)::text as value from auth.users union all select 'projects',count(*)::text from public.projects
union all select 'project tools on',enabled::text from private.project_tool_controls union all select 'saved avatars on',enabled::text from private.custom_avatar_controls;
