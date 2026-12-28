-- #762: additive, edition-scoped Scripture content.
-- No source rows, public editions, project settings or canonical texts are changed.
-- Keep draft content behind database RLS, not merely a UI feature flag.
create table public.scripture_edition_collections (
  id bigint generated always as identity primary key,
  work_id bigint not null references public.works(id) on delete restrict,
  edition_slug text not null check (edition_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(edition_slug)<=80),
  edition_title text not null check (length(btrim(edition_title)) between 1 and 160),
  language_code text not null default 'en' check (language_code ~ '^[a-z]{2,3}(-[A-Za-z0-9]+)*$'),
  license text not null check (license in ('public-domain','cc-by-4.0','cc-by-sa-4.0')),
  attribution text not null check (length(btrim(attribution)) between 1 and 8000),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$' and source_url not like 'https://drive.google.com/%'),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  expected_chapters integer not null check (expected_chapters between 1 and 10000),
  expected_units integer not null check (expected_units between 1 and 1000000),
  expected_footnotes integer not null check (expected_footnotes between 0 and 1000000),
  rights_reviewed boolean not null default false,
  published_at timestamptz,
  unique(work_id, edition_slug),
  check (published_at is null or rights_reviewed)
);

create table public.scripture_edition_chapters (
  edition_id bigint not null references public.scripture_edition_collections(id) on delete cascade,
  source_chapter_key text not null check (length(btrim(source_chapter_key)) between 1 and 240),
  source_book_key text not null check (source_book_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(source_book_key)<=100),
  chapter_number integer not null check (chapter_number>=1),
  label text not null check (length(btrim(label)) between 1 and 250),
  heading text check (heading is null or length(btrim(heading)) between 1 and 10000),
  primary key(edition_id,source_chapter_key),
  unique(edition_id,source_book_key,chapter_number)
);

create table public.scripture_edition_units (
  edition_id bigint not null,
  source_unit_key text not null check (length(btrim(source_unit_key)) between 1 and 240),
  source_chapter_key text not null,
  unit_number integer not null check (unit_number>=1),
  source_ref text not null check (length(btrim(source_ref)) between 1 and 500),
  body text not null check (length(btrim(body)) between 1 and 50000),
  alignment_state text not null default 'review' check (alignment_state in ('review','mapped','variant')),
  variant_note text check (variant_note is null or length(btrim(variant_note)) between 1 and 2000),
  primary key(edition_id,source_unit_key),
  foreign key(edition_id,source_chapter_key) references public.scripture_edition_chapters(edition_id,source_chapter_key) on delete cascade,
  unique(edition_id,source_chapter_key,unit_number),
  check (alignment_state <> 'variant' or variant_note is not null)
);

-- Many-to-many links preserve splits, combined source passages and renumbering.
-- An editorial variant may have no original anchor. It is displayed as such.
create table public.scripture_edition_unit_anchors (
  edition_id bigint not null,
  source_unit_key text not null,
  verse_id bigint not null references public.verses(id) on delete restrict,
  ordinal integer not null check (ordinal>=1),
  primary key(edition_id,source_unit_key,ordinal),
  foreign key(edition_id,source_unit_key) references public.scripture_edition_units(edition_id,source_unit_key) on delete cascade,
  unique(edition_id,source_unit_key,verse_id)
);
create index scripture_edition_anchors_verse_idx on public.scripture_edition_unit_anchors(verse_id,edition_id);

create table public.scripture_edition_footnotes (
  edition_id bigint not null,
  source_unit_key text not null,
  ordinal integer not null check (ordinal>=1),
  source_note_key text not null check (length(btrim(source_note_key)) between 1 and 260),
  label text check (label is null or length(btrim(label)) between 1 and 500),
  title text check (title is null or length(btrim(title)) between 1 and 500),
  anchor text check (anchor is null or length(btrim(anchor)) between 1 and 2000),
  supplied_note_id text check (supplied_note_id is null or length(btrim(supplied_note_id)) between 1 and 260),
  note_type text not null check (length(btrim(note_type)) between 1 and 100),
  body text not null check (length(btrim(body)) between 1 and 50000),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources)='array' and octet_length(sources::text)<=100000),
  primary key(edition_id,source_unit_key,ordinal),
  foreign key(edition_id,source_unit_key) references public.scripture_edition_units(edition_id,source_unit_key) on delete cascade,
  unique(edition_id,source_note_key)
);

