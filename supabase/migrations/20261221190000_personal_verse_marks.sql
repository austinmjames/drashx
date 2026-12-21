-- Personal bookmarks and verse highlights. They do not change scripture or project writing.

create table public.personal_verse_marks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  verse_id bigint not null references public.verses (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  constraint personal_verse_marks_kind_check check (kind in ('bookmark', 'highlight')),
  constraint personal_verse_marks_unique unique (user_id, verse_id, kind)
);

create index personal_verse_marks_user_idx on public.personal_verse_marks (user_id, created_at desc);

alter table public.personal_verse_marks enable row level security;
alter table public.personal_verse_marks force row level security;

revoke all on table public.personal_verse_marks from public, anon, authenticated;
grant select, insert, delete on table public.personal_verse_marks to authenticated;
grant all on table public.personal_verse_marks to service_role;
grant usage, select on sequence public.personal_verse_marks_id_seq to authenticated, service_role;

create policy personal_verse_marks_select on public.personal_verse_marks
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy personal_verse_marks_insert on public.personal_verse_marks
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy personal_verse_marks_delete on public.personal_verse_marks
  for delete to authenticated
  using (user_id = (select auth.uid()));
