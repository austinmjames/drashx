-- Supabase grants execute on a new function to anon, authenticated, and
-- service_role through default privileges. Revoking from public does not
-- remove that direct anon grant, so invite acceptance and project seeding
-- were still callable without a session.

revoke execute on function public.accept_my_invites() from anon;
revoke execute on function public.accept_project_invite(text) from anon;
revoke execute on function public.seed_project_book(bigint, bigint) from anon;

grant execute on function public.accept_my_invites() to authenticated;
grant execute on function public.accept_project_invite(text) to authenticated;
grant execute on function public.seed_project_book(bigint, bigint) to authenticated;

-- Wrap auth.jwt() so Postgres evaluates it once per statement.
drop policy if exists project_invites_select on public.project_invites;

create policy project_invites_select on public.project_invites
  for select to authenticated
  using (
    (select private.is_owner(project_id))
    or email = lower(coalesce(((select auth.jwt()) ->> 'email'), ''))
  );
