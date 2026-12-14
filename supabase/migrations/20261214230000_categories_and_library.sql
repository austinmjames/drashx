-- R2e book browser and personal library.
--
-- categories is the catalog tree (Tanakh > Torah > …). category_religions
-- tags the roots that seed a religion's starting library. works and books
-- point at a category. user_library_items stores include and exclude
-- overrides. user_library_prefs remembers which religion those defaults
-- were confirmed for, so a later religion change can offer a reset and
-- does not drop books on its own.
--
-- profiles.religion belongs to R2d. This migration does not add it. The
-- app treats a missing religion as the Tanakh-only library.

create table public.categories (
  id bigint generated always as identity primary key,
  parent_id bigint references public.categories (id) on delete cascade,
  slug text not null,
  name text not null,
  sort integer not null,
  constraint categories_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint categories_name_check check (char_length(btrim(name)) > 0),
  constraint categories_sort_check check (sort >= 0),
  constraint categories_sibling_slug_unique unique nulls not distinct (parent_id, slug),
  constraint categories_sibling_sort_unique unique nulls not distinct (parent_id, sort)
);

create index categories_parent_id_idx on public.categories (parent_id);
create index categories_slug_idx on public.categories (slug);

create or replace function private.guard_category_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  cycle_found boolean;
begin
  if new.parent_id is null then
    return new;
  end if;

  if new.parent_id is not distinct from new.id then
    raise exception 'category parent cycle';
  end if;

  if not exists (select 1 from public.categories where id = new.parent_id) then
    raise exception 'parent category not found';
  end if;

  with recursive ancestors as (
    select c.id, c.parent_id
    from public.categories c
    where c.id = new.parent_id
    union all
    select c.id, c.parent_id
    from public.categories c
    join ancestors a on c.id = a.parent_id
  )
  select exists (select 1 from ancestors where id = new.id)
  into cycle_found;

  if cycle_found then
    raise exception 'category parent cycle';
  end if;

  return new;
end;
$$;

create trigger categories_guard_parent
  before insert or update of parent_id on public.categories
  for each row execute function private.guard_category_parent();

revoke all on function private.guard_category_parent() from public, anon, authenticated;
grant execute on function private.guard_category_parent() to service_role;

create table public.category_religions (
  category_id bigint not null references public.categories (id) on delete cascade,
  religion text not null,
  primary key (category_id, religion),
  constraint category_religions_religion_check check (
    religion in (
      'Jewish',
      'Catholic',
      'Protestant',
      'Muslim',
      'Latter-day Saint',
      'None',
      'Other'
    )
  )
);

insert into public.categories (parent_id, slug, name, sort) values
  (null, 'tanakh', 'Tanakh', 1),
  (null, 'deuterocanon', 'Deuterocanon', 2),
  (null, 'new-testament', 'New Testament', 3),
  (null, 'jewish-apocrypha', 'Jewish Apocrypha', 4),
  (null, 'jerusalem-talmud', 'Jerusalem Talmud', 5),
  (null, 'babylonian-talmud', 'Babylonian Talmud', 6),
  (null, 'pirkei-avot', 'Pirkei Avot', 7),
  (null, 'christian-apocrypha', 'Christian Apocrypha', 8),
  (null, 'didache', 'Didache', 9),
  (null, 'quran', 'Quran', 10),
  (null, 'book-of-mormon', 'Book of Mormon', 11),
  (null, 'doctrine-and-covenants', 'Doctrine and Covenants', 12);

insert into public.categories (parent_id, slug, name, sort)
select parent.id, v.slug, v.name, v.sort
from (values
  ('tanakh', 'torah', 'Torah', 1),
  ('tanakh', 'neviim', 'Nevi''im', 2),
  ('tanakh', 'ketuvim', 'Ketuvim', 3),
  ('new-testament', 'gospels', 'Gospels', 1),
  ('new-testament', 'acts', 'Acts', 2),
  ('new-testament', 'epistles', 'Epistles', 3),
  ('new-testament', 'revelation', 'Revelation', 4)
) as v(parent_slug, slug, name, sort)
join public.categories parent
  on parent.slug = v.parent_slug
 and parent.parent_id is null;

insert into public.category_religions (category_id, religion)
select c.id, v.religion
from (values
  ('tanakh', 'Jewish'),
  ('tanakh', 'Catholic'),
  ('tanakh', 'Protestant'),
  ('tanakh', 'Latter-day Saint'),
  ('tanakh', 'None'),
  ('tanakh', 'Other'),
  ('deuterocanon', 'Catholic'),
  ('new-testament', 'Catholic'),
  ('new-testament', 'Protestant'),
  ('new-testament', 'Latter-day Saint'),
  ('jewish-apocrypha', 'Jewish'),
  ('jerusalem-talmud', 'Jewish'),
  ('babylonian-talmud', 'Jewish'),
  ('pirkei-avot', 'Jewish'),
  ('quran', 'Muslim'),
  ('book-of-mormon', 'Latter-day Saint'),
  ('doctrine-and-covenants', 'Latter-day Saint')
) as v(slug, religion)
join public.categories c
  on c.slug = v.slug
 and c.parent_id is null;

