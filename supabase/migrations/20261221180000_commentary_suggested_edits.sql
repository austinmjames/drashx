-- Pending commentary suggestions. The saved note changes only when its author
-- or a project admin accepts a suggestion whose base revision still matches.

create table public.commentary_suggested_edits (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects (id) on delete cascade,
  commentary_id bigint not null references public.commentaries (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete restrict,
  base_updated_at timestamptz not null,
  proposed_body text not null,
  proposed_document jsonb not null,
  proposed_notes jsonb not null default '[]'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete restrict,
  constraint commentary_suggested_edits_body_check check (char_length(btrim(proposed_body)) between 1 and 20000),
  constraint commentary_suggested_edits_document_check check (
    proposed_document ->> 'type' = 'doc' and octet_length(proposed_document::text) <= 150000
  ),
  constraint commentary_suggested_edits_notes_check check (jsonb_typeof(proposed_notes) = 'array' and jsonb_array_length(proposed_notes) <= 100),
  constraint commentary_suggested_edits_status_check check (status in ('pending', 'accepted', 'rejected', 'withdrawn', 'stale'))
);

create index commentary_suggested_edits_note_idx
  on public.commentary_suggested_edits (commentary_id, status, id);

create or replace function private.guard_commentary_suggestion() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare note_project bigint;
begin
  if tg_op = 'INSERT' then
    select project_id into note_project from public.commentaries where id = new.commentary_id;
    if note_project is null or note_project <> new.project_id then
      raise exception 'Suggestion must stay on its commentary' using errcode = '42501';
    end if;
    if new.author_id is distinct from (select auth.uid()) or new.status <> 'pending' then
      raise exception 'Suggestion author mismatch' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
    or new.project_id is distinct from old.project_id
    or new.commentary_id is distinct from old.commentary_id
    or new.author_id is distinct from old.author_id
    or new.base_updated_at is distinct from old.base_updated_at
    or new.proposed_body is distinct from old.proposed_body
    or new.proposed_document is distinct from old.proposed_document
    or new.proposed_notes is distinct from old.proposed_notes
    or new.created_at is distinct from old.created_at then
    raise exception 'Suggestion text cannot change' using errcode = '42501';
  end if;
  if old.status <> 'pending' or new.status = 'pending' then
    raise exception 'Only a pending suggestion can be resolved' using errcode = '42501';
  end if;
  new.resolved_at = now();
  new.resolved_by = (select auth.uid());
  return new;
end $$;

revoke all on function private.guard_commentary_suggestion() from public, anon;
create trigger guard_commentary_suggestion
  before insert or update on public.commentary_suggested_edits
  for each row execute function private.guard_commentary_suggestion();

alter table public.commentary_suggested_edits enable row level security;
alter table public.commentary_suggested_edits force row level security;

revoke all on table public.commentary_suggested_edits from public, anon, authenticated;
grant select, insert, update on table public.commentary_suggested_edits to authenticated;
grant all on table public.commentary_suggested_edits to service_role;
grant usage, select on sequence public.commentary_suggested_edits_id_seq to authenticated, service_role;

create policy commentary_suggested_edits_select on public.commentary_suggested_edits
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy commentary_suggested_edits_insert on public.commentary_suggested_edits
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and status = 'pending'
    and (select private.can_read(project_id))
    and (
      (select private.has_project_permission(project_id, 'add_commentary'))
      or (select private.has_project_permission(project_id, 'add_replies'))
    )
    and exists (
      select 1 from public.commentaries c
      where c.id = commentary_id and c.project_id = commentary_suggested_edits.project_id
    )
  );

create policy commentary_suggested_edits_update on public.commentary_suggested_edits
  for update to authenticated
  using (
    status = 'pending'
    and (select private.can_read(project_id))
    and (
      author_id = (select auth.uid())
      or exists (
        select 1 from public.commentaries c
        where c.id = commentary_id
          and private.can_edit_verse_post(c.project_id, c.author_id)
      )
    )
  )
  with check (
    (select private.can_read(project_id))
    and (
      (author_id = (select auth.uid()) and status = 'withdrawn')
      or (
        status in ('accepted', 'rejected', 'stale')
        and exists (
          select 1 from public.commentaries c
          where c.id = commentary_id
            and private.can_edit_verse_post(c.project_id, c.author_id)
        )
      )
    )
  );
