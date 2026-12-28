-- Supplied chapter superscriptions are edition metadata, not invented verses.
-- Preserve reviewed original heading anchors separately from verse mappings.
alter table public.scripture_edition_collections add column expected_heading_anchors integer not null default 0 check(expected_heading_anchors between 0 and 100000);
create table public.scripture_edition_heading_anchors (
  edition_id bigint not null,
  source_chapter_key text not null,
  verse_id bigint not null references public.verses(id) on delete restrict,
  ordinal integer not null check(ordinal>=1),
  primary key(edition_id,source_chapter_key,ordinal),
  foreign key(edition_id,source_chapter_key) references public.scripture_edition_chapters(edition_id,source_chapter_key) on delete cascade,
  unique(edition_id,source_chapter_key,verse_id)
);
create index scripture_edition_heading_verse_idx on public.scripture_edition_heading_anchors(verse_id,edition_id);
alter table public.scripture_edition_heading_anchors enable row level security;
revoke all on public.scripture_edition_heading_anchors from public,anon,authenticated;
grant select on public.scripture_edition_heading_anchors to anon,authenticated;
grant select,insert,update,delete on public.scripture_edition_heading_anchors to service_role;
create policy scripture_edition_heading_public_read on public.scripture_edition_heading_anchors for select to anon,authenticated
using(exists(select 1 from public.scripture_edition_collections e where e.id=edition_id and e.published_at is not null and e.rights_reviewed));
create trigger scripture_edition_heading_immutable before insert or update or delete on public.scripture_edition_heading_anchors
for each row execute function private.guard_scripture_edition_content();
create function private.guard_scripture_edition_heading() returns trigger
language plpgsql set search_path='' as $$
begin
  if not exists(
    select 1 from public.scripture_edition_chapters ch
    join public.scripture_edition_collections e on e.id=ch.edition_id
    join public.verses v on v.id=new.verse_id and not v.omitted_in_base
    join public.chapters c on c.id=v.chapter_id and c.number=ch.chapter_number
    join public.books b on b.id=c.book_id and b.slug=ch.source_book_key and b.work_id=e.work_id
    where ch.edition_id=new.edition_id and ch.source_chapter_key=new.source_chapter_key and ch.heading is not null
  ) then raise exception 'Invalid original heading anchor' using errcode='22023'; end if;
  return new;
end $$;
revoke all on function private.guard_scripture_edition_heading() from public,anon,authenticated,service_role;
create trigger scripture_edition_heading_validate before insert or update on public.scripture_edition_heading_anchors
for each row execute function private.guard_scripture_edition_heading();

create or replace function private.guard_scripture_edition_collection() returns trigger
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
      or (select count(*) from public.scripture_edition_footnotes where edition_id=new.id)<>new.expected_footnotes
      or (select count(*) from public.scripture_edition_heading_anchors where edition_id=new.id)<>new.expected_heading_anchors then
      raise exception 'Edition source count mismatch';
    end if;
    if exists(select 1 from public.scripture_edition_heading_anchors h where h.edition_id=new.id
      group by h.source_chapter_key having min(h.ordinal)<>1 or max(h.ordinal)<>count(*))
      or exists(select 1 from public.scripture_edition_heading_anchors h
        join public.scripture_edition_unit_anchors a on a.edition_id=h.edition_id and a.verse_id=h.verse_id
        where h.edition_id=new.id)
    then raise exception 'Edition heading anchors overlap or are out of order';end if;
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
