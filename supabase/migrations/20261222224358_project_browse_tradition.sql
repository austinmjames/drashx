-- #448: optional project-wide Browse Texts preference, not public profile religion.
-- Explicit member-only setting; no backfill, no public disclosure.
begin;
create table public.project_browse_traditions (
 project_id bigint primary key references public.projects(id) on delete cascade,
 tradition text check (tradition is null or tradition in ('judaism','christianity'))
);
alter table public.project_browse_traditions enable row level security;
revoke all on public.project_browse_traditions from public, anon, authenticated;
grant select,insert,update on public.project_browse_traditions to authenticated;
create policy project_browse_traditions_read on public.project_browse_traditions
 for select to authenticated using ((select private.can_read(project_id)));
create policy project_browse_traditions_insert on public.project_browse_traditions
 for insert to authenticated with check ((select private.is_owner(project_id)));
create policy project_browse_traditions_update on public.project_browse_traditions
 for update to authenticated using ((select private.is_owner(project_id))) with check ((select private.is_owner(project_id)));
commit;
