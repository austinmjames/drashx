-- #668: what the public page headers show. A person's joined date is kept as a date only, in a table nobody can read or
-- change directly, and is told only while their public page can be opened:
-- listed or unlisted, never private. A project's own address is told only to its managers.
begin;
-- No default yet: an account whose sign-up time is unknown keeps no date, rather than today's.
alter table private.usernames add column joined_on date;
update private.usernames n set joined_on=(u.created_at at time zone 'UTC')::date
 from auth.users u where u.id=n.user_id and u.created_at is not null;
-- Every account gets its row here as it is made (assign_auth_username), so from now on that day is the joined date.
alter table private.usernames alter column joined_on set default ((now() at time zone 'UTC')::date);

create function public.public_profile_joined(p_handle text) returns date
language sql stable security definer set search_path='' as $$
 select n.joined_on from private.usernames n join public.public_profile_drafts d on d.user_id=n.user_id
 where d.handle=p_handle and public.read_public_profile(p_handle) is not null
$$;
revoke all on function public.public_profile_joined(text) from public,anon,authenticated,service_role;
grant execute on function public.public_profile_joined(text) to anon,authenticated;

create function public.managed_public_project(p_public_id uuid) returns text
language sql stable security definer set search_path='' as $$
 select p.slug from private.project_publications s join public.projects p on p.id=s.project_id
 where s.public_id=p_public_id and public.read_published_project(p_public_id) is not null and private.is_project_admin(p.id)
$$;
revoke all on function public.managed_public_project(uuid) from public,anon,authenticated,service_role;
grant execute on function public.managed_public_project(uuid) to authenticated;
commit;
