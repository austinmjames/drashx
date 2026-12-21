-- Translator-written back-translations. Nothing here generates text.
create table public.project_back_translations (
  project_id bigint not null references public.projects (id) on delete cascade,
  verse_id bigint not null references public.verses (id) on delete restrict,
  body text not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, verse_id),
  constraint project_back_translations_body_present check (body ~ '[^[:space:]]'),
  constraint project_back_translations_body_length check (char_length(body) <= 8000)
);

create index project_back_translations_verse_id_idx on public.project_back_translations (verse_id);

alter table public.project_back_translations enable row level security;
alter table public.project_back_translations force row level security;

revoke all on public.project_back_translations from public, anon, authenticated;
grant select on public.project_back_translations to authenticated;
grant insert (project_id, verse_id, body, updated_by), update (body, updated_by), delete on public.project_back_translations to authenticated;

create policy project_back_translations_read on public.project_back_translations
  for select to authenticated
  using (private.can_read(project_id));

create policy project_back_translations_insert on public.project_back_translations
  for insert to authenticated
  with check (
    private.has_project_permission(project_id, 'edit_translation')
    and updated_by = (select auth.uid())
  );

create policy project_back_translations_update on public.project_back_translations
  for update to authenticated
  using (private.has_project_permission(project_id, 'edit_translation'))
  with check (
    private.has_project_permission(project_id, 'edit_translation')
    and updated_by = (select auth.uid())
  );

create policy project_back_translations_delete on public.project_back_translations
  for delete to authenticated
  using (private.has_project_permission(project_id, 'edit_translation'));
