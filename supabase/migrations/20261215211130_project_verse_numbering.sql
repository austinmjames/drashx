-- An optional project-wide presentation setting, not a change to verse identity.
create table public.project_verse_numbering (
  project_id bigint primary key references public.projects(id) on delete cascade,
  numbering text not null check (numbering in ('hebrew', 'english'))
);

alter table public.project_verse_numbering enable row level security;
revoke all on public.project_verse_numbering from public, anon, authenticated;
grant select, insert, update on public.project_verse_numbering to authenticated;

create policy project_verse_numbering_read on public.project_verse_numbering
  for select to authenticated using ((select private.can_read(project_id)));
create policy project_verse_numbering_add on public.project_verse_numbering
  for insert to authenticated with check ((select private.is_owner(project_id)));
create policy project_verse_numbering_change on public.project_verse_numbering
  for update to authenticated
  using ((select private.is_owner(project_id)))
  with check ((select private.is_owner(project_id)));
