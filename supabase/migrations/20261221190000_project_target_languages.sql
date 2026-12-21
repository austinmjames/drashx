-- Additional project translation languages. English remains in project_verse_translations.
create table public.project_target_languages (
  project_id bigint not null references public.projects (id) on delete cascade,
  locale text not null,
  label text not null,
  direction text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (project_id, locale),
  constraint project_target_languages_locale check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$' and locale <> 'en' and locale not like 'en-%'),
  constraint project_target_languages_label check (char_length(btrim(label)) between 1 and 80),
  constraint project_target_languages_direction check (direction in ('rtl', 'ltr'))
);

create table public.project_language_verses (
  project_id bigint not null,
  locale text not null,
  verse_id bigint not null references public.verses (id) on delete restrict,
  body text not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, locale, verse_id),
  foreign key (project_id, locale) references public.project_target_languages (project_id, locale) on delete cascade,
  constraint project_language_verses_body check (body ~ '[^[:space:]]' and char_length(body) <= 8000)
);

alter table public.project_target_languages enable row level security;
alter table public.project_target_languages force row level security;
alter table public.project_language_verses enable row level security;
alter table public.project_language_verses force row level security;

revoke all on public.project_target_languages, public.project_language_verses from public, anon, authenticated;
grant select on public.project_target_languages, public.project_language_verses to authenticated;
grant insert (project_id, locale, label, direction, created_by), delete on public.project_target_languages to authenticated;
grant insert (project_id, locale, verse_id, body, updated_by), update (body, updated_by), delete on public.project_language_verses to authenticated;

create policy project_target_languages_read on public.project_target_languages
  for select to authenticated using (private.can_read(project_id));
create policy project_target_languages_insert on public.project_target_languages
  for insert to authenticated
  with check (private.is_owner(project_id) and created_by = (select auth.uid()));
create policy project_target_languages_delete on public.project_target_languages
  for delete to authenticated using (private.is_owner(project_id));

create policy project_language_verses_read on public.project_language_verses
  for select to authenticated using (private.can_read(project_id));
create policy project_language_verses_insert on public.project_language_verses
  for insert to authenticated
  with check (private.has_project_permission(project_id, 'edit_translation') and updated_by = (select auth.uid()));
create policy project_language_verses_update on public.project_language_verses
  for update to authenticated
  using (private.has_project_permission(project_id, 'edit_translation'))
  with check (private.has_project_permission(project_id, 'edit_translation') and updated_by = (select auth.uid()));
create policy project_language_verses_delete on public.project_language_verses
  for delete to authenticated using (private.has_project_permission(project_id, 'edit_translation'));
