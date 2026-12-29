-- #237 safety prerequisite: direct Data API deletion predates the guarded
-- solo-project workflow and can cascade shared work. No user deletion is
-- available until eligibility, typed confirmation and legal review are ready.
-- Keep privileged maintenance and the existing select/insert/update grants.
begin;
drop policy if exists projects_delete on public.projects;
revoke delete on table public.projects from public, anon, authenticated;
commit;
