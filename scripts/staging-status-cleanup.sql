-- STAGING ONLY, always run after the followed-status check (#657), whether it passed or not.
-- Deletes the three disposable accounts and everything that hangs on them, and puts each control back as it was.
begin;
do $$
begin
 if not exists(select 1 from auth.users where email='qa-writer@drashx-staging.example.invalid') then raise exception 'Not the staging database: the synthetic writer is required';end if;
 delete from auth.users where email like 'qa-657-_@drashx-staging.example.invalid' and id::text like '65700000-0000-4000-a000-00000000000_';
 if to_regclass('private.qa_657_controls') is not null then
  update private.followed_status_notification_control c set enabled=q.enabled from private.qa_657_controls q where q.name='followed_status_notification_control';
  update private.custom_avatar_controls c set enabled=q.enabled from private.qa_657_controls q where q.name='custom_avatar_controls';
  update private.user_follow_controls c set enabled=q.enabled from private.qa_657_controls q where q.name='user_follow_controls';
  update private.user_block_controls c set enabled=q.enabled from private.qa_657_controls q where q.name='user_block_controls';
  drop table private.qa_657_controls;
 end if;
 if exists(select 1 from private.user_follows where follower_id::text like '65700000-0000-4000-a000-%' or followed_id::text like '65700000-0000-4000-a000-%')
  or exists(select 1 from public.public_profile_drafts where user_id::text like '65700000-0000-4000-a000-%')
  or exists(select 1 from private.followed_status_events where author_id::text like '65700000-0000-4000-a000-%') then raise exception 'Something is left over';end if;
end $$;
commit;
select 'accounts left' as what,count(*)::text as value from auth.users where email like 'qa-657-%'
union all select 'follow on',enabled::text from private.user_follow_controls union all select 'block on',enabled::text from private.user_block_controls
union all select 'avatar on',enabled::text from private.custom_avatar_controls union all select 'status on',enabled::text from private.followed_status_notification_control;
