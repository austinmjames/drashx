-- Names a book can be searched by. The rows are loaded from data/book-aliases.ts
-- by `npm run import:texts -- --load`. The parser uses that same file offline.
-- Parashah boundaries are small enough to seed here. data/parashot.ts is the
-- same list; the reader and the tests use the file, and this insert is what
-- a database has before the text load.

create table public.book_aliases (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books (id) on delete cascade,
  alias text not null,
  normalized text not null,
  constraint book_aliases_alias_check check (char_length(btrim(alias)) > 0),
  constraint book_aliases_normalized_check check (char_length(normalized) > 0),
  constraint book_aliases_normalized_unique unique (normalized)
);

create index book_aliases_book_id_idx on public.book_aliases (book_id);

grant select on public.book_aliases to anon, authenticated;
grant all on public.book_aliases to service_role;
grant usage, select on sequence public.book_aliases_id_seq to service_role;

alter table public.book_aliases enable row level security;
alter table public.book_aliases force row level security;

create policy book_aliases_select on public.book_aliases
  for select to anon, authenticated
  using (true);

alter table public.sections
  add column range_start text,
  add column range_end text,
  add constraint sections_range_start_check check (
    range_start is null or range_start ~ '^[A-Za-z0-9]+\.[0-9]+\.[0-9]+$'
  ),
  add constraint sections_range_end_check check (
    range_end is null or range_end ~ '^[A-Za-z0-9]+\.[0-9]+\.[0-9]+$'
  ),
  add constraint sections_range_pair_check check (
    (range_start is null and range_end is null)
    or (range_start is not null and range_end is not null)
  );

insert into public.sections (work_id, parent_id, kind, slug, title, sort_order, range_start, range_end)
select w.id, null, 'parashah', v.slug, v.title, v.sort_order, v.range_start, v.range_end
from (values
  ('bereshit', 'Bereshit', 1, 'Gen.1.1', 'Gen.6.8'),
  ('noach', 'Noach', 2, 'Gen.6.9', 'Gen.11.32'),
  ('lech-lecha', 'Lech-Lecha', 3, 'Gen.12.1', 'Gen.17.27'),
  ('vayera', 'Vayera', 4, 'Gen.18.1', 'Gen.22.24'),
  ('chayei-sarah', 'Chayei Sarah', 5, 'Gen.23.1', 'Gen.25.18'),
  ('toldot', 'Toldot', 6, 'Gen.25.19', 'Gen.28.9'),
  ('vayetze', 'Vayetze', 7, 'Gen.28.10', 'Gen.32.3'),
  ('vayishlach', 'Vayishlach', 8, 'Gen.32.4', 'Gen.36.43'),
  ('vayeshev', 'Vayeshev', 9, 'Gen.37.1', 'Gen.40.23'),
  ('miketz', 'Miketz', 10, 'Gen.41.1', 'Gen.44.17'),
  ('vayigash', 'Vayigash', 11, 'Gen.44.18', 'Gen.47.27'),
  ('vayechi', 'Vayechi', 12, 'Gen.47.28', 'Gen.50.26'),
  ('shemot', 'Shemot', 13, 'Exod.1.1', 'Exod.6.1'),
  ('vaera', 'Vaera', 14, 'Exod.6.2', 'Exod.9.35'),
  ('bo', 'Bo', 15, 'Exod.10.1', 'Exod.13.16'),
  ('beshalach', 'Beshalach', 16, 'Exod.13.17', 'Exod.17.16'),
  ('yitro', 'Yitro', 17, 'Exod.18.1', 'Exod.20.26'),
  ('mishpatim', 'Mishpatim', 18, 'Exod.21.1', 'Exod.24.18'),
  ('terumah', 'Terumah', 19, 'Exod.25.1', 'Exod.27.19'),
  ('tetzaveh', 'Tetzaveh', 20, 'Exod.27.20', 'Exod.30.10'),
  ('ki-tisa', 'Ki Tisa', 21, 'Exod.30.11', 'Exod.34.35'),
  ('vayakhel', 'Vayakhel', 22, 'Exod.35.1', 'Exod.38.20'),
  ('pekudei', 'Pekudei', 23, 'Exod.38.21', 'Exod.40.38'),
  ('vayikra', 'Vayikra', 24, 'Lev.1.1', 'Lev.5.26'),
  ('tzav', 'Tzav', 25, 'Lev.6.1', 'Lev.8.36'),
  ('shemini', 'Shemini', 26, 'Lev.9.1', 'Lev.11.47'),
  ('tazria', 'Tazria', 27, 'Lev.12.1', 'Lev.13.59'),
  ('metzora', 'Metzora', 28, 'Lev.14.1', 'Lev.15.33'),
  ('acharei-mot', 'Acharei Mot', 29, 'Lev.16.1', 'Lev.18.30'),
  ('kedoshim', 'Kedoshim', 30, 'Lev.19.1', 'Lev.20.27'),
  ('emor', 'Emor', 31, 'Lev.21.1', 'Lev.24.23'),
  ('behar', 'Behar', 32, 'Lev.25.1', 'Lev.26.2'),
  ('bechukotai', 'Bechukotai', 33, 'Lev.26.3', 'Lev.27.34'),
  ('bamidbar', 'Bamidbar', 34, 'Num.1.1', 'Num.4.20'),
  ('nasso', 'Nasso', 35, 'Num.4.21', 'Num.7.89'),
  ('behaalotecha', 'Beha''alotcha', 36, 'Num.8.1', 'Num.12.16'),
  ('shelach', 'Shelach', 37, 'Num.13.1', 'Num.15.41'),
  ('korach', 'Korach', 38, 'Num.16.1', 'Num.18.32'),
  ('chukat', 'Chukat', 39, 'Num.19.1', 'Num.22.1'),
  ('balak', 'Balak', 40, 'Num.22.2', 'Num.25.9'),
  ('pinchas', 'Pinchas', 41, 'Num.25.10', 'Num.30.1'),
  ('matot', 'Matot', 42, 'Num.30.2', 'Num.32.42'),
  ('masei', 'Masei', 43, 'Num.33.1', 'Num.36.13'),
  ('devarim', 'Devarim', 44, 'Deut.1.1', 'Deut.3.22'),
  ('vaetchanan', 'Vaetchanan', 45, 'Deut.3.23', 'Deut.7.11'),
  ('eikev', 'Eikev', 46, 'Deut.7.12', 'Deut.11.25'),
  ('reeh', 'Re''eh', 47, 'Deut.11.26', 'Deut.16.17'),
  ('shoftim', 'Shoftim', 48, 'Deut.16.18', 'Deut.21.9'),
  ('ki-teitzei', 'Ki Teitzei', 49, 'Deut.21.10', 'Deut.25.19'),
  ('ki-tavo', 'Ki Tavo', 50, 'Deut.26.1', 'Deut.29.8'),
  ('nitzavim', 'Nitzavim', 51, 'Deut.29.9', 'Deut.30.20'),
  ('vayelech', 'Vayelech', 52, 'Deut.31.1', 'Deut.31.30'),
  ('haazinu', 'Haazinu', 53, 'Deut.32.1', 'Deut.32.52'),
  ('vezot-haberakhah', 'V''Zot HaBerakhah', 54, 'Deut.33.1', 'Deut.34.12')
) as v(slug, title, sort_order, range_start, range_end)
join public.works w on w.slug = 'tanakh';
