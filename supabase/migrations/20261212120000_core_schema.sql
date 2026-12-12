-- DrashX core schema.
--
-- Reference texts (works, books, chapters, verses, base translations) are
-- readable by anyone. Project content is readable only by project members.
-- Writes to reference texts are service-role only (the import script).
-- Project writes follow the role on project_members:
--   owner      membership, project settings, and everything an editor can do
--   editor     translations, commentaries, articles, project text, reorder
--   viewer     read
--
-- Helpers live in the private schema so PostgREST does not expose them.
-- They are security definer so membership lookups do not recurse through RLS.
-- Each one checks auth.uid() itself.

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Reference texts. A "work" is a corpus (Tanakh, New Testament, later others).
-- ---------------------------------------------------------------------------

create table public.works (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  language_code text not null,
  direction text not null,
  license text not null,
  source_url text not null,
  attribution text not null,
  sort_order integer not null,
  constraint works_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint works_direction_check check (direction in ('rtl', 'ltr')),
  constraint works_sort_order_check check (sort_order >= 0),
  constraint works_sort_order_unique unique (sort_order)
);

create table public.books (
  id bigint generated always as identity primary key,
  work_id bigint not null references public.works (id) on delete cascade,
  slug text not null,
  title text not null,
  abbreviation text not null,
  osis_code text not null,
  sort_order integer not null,
  constraint books_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint books_sort_order_check check (sort_order >= 0),
  constraint books_work_slug_unique unique (work_id, slug),
  constraint books_work_osis_unique unique (work_id, osis_code),
  constraint books_work_sort_unique unique (work_id, sort_order)
);

create table public.chapters (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books (id) on delete cascade,
  number integer not null,
  constraint chapters_number_check check (number >= 1),
  constraint chapters_book_number_unique unique (book_id, number)
);

create table public.verses (
  id bigint generated always as identity primary key,
  chapter_id bigint not null references public.chapters (id) on delete cascade,
  number integer not null,
  -- Empty for a normal verse. Reserved for later split verses such as "12a".
  suffix text not null default '',
  osis_id text not null unique,
  original_text text not null default '',
  -- True when the base critical edition has no text at this traditional number
  -- (Matthew 17:21, 18:11, and 23:14 in SBLGNT) but a translation still does.
  omitted_in_base boolean not null default false,
  constraint verses_number_check check (number >= 0),
  constraint verses_suffix_check check (suffix ~ '^[a-z]*$'),
  constraint verses_chapter_number_unique unique (chapter_id, number, suffix),
  constraint verses_original_text_check check (
    (omitted_in_base and original_text = '')
    or ((not omitted_in_base) and char_length(btrim(original_text)) > 0)
  )
);

create table public.translations (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  language_code text not null default 'en',
  license text not null,
  source_url text not null,
  attribution text not null,
  constraint translations_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

-- The English edition that seeds a new project's editable translation.
create table public.work_base_translations (
  work_id bigint primary key references public.works (id) on delete cascade,
  translation_id bigint not null references public.translations (id) on delete restrict
);

create index work_base_translations_translation_id_idx
  on public.work_base_translations (translation_id);

create table public.verse_translations (
  verse_id bigint not null references public.verses (id) on delete cascade,
  translation_id bigint not null references public.translations (id) on delete cascade,
  body text not null,
  primary key (verse_id, translation_id),
  constraint verse_translations_body_check check (char_length(btrim(body)) > 0)
);

create index verse_translations_translation_id_idx
  on public.verse_translations (translation_id);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------

create table public.projects (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  owner_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint projects_title_check check (char_length(btrim(title)) > 0)
);

create index projects_owner_id_idx on public.projects (owner_id);

create table public.project_members (
  project_id bigint not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id),
  constraint project_members_role_check check (
    role in ('owner', 'editor', 'viewer')
  )
);

create index project_members_user_id_idx on public.project_members (user_id);

-- Created after project_members so SQL-language bodies can be checked.
create or replace function private.project_role(p_project_id bigint)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.project_members m
  where m.project_id = p_project_id
    and m.user_id = (select auth.uid())
$$;

