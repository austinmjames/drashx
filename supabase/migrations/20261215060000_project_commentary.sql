-- Preserve plain-text compatibility for existing rows and downstream print readers.
alter table public.commentaries
  add column body_doc jsonb,
  add column end_verse_id bigint references public.verses (id) on delete cascade;
alter table public.book_introductions add column body_doc jsonb;
alter table public.chapter_introductions add column body_doc jsonb;

create table public.project_introductions (
  project_id bigint primary key references public.projects on delete cascade,
  body text not null check (length(btrim(body)) > 0),
  body_doc jsonb not null
);
create table public.parashah_introductions (
  project_id bigint references public.projects on delete cascade,
  section_id bigint references public.sections on delete cascade,
  body text not null check (length(btrim(body)) > 0),
  body_doc jsonb not null,
  primary key (project_id, section_id)
);
create table public.project_verse_translation_footnotes (
  project_id bigint references public.projects on delete cascade,
  verse_id bigint references public.verses on delete cascade,
  sort_order integer check (sort_order > 0),
  body text not null check (length(btrim(body)) > 0),
  primary key (project_id, verse_id, sort_order)
);

do $$
declare relation text;
begin
  foreach relation in array array['project_introductions', 'parashah_introductions', 'project_verse_translation_footnotes']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select, insert, update, delete on public.%I to authenticated', relation);
    execute format('grant all on public.%I to service_role', relation);
    execute format('create policy member_read on public.%I for select to authenticated using ((select private.can_read(project_id)))', relation);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check ((select private.can_edit(project_id)))', relation);
    execute format('create policy editor_update on public.%I for update to authenticated using ((select private.can_edit(project_id))) with check ((select private.can_edit(project_id)))', relation);
    execute format('create policy editor_delete on public.%I for delete to authenticated using ((select private.can_edit(project_id)))', relation);
  end loop;
end $$;