alter table public.works
  add column category_id bigint references public.categories (id);

alter table public.books
  add column category_id bigint references public.categories (id);

create index works_category_id_idx on public.works (category_id);
create index books_category_id_idx on public.books (category_id);

update public.works w
set category_id = c.id
from public.categories c
where c.parent_id is null
  and (
    (w.slug = 'tanakh' and c.slug = 'tanakh')
    or (w.slug = 'nt' and c.slug = 'new-testament')
  );

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'tanakh'
  and c.slug = 'torah'
  and b.slug in ('genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy');

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'tanakh'
  and c.slug = 'neviim'
  and b.slug in (
    'joshua', 'judges', '1-samuel', '2-samuel', '1-kings', '2-kings',
    'isaiah', 'jeremiah', 'ezekiel', 'hosea', 'joel', 'amos', 'obadiah',
    'jonah', 'micah', 'nahum', 'habakkuk', 'zephaniah', 'haggai',
    'zechariah', 'malachi'
  );

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'tanakh'
  and c.slug = 'ketuvim'
  and b.slug in (
    'psalms', 'proverbs', 'job', 'song-of-songs', 'ruth', 'lamentations',
    'ecclesiastes', 'esther', 'daniel', 'ezra', 'nehemiah',
    '1-chronicles', '2-chronicles'
  );

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'new-testament'
  and c.slug = 'gospels'
  and b.slug in ('matthew', 'mark', 'luke', 'john');

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'new-testament'
  and c.slug = 'acts'
  and b.slug = 'acts';

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'new-testament'
  and c.slug = 'epistles'
  and b.slug in (
    'romans', '1-corinthians', '2-corinthians', 'galatians', 'ephesians',
    'philippians', 'colossians', '1-thessalonians', '2-thessalonians',
    '1-timothy', '2-timothy', 'titus', 'philemon', 'hebrews', 'james',
    '1-peter', '2-peter', '1-john', '2-john', '3-john', 'jude'
  );

update public.books b
set category_id = c.id
from public.categories c
join public.categories parent on parent.id = c.parent_id
where parent.slug = 'new-testament'
  and c.slug = 'revelation'
  and b.slug = 'revelation';

do $$
begin
  if exists (select 1 from public.works where category_id is null) then
    raise exception 'a work has no category';
  end if;
  if exists (select 1 from public.books where category_id is null) then
    raise exception 'a book has no category';
  end if;
end $$;

create table public.user_library_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id bigint references public.categories (id) on delete cascade,
  book_id bigint references public.books (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now(),
  constraint user_library_items_action_check check (action in ('include', 'exclude')),
  constraint user_library_items_one_target check (
    (category_id is not null and book_id is null)
    or (category_id is null and book_id is not null)
  )
);

create unique index user_library_items_user_category_key
  on public.user_library_items (user_id, category_id)
  where category_id is not null;

create unique index user_library_items_user_book_key
  on public.user_library_items (user_id, book_id)
  where book_id is not null;

create index user_library_items_user_id_idx on public.user_library_items (user_id);
create index user_library_items_category_id_idx on public.user_library_items (category_id);
create index user_library_items_book_id_idx on public.user_library_items (book_id);

create table public.user_library_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  basis_religion text not null,
  dismissed_religion text,
  constraint user_library_prefs_basis_check check (
    basis_religion in (
      'Jewish',
      'Catholic',
      'Protestant',
      'Muslim',
      'Latter-day Saint',
      'None',
      'Other'
    )
  ),
  constraint user_library_prefs_dismissed_check check (
    dismissed_religion is null
    or dismissed_religion in (
      'Jewish',
      'Catholic',
      'Protestant',
      'Muslim',
      'Latter-day Saint',
      'None',
      'Other'
    )
  )
);

grant select on public.categories, public.category_religions to anon, authenticated;
grant select, insert, update, delete on public.user_library_items, public.user_library_prefs to authenticated;
grant all on public.categories, public.category_religions, public.user_library_items, public.user_library_prefs to service_role;

grant usage, select on sequence public.categories_id_seq to service_role;
grant usage, select on sequence public.user_library_items_id_seq to authenticated, service_role;

revoke all on public.user_library_items, public.user_library_prefs from anon;

alter table public.categories enable row level security;
alter table public.category_religions enable row level security;
alter table public.user_library_items enable row level security;
alter table public.user_library_prefs enable row level security;

alter table public.categories force row level security;
alter table public.category_religions force row level security;
alter table public.user_library_items force row level security;
alter table public.user_library_prefs force row level security;

create policy categories_select on public.categories
  for select to anon, authenticated
  using (true);

create policy category_religions_select on public.category_religions
  for select to anon, authenticated
  using (true);

create policy user_library_items_select on public.user_library_items
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy user_library_items_insert on public.user_library_items
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy user_library_items_update on public.user_library_items
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy user_library_items_delete on public.user_library_items
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy user_library_prefs_select on public.user_library_prefs
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy user_library_prefs_insert on public.user_library_prefs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy user_library_prefs_update on public.user_library_prefs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy user_library_prefs_delete on public.user_library_prefs
  for delete to authenticated
  using (user_id = (select auth.uid()));