create or replace function private.can_read(p_project_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.project_role(p_project_id) is not null
$$;

create or replace function private.can_edit(p_project_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.project_role(p_project_id) in ('owner', 'editor')
$$;

create or replace function private.is_owner(p_project_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.project_role(p_project_id) = 'owner'
$$;

create table public.project_invites (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects (id) on delete cascade,
  email text not null,
  role text not null,
  token text not null unique default (
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
  ),
  invited_by uuid not null references auth.users (id) on delete restrict,
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint project_invites_email_lower check (email = lower(email)),
  constraint project_invites_email_shape check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Ownership is not granted through an invite.
  constraint project_invites_role_check check (role in ('editor', 'viewer'))
);

create index project_invites_project_id_idx on public.project_invites (project_id);
create index project_invites_invited_by_idx on public.project_invites (invited_by);

create unique index project_invites_open_email_idx
  on public.project_invites (project_id, email)
  where accepted_at is null;

create table public.project_books (
  project_id bigint not null references public.projects (id) on delete cascade,
  book_id bigint not null references public.books (id) on delete restrict,
  primary key (project_id, book_id)
);

create index project_books_book_id_idx on public.project_books (book_id);

-- Editable English, seeded from the work's base translation and then diverging.
create table public.project_verse_translations (
  project_id bigint not null references public.projects (id) on delete cascade,
  verse_id bigint not null references public.verses (id) on delete restrict,
  body text not null,
  base_translation_id bigint references public.translations (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, verse_id)
);

create index project_verse_translations_verse_id_idx
  on public.project_verse_translations (verse_id);

create index project_verse_translations_base_translation_id_idx
  on public.project_verse_translations (base_translation_id);

create index project_verse_translations_updated_by_idx
  on public.project_verse_translations (updated_by);

create table public.book_introductions (
  project_id bigint not null references public.projects (id) on delete cascade,
  book_id bigint not null references public.books (id) on delete restrict,
  title text not null default '',
  body text not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, book_id),
  constraint book_introductions_body_check check (char_length(btrim(body)) > 0)
);

create index book_introductions_book_id_idx on public.book_introductions (book_id);
create index book_introductions_updated_by_idx on public.book_introductions (updated_by);

create table public.chapter_introductions (
  project_id bigint not null references public.projects (id) on delete cascade,
  chapter_id bigint not null references public.chapters (id) on delete restrict,
  body text not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (project_id, chapter_id),
  constraint chapter_introductions_body_check check (char_length(btrim(body)) > 0)
);

create index chapter_introductions_chapter_id_idx
  on public.chapter_introductions (chapter_id);

create index chapter_introductions_updated_by_idx
  on public.chapter_introductions (updated_by);

-- kind:
--   lemma    numbered note. lemma is the quoted phrase, body follows an em dash
--   note     secondary note, printed with a box bullet
--   callout  titled sidebar (chapter icon, chiasm, and similar)
-- Body may contain {{fn:N}} markers. N is commentary_footnotes.sort_order.
-- Export assigns the printed number; it is not stored, because footnotes
-- restart at the bottom of each page.
create table public.commentaries (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects (id) on delete cascade,
  verse_id bigint not null references public.verses (id) on delete restrict,
  author_id uuid not null references auth.users (id) on delete restrict,
  sort_order integer not null,
  kind text not null default 'lemma',
  lemma text,
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint commentaries_sort_order_check check (sort_order >= 0),
  constraint commentaries_kind_check check (kind in ('lemma', 'note', 'callout')),
  constraint commentaries_body_check check (char_length(btrim(body)) > 0),
  constraint commentaries_callout_title_check check (
    kind <> 'callout' or (title is not null and char_length(btrim(title)) > 0)
  )
);

create index commentaries_project_verse_sort_idx
  on public.commentaries (project_id, verse_id, sort_order);

create index commentaries_verse_id_idx on public.commentaries (verse_id);
create index commentaries_author_id_idx on public.commentaries (author_id);

create table public.commentary_footnotes (
  id bigint generated always as identity primary key,
  commentary_id bigint not null references public.commentaries (id) on delete cascade,
  sort_order integer not null,
  body text not null,
  constraint commentary_footnotes_sort_order_check check (sort_order >= 1),
  constraint commentary_footnotes_body_check check (char_length(btrim(body)) > 0),
  constraint commentary_footnotes_order_unique unique (commentary_id, sort_order)
);

-- Appendix essays. Section headings live in the markdown body.
-- Footnote markers are {{fn:N}}. Export letters them A, B, C per page.
create table public.articles (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete restrict,
  title text not null,
  sort_order integer not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint articles_sort_order_check check (sort_order >= 0),
  constraint articles_title_check check (char_length(btrim(title)) > 0),
  constraint articles_body_check check (char_length(btrim(body)) > 0)
);

create index articles_project_sort_idx on public.articles (project_id, sort_order);
create index articles_author_id_idx on public.articles (author_id);

create table public.article_footnotes (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.articles (id) on delete cascade,
  sort_order integer not null,
  body text not null,
  constraint article_footnotes_sort_order_check check (sort_order >= 1),
  constraint article_footnotes_body_check check (char_length(btrim(body)) > 0),
  constraint article_footnotes_order_unique unique (article_id, sort_order)
);

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.protect_project_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id cannot be changed';
  end if;
  return new;
end;
$$;

-- The creating user is not a member yet, so this insert cannot pass RLS.
-- Security definer (owner bypasses RLS) is what writes the first membership.
create or replace function private.add_project_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

create or replace function private.guard_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  remaining integer;
begin
  -- A cascading project delete removes members after this trigger would
  -- otherwise refuse to drop the last owner. Depth 1 is a direct delete.
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' and old.role = 'owner' then
    select count(*) into remaining
    from public.project_members m
    where m.project_id = old.project_id
      and m.role = 'owner'
      and m.user_id <> old.user_id;
    if remaining < 1 then
      raise exception 'project must keep an owner';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.role = 'owner' and new.role is distinct from 'owner' then
    select count(*) into remaining
    from public.project_members m
    where m.project_id = old.project_id
      and m.role = 'owner'
      and m.user_id <> old.user_id;
    if remaining < 1 then
      raise exception 'project must keep an owner';
    end if;
  end if;

  return new;
end;
$$;

create trigger projects_touch_updated_at
  before update on public.projects
  for each row execute function private.touch_updated_at();

create trigger projects_protect_owner
  before update on public.projects
  for each row execute function private.protect_project_owner();

create trigger projects_add_owner
  after insert on public.projects
  for each row execute function private.add_project_owner();

create trigger project_members_guard_owner
  before update or delete on public.project_members
  for each row execute function private.guard_last_owner();

create trigger project_verse_translations_touch
  before update on public.project_verse_translations
  for each row execute function private.touch_updated_at();

create trigger book_introductions_touch
  before update on public.book_introductions
  for each row execute function private.touch_updated_at();

create trigger chapter_introductions_touch
  before update on public.chapter_introductions
  for each row execute function private.touch_updated_at();

create trigger commentaries_touch
  before update on public.commentaries
  for each row execute function private.touch_updated_at();

create trigger articles_touch
  before update on public.articles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Commentary and article write checks used by footnote policies
-- ---------------------------------------------------------------------------

create or replace function private.can_write_commentary(p_commentary_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_edit(c.project_id)
  from public.commentaries c
  where c.id = p_commentary_id
$$;

create or replace function private.can_read_commentary(p_commentary_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_read(c.project_id)
  from public.commentaries c
  where c.id = p_commentary_id
$$;

create or replace function private.can_write_article(p_article_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_edit(a.project_id)
  from public.articles a
  where a.id = p_article_id
$$;

create or replace function private.can_read_article(p_article_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_read(a.project_id)
  from public.articles a
  where a.id = p_article_id
$$;

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

create or replace function public.accept_project_invite(p_token text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.project_invites%rowtype;
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  if p_token is null or char_length(p_token) < 16 then
    raise exception 'invite not found';
  end if;

  select * into inv
  from public.project_invites
  where token = p_token
  for update;

  if not found then
    raise exception 'invite not found';
  end if;
  if inv.accepted_at is not null then
    raise exception 'invite already accepted';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;
  if caller_email = '' or caller_email <> inv.email then
    raise exception 'invite email does not match this account';
  end if;

  insert into public.project_members (project_id, user_id, role)
  values (inv.project_id, caller, inv.role)
  on conflict (project_id, user_id) do nothing;

  update public.project_invites
  set accepted_at = now()
  where id = inv.id
    and accepted_at is null;

  return inv.project_id;
end;
$$;

-- Copies the base English into the project for one book.
-- Existing edited verses are left alone.
create or replace function public.seed_project_book(p_project_id bigint, p_book_id bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted integer;
begin
  if (select auth.uid()) is null or not private.can_edit(p_project_id) then
    raise exception 'not allowed';
  end if;
  if not exists (
    select 1
    from public.project_books pb
    where pb.project_id = p_project_id
      and pb.book_id = p_book_id
  ) then
    raise exception 'book is not in this project';
  end if;

  insert into public.project_verse_translations (
    project_id,
    verse_id,
    body,
    base_translation_id,
    updated_by
  )
  select
    p_project_id,
    v.id,
    vt.body,
    vt.translation_id,
    (select auth.uid())
  from public.verses v
  join public.chapters c on c.id = v.chapter_id
  join public.books b on b.id = c.book_id
  join public.work_base_translations wbt on wbt.work_id = b.work_id
  join public.verse_translations vt
    on vt.verse_id = v.id
   and vt.translation_id = wbt.translation_id
  where b.id = p_book_id
  on conflict (project_id, verse_id) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

revoke all on function private.project_role(bigint) from public;
revoke all on function private.can_read(bigint) from public;
revoke all on function private.can_edit(bigint) from public;
revoke all on function private.is_owner(bigint) from public;
revoke all on function private.can_write_commentary(bigint) from public;
revoke all on function private.can_read_commentary(bigint) from public;
revoke all on function private.can_write_article(bigint) from public;
revoke all on function private.can_read_article(bigint) from public;
revoke all on function private.touch_updated_at() from public;
revoke all on function private.add_project_owner() from public;
revoke all on function private.protect_project_owner() from public;
revoke all on function private.guard_last_owner() from public;
-- Accepts every open invite addressed to the signed-in account's email.
-- Called after register, login, and when an invite link is opened.
create or replace function public.accept_my_invites()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
  accepted integer := 0;
  inv public.project_invites%rowtype;
begin
  if caller is null or caller_email = '' then
    return 0;
  end if;

  for inv in
    select *
    from public.project_invites
    where email = caller_email
      and accepted_at is null
      and expires_at >= now()
    for update
  loop
    insert into public.project_members (project_id, user_id, role)
    values (inv.project_id, caller, inv.role)
    on conflict (project_id, user_id) do nothing;

    update public.project_invites
    set accepted_at = now()
    where id = inv.id
      and accepted_at is null;

    accepted := accepted + 1;
  end loop;

  return accepted;
end;
$$;

revoke all on function public.accept_project_invite(text) from public;
revoke all on function public.accept_my_invites() from public;
revoke all on function public.seed_project_book(bigint, bigint) from public;

grant execute on function private.project_role(bigint) to authenticated;
grant execute on function private.can_read(bigint) to authenticated;
grant execute on function private.can_edit(bigint) to authenticated;
grant execute on function private.is_owner(bigint) to authenticated;
grant execute on function private.can_write_commentary(bigint) to authenticated;
grant execute on function private.can_read_commentary(bigint) to authenticated;
grant execute on function private.can_write_article(bigint) to authenticated;
grant execute on function private.can_read_article(bigint) to authenticated;
grant execute on function public.accept_project_invite(text) to authenticated;
grant execute on function public.accept_my_invites() to authenticated;
grant execute on function public.seed_project_book(bigint, bigint) to authenticated;

-- Trigger functions are fired by the table owner. Authenticated still needs
-- execute so a non-superuser session can run the statement that fires them.
grant execute on function private.touch_updated_at() to authenticated;
grant execute on function private.add_project_owner() to authenticated;
grant execute on function private.protect_project_owner() to authenticated;
grant execute on function private.guard_last_owner() to authenticated;

-- ---------------------------------------------------------------------------
-- Grants. RLS is the real gate. service_role bypasses RLS and loads texts.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

grant select on
  public.works,
  public.books,
  public.chapters,
  public.verses,
  public.translations,
  public.work_base_translations,
  public.verse_translations
to anon, authenticated;

grant select, insert, update, delete on
  public.projects,
  public.project_members,
  public.project_invites,
  public.project_books,
  public.project_verse_translations,
  public.book_introductions,
  public.chapter_introductions,
  public.commentaries,
  public.commentary_footnotes,
  public.articles,
  public.article_footnotes
to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.works enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.verses enable row level security;
alter table public.translations enable row level security;
alter table public.work_base_translations enable row level security;
alter table public.verse_translations enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_invites enable row level security;
alter table public.project_books enable row level security;
alter table public.project_verse_translations enable row level security;
alter table public.book_introductions enable row level security;
alter table public.chapter_introductions enable row level security;
alter table public.commentaries enable row level security;
alter table public.commentary_footnotes enable row level security;
alter table public.articles enable row level security;
alter table public.article_footnotes enable row level security;

alter table public.works force row level security;
alter table public.books force row level security;
alter table public.chapters force row level security;
alter table public.verses force row level security;
alter table public.translations force row level security;
alter table public.work_base_translations force row level security;
alter table public.verse_translations force row level security;
alter table public.projects force row level security;
alter table public.project_members force row level security;
alter table public.project_invites force row level security;
alter table public.project_books force row level security;
alter table public.project_verse_translations force row level security;
alter table public.book_introductions force row level security;
alter table public.chapter_introductions force row level security;
alter table public.commentaries force row level security;
alter table public.commentary_footnotes force row level security;
alter table public.articles force row level security;
alter table public.article_footnotes force row level security;

create policy works_select on public.works
  for select to anon, authenticated
  using (true);

create policy books_select on public.books
  for select to anon, authenticated
  using (true);

create policy chapters_select on public.chapters
  for select to anon, authenticated
  using (true);

create policy verses_select on public.verses
  for select to anon, authenticated
  using (true);

create policy translations_select on public.translations
  for select to anon, authenticated
  using (true);

create policy work_base_translations_select on public.work_base_translations
  for select to anon, authenticated
  using (true);

create policy verse_translations_select on public.verse_translations
  for select to anon, authenticated
  using (true);

create policy projects_select on public.projects
  for select to authenticated
  using ((select private.can_read(id)));

create policy projects_insert on public.projects
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy projects_update on public.projects
  for update to authenticated
  using ((select private.can_edit(id)))
  with check ((select private.can_edit(id)));

create policy projects_delete on public.projects
  for delete to authenticated
  using ((select private.is_owner(id)));

create policy project_members_select on public.project_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.can_read(project_id))
  );

create policy project_members_insert on public.project_members
  for insert to authenticated
  with check ((select private.is_owner(project_id)));

create policy project_members_update on public.project_members
  for update to authenticated
  using ((select private.is_owner(project_id)))
  with check ((select private.is_owner(project_id)));

create policy project_members_delete on public.project_members
  for delete to authenticated
  using ((select private.is_owner(project_id)));

create policy project_invites_select on public.project_invites
  for select to authenticated
  using (
    (select private.is_owner(project_id))
    or email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );

create policy project_invites_insert on public.project_invites
  for insert to authenticated
  with check (
    (select private.is_owner(project_id))
    and invited_by = (select auth.uid())
  );

create policy project_invites_delete on public.project_invites
  for delete to authenticated
  using ((select private.is_owner(project_id)));

create policy project_books_select on public.project_books
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy project_books_insert on public.project_books
  for insert to authenticated
  with check ((select private.can_edit(project_id)));

create policy project_books_delete on public.project_books
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy project_verse_translations_select on public.project_verse_translations
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy project_verse_translations_insert on public.project_verse_translations
  for insert to authenticated
  with check ((select private.can_edit(project_id)));

create policy project_verse_translations_update on public.project_verse_translations
  for update to authenticated
  using ((select private.can_edit(project_id)))
  with check ((select private.can_edit(project_id)));

create policy project_verse_translations_delete on public.project_verse_translations
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy book_introductions_select on public.book_introductions
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy book_introductions_insert on public.book_introductions
  for insert to authenticated
  with check ((select private.can_edit(project_id)));

create policy book_introductions_update on public.book_introductions
  for update to authenticated
  using ((select private.can_edit(project_id)))
  with check ((select private.can_edit(project_id)));

create policy book_introductions_delete on public.book_introductions
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy chapter_introductions_select on public.chapter_introductions
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy chapter_introductions_insert on public.chapter_introductions
  for insert to authenticated
  with check ((select private.can_edit(project_id)));

create policy chapter_introductions_update on public.chapter_introductions
  for update to authenticated
  using ((select private.can_edit(project_id)))
  with check ((select private.can_edit(project_id)));

create policy chapter_introductions_delete on public.chapter_introductions
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy commentaries_select on public.commentaries
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy commentaries_insert on public.commentaries
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.can_edit(project_id))
  );

create policy commentaries_update on public.commentaries
  for update to authenticated
  using ((select private.can_edit(project_id)))
  with check ((select private.can_edit(project_id)));

create policy commentaries_delete on public.commentaries
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy commentary_footnotes_select on public.commentary_footnotes
  for select to authenticated
  using ((select private.can_read_commentary(commentary_id)));

create policy commentary_footnotes_insert on public.commentary_footnotes
  for insert to authenticated
  with check ((select private.can_write_commentary(commentary_id)));

create policy commentary_footnotes_update on public.commentary_footnotes
  for update to authenticated
  using ((select private.can_write_commentary(commentary_id)))
  with check ((select private.can_write_commentary(commentary_id)));

create policy commentary_footnotes_delete on public.commentary_footnotes
  for delete to authenticated
  using ((select private.can_write_commentary(commentary_id)));

create policy articles_select on public.articles
  for select to authenticated
  using ((select private.can_read(project_id)));

create policy articles_insert on public.articles
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.can_edit(project_id))
  );

create policy articles_update on public.articles
  for update to authenticated
  using ((select private.can_edit(project_id)))
  with check ((select private.can_edit(project_id)));

create policy articles_delete on public.articles
  for delete to authenticated
  using ((select private.can_edit(project_id)));

create policy article_footnotes_select on public.article_footnotes
  for select to authenticated
  using ((select private.can_read_article(article_id)));

create policy article_footnotes_insert on public.article_footnotes
  for insert to authenticated
  with check ((select private.can_write_article(article_id)));

create policy article_footnotes_update on public.article_footnotes
  for update to authenticated
  using ((select private.can_write_article(article_id)))
  with check ((select private.can_write_article(article_id)));

create policy article_footnotes_delete on public.article_footnotes
  for delete to authenticated
  using ((select private.can_write_article(article_id)));

-- Realtime for the tables a collaborator will watch. The publication exists
-- on hosted Supabase; local tests create it before this migration.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.project_verse_translations,
      public.commentaries,
      public.commentary_footnotes,
      public.articles,
      public.article_footnotes,
      public.chapter_introductions,
      public.book_introductions;
  end if;
end $$;

-- Catalog rows so a project can choose books before verse text is imported.
-- Verse text still arrives through scripts/import-texts.ts --load.
insert into public.works (
  slug, title, language_code, direction, license, source_url, attribution, sort_order
) values
  (
    'tanakh', 'Hebrew Bible', 'hbo', 'rtl', 'cc-by-4.0',
    'https://github.com/openscriptures/morphhb',
    'Open Scriptures Hebrew Bible, CC BY 4.0. The Westminster Leningrad Codex is public domain.',
    1
  ),
  (
    'nt', 'New Testament', 'grc', 'ltr', 'cc-by-4.0',
    'https://github.com/LogosBible/SBLGNT',
    'SBL Greek New Testament, copyright 2010 Society of Biblical Literature and Logos Bible Software, CC BY 4.0.',
    2
  );

insert into public.translations (
  slug, title, language_code, license, source_url, attribution
) values
  (
    'jps-1917',
    'The Holy Scriptures: A New Translation (JPS 1917)',
    'en', 'public-domain', 'https://www.sefaria.org',
    'JPS 1917 is in the public domain.'
  ),
  (
    'web', 'World English Bible', 'en', 'public-domain',
    'https://github.com/TehShrike/world-english-bible',
    'The World English Bible is in the public domain.'
  );

insert into public.work_base_translations (work_id, translation_id)
select w.id, t.id
from public.works w
join public.translations t
  on (w.slug = 'tanakh' and t.slug = 'jps-1917')
  or (w.slug = 'nt' and t.slug = 'web');

insert into public.books (work_id, slug, title, abbreviation, osis_code, sort_order)
select w.id, v.slug, v.title, v.osis_code, v.osis_code, v.sort_order
from (values

  ('tanakh', 'genesis', 'Genesis', 'Gen', 1),
  ('tanakh', 'exodus', 'Exodus', 'Exod', 2),
  ('tanakh', 'leviticus', 'Leviticus', 'Lev', 3),
  ('tanakh', 'numbers', 'Numbers', 'Num', 4),
  ('tanakh', 'deuteronomy', 'Deuteronomy', 'Deut', 5),
  ('tanakh', 'joshua', 'Joshua', 'Josh', 6),
  ('tanakh', 'judges', 'Judges', 'Judg', 7),
  ('tanakh', '1-samuel', 'I Samuel', '1Sam', 8),
  ('tanakh', '2-samuel', 'II Samuel', '2Sam', 9),
  ('tanakh', '1-kings', 'I Kings', '1Kgs', 10),
  ('tanakh', '2-kings', 'II Kings', '2Kgs', 11),
  ('tanakh', 'isaiah', 'Isaiah', 'Isa', 12),
  ('tanakh', 'jeremiah', 'Jeremiah', 'Jer', 13),
  ('tanakh', 'ezekiel', 'Ezekiel', 'Ezek', 14),
  ('tanakh', 'hosea', 'Hosea', 'Hos', 15),
  ('tanakh', 'joel', 'Joel', 'Joel', 16),
  ('tanakh', 'amos', 'Amos', 'Amos', 17),
  ('tanakh', 'obadiah', 'Obadiah', 'Obad', 18),
  ('tanakh', 'jonah', 'Jonah', 'Jonah', 19),
  ('tanakh', 'micah', 'Micah', 'Mic', 20),
  ('tanakh', 'nahum', 'Nahum', 'Nah', 21),
  ('tanakh', 'habakkuk', 'Habakkuk', 'Hab', 22),
  ('tanakh', 'zephaniah', 'Zephaniah', 'Zeph', 23),
  ('tanakh', 'haggai', 'Haggai', 'Hag', 24),
  ('tanakh', 'zechariah', 'Zechariah', 'Zech', 25),
  ('tanakh', 'malachi', 'Malachi', 'Mal', 26),
  ('tanakh', 'psalms', 'Psalms', 'Ps', 27),
  ('tanakh', 'proverbs', 'Proverbs', 'Prov', 28),
  ('tanakh', 'job', 'Job', 'Job', 29),
  ('tanakh', 'song-of-songs', 'Song of Songs', 'Song', 30),
  ('tanakh', 'ruth', 'Ruth', 'Ruth', 31),
  ('tanakh', 'lamentations', 'Lamentations', 'Lam', 32),
  ('tanakh', 'ecclesiastes', 'Ecclesiastes', 'Eccl', 33),
  ('tanakh', 'esther', 'Esther', 'Esth', 34),
  ('tanakh', 'daniel', 'Daniel', 'Dan', 35),
  ('tanakh', 'ezra', 'Ezra', 'Ezra', 36),
  ('tanakh', 'nehemiah', 'Nehemiah', 'Neh', 37),
  ('tanakh', '1-chronicles', 'I Chronicles', '1Chr', 38),
  ('tanakh', '2-chronicles', 'II Chronicles', '2Chr', 39),
  ('nt', 'matthew', 'Matthew', 'Matt', 1),
  ('nt', 'mark', 'Mark', 'Mark', 2),
  ('nt', 'luke', 'Luke', 'Luke', 3),
  ('nt', 'john', 'John', 'John', 4),
  ('nt', 'acts', 'Acts', 'Acts', 5),
  ('nt', 'romans', 'Romans', 'Rom', 6),
  ('nt', '1-corinthians', 'I Corinthians', '1Cor', 7),
  ('nt', '2-corinthians', 'II Corinthians', '2Cor', 8),
  ('nt', 'galatians', 'Galatians', 'Gal', 9),
  ('nt', 'ephesians', 'Ephesians', 'Eph', 10),
  ('nt', 'philippians', 'Philippians', 'Phil', 11),
  ('nt', 'colossians', 'Colossians', 'Col', 12),
  ('nt', '1-thessalonians', 'I Thessalonians', '1Thess', 13),
  ('nt', '2-thessalonians', 'II Thessalonians', '2Thess', 14),
  ('nt', '1-timothy', 'I Timothy', '1Tim', 15),
  ('nt', '2-timothy', 'II Timothy', '2Tim', 16),
  ('nt', 'titus', 'Titus', 'Titus', 17),
  ('nt', 'philemon', 'Philemon', 'Phlm', 18),
  ('nt', 'hebrews', 'Hebrews', 'Heb', 19),
  ('nt', 'james', 'James', 'Jas', 20),
  ('nt', '1-peter', 'I Peter', '1Pet', 21),
  ('nt', '2-peter', 'II Peter', '2Pet', 22),
  ('nt', '1-john', 'I John', '1John', 23),
  ('nt', '2-john', 'II John', '2John', 24),
  ('nt', '3-john', 'III John', '3John', 25),
  ('nt', 'jude', 'Jude', 'Jude', 26),
  ('nt', 'revelation', 'Revelation', 'Rev', 27)

) as v(work_slug, slug, title, osis_code, sort_order)
join public.works w on w.slug = v.work_slug;