-- Publication, rights clearance and the contents must be atomic.
-- Published editions are immutable; corrections ship as a new edition/revision.
create function private.guard_scripture_edition_collection() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' then
    if old.published_at is not null then raise exception 'Published edition is immutable'; end if;
    return old;
  end if;
  if tg_op='UPDATE' and old.published_at is not null then
    raise exception 'Published edition is immutable';
  end if;
  if new.published_at is not null then
    if tg_op='INSERT' then raise exception 'Create the edition as a draft first'; end if;
    if not new.rights_reviewed then raise exception 'Source rights are not reviewed'; end if;
    -- All draft data writers acquire this same edition row lock in the child trigger.
    -- The UPDATE already owns that row lock, serializing publication against imports.
    if (select count(*) from public.scripture_edition_chapters where edition_id=new.id)<>new.expected_chapters
      or (select count(*) from public.scripture_edition_units where edition_id=new.id)<>new.expected_units
      or (select count(*) from public.scripture_edition_footnotes where edition_id=new.id)<>new.expected_footnotes then
      raise exception 'Edition source count mismatch';
    end if;
    if exists (
      select 1 from public.scripture_edition_units u where u.edition_id=new.id and
      (u.alignment_state='review' or (u.alignment_state='mapped' and not exists(
        select 1 from public.scripture_edition_unit_anchors a
          join public.verses v on v.id=a.verse_id
          where a.edition_id=u.edition_id and a.source_unit_key=u.source_unit_key and not v.omitted_in_base
      )))
    ) then raise exception 'Edition has unresolved source alignment'; end if;
    if exists (
      select 1 from public.scripture_edition_unit_anchors a
      join public.verses v on v.id=a.verse_id
      join public.chapters c on c.id=v.chapter_id
      join public.books b on b.id=c.book_id
      where a.edition_id=new.id and b.work_id<>new.work_id
    ) then raise exception 'Edition anchor belongs to another collection'; end if;
    if exists (select 1 from public.scripture_edition_chapters ch where ch.edition_id=new.id
        and not exists(select 1 from public.scripture_edition_units u where u.edition_id=ch.edition_id and u.source_chapter_key=ch.source_chapter_key))
      then raise exception 'Edition chapter has no units'; end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_scripture_edition_collection() from public,anon,authenticated;
create trigger scripture_edition_collection_guard before insert or update or delete
  on public.scripture_edition_collections for each row execute function private.guard_scripture_edition_collection();

create function private.guard_scripture_edition_content() returns trigger
language plpgsql set search_path = '' as $$
declare
  target_id bigint;
  edition_work bigint;
  edition_published timestamptz;
  anchor_work bigint;
begin
  target_id:=case when tg_op='DELETE' then old.edition_id else new.edition_id end;
  if tg_op='UPDATE' and new.edition_id<>old.edition_id then raise exception 'Cannot move edition content between editions'; end if;
  select work_id,published_at into edition_work,edition_published
    from public.scripture_edition_collections where id=target_id for update;
  -- During an allowed draft parent DELETE, cascaded children see no parent.
  if edition_work is null and tg_op='DELETE' then return old; end if;
  if edition_work is null then raise exception 'Unknown edition'; end if;
  if edition_published is not null then raise exception 'Published edition is immutable'; end if;
  if tg_table_name='scripture_edition_unit_anchors' and tg_op<>'DELETE' then
    select b.work_id into anchor_work
      from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where v.id=new.verse_id;
    if anchor_work is distinct from edition_work then raise exception 'Edition anchor belongs to another collection'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.guard_scripture_edition_content() from public,anon,authenticated;
create trigger scripture_edition_chapter_guard before insert or update or delete on public.scripture_edition_chapters
  for each row execute function private.guard_scripture_edition_content();
create trigger scripture_edition_unit_guard before insert or update or delete on public.scripture_edition_units
  for each row execute function private.guard_scripture_edition_content();
create trigger scripture_edition_anchor_guard before insert or update or delete on public.scripture_edition_unit_anchors
  for each row execute function private.guard_scripture_edition_content();
create trigger scripture_edition_footnote_guard before insert or update or delete on public.scripture_edition_footnotes
  for each row execute function private.guard_scripture_edition_content();

alter table public.scripture_edition_collections enable row level security;
alter table public.scripture_edition_chapters enable row level security;
alter table public.scripture_edition_units enable row level security;
alter table public.scripture_edition_unit_anchors enable row level security;
alter table public.scripture_edition_footnotes enable row level security;
revoke all on public.scripture_edition_collections,public.scripture_edition_chapters,public.scripture_edition_units,
  public.scripture_edition_unit_anchors,public.scripture_edition_footnotes from public,anon,authenticated;
grant select on public.scripture_edition_collections,public.scripture_edition_chapters,public.scripture_edition_units,
  public.scripture_edition_unit_anchors,public.scripture_edition_footnotes to anon,authenticated;
grant select,insert,update,delete on public.scripture_edition_collections,public.scripture_edition_chapters,public.scripture_edition_units,
  public.scripture_edition_unit_anchors,public.scripture_edition_footnotes to service_role;
revoke all on sequence public.scripture_edition_collections_id_seq from public,anon,authenticated;
grant usage,select on sequence public.scripture_edition_collections_id_seq to service_role;

create policy scripture_edition_collections_public_read on public.scripture_edition_collections
  for select to anon,authenticated using (published_at is not null and rights_reviewed);
create policy scripture_edition_chapters_public_read on public.scripture_edition_chapters
  for select to anon,authenticated using (exists(select 1 from public.scripture_edition_collections e where e.id=edition_id and e.published_at is not null and e.rights_reviewed));
create policy scripture_edition_units_public_read on public.scripture_edition_units
  for select to anon,authenticated using (exists(select 1 from public.scripture_edition_collections e where e.id=edition_id and e.published_at is not null and e.rights_reviewed));
create policy scripture_edition_anchors_public_read on public.scripture_edition_unit_anchors
  for select to anon,authenticated using (exists(select 1 from public.scripture_edition_collections e where e.id=edition_id and e.published_at is not null and e.rights_reviewed));
create policy scripture_edition_footnotes_public_read on public.scripture_edition_footnotes
  for select to anon,authenticated using (exists(select 1 from public.scripture_edition_collections e where e.id=edition_id and e.published_at is not null and e.rights_reviewed));

-- An edition's existence does not alter work_base_translations or any locked project.
-- No public.translations / public.verse_translations compatibility materialization here.
