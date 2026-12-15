alter table public.project_verse_translations
  add column is_edited boolean not null default false;

-- Preserve pre-existing copies that differ from today's source (including copies
-- whose source no longer exists). This is conservative for historical edits.
update public.project_verse_translations p
set is_edited = true
where not exists (
  select 1 from public.verse_translations t
  where t.verse_id = p.verse_id and t.translation_id = p.base_translation_id
    and t.body = p.body
);

create function public.project_english_chapter(
  p_project_id bigint, p_book_slug text, p_chapter integer
)
returns table(verse_id bigint, verse_number integer, suffix text, original text, english text, is_edited boolean)
language sql stable security invoker set search_path = ''
as $$
  select v.id, v.number, v.suffix, v.original_text,
    case when e.is_edited then e.body else coalesce(t.body, '') end,
    coalesce(e.is_edited, false)
  from public.project_books pb
  join public.books b on b.id = pb.book_id
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  left join public.project_verse_translations e on e.project_id = pb.project_id and e.verse_id = v.id
  where pb.project_id = p_project_id and b.slug = p_book_slug and c.number = p_chapter
  order by v.number, v.suffix;
$$;

create function public.save_project_english(
  p_project_id bigint, p_book_slug text, p_chapter integer, p_verse_id bigint, p_body text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if p_body is not null and p_body !~ '[^[:space:]]' then
    raise exception 'Translation cannot be blank' using errcode = '22023';
  end if;
  insert into public.project_verse_translations
    (project_id, verse_id, body, base_translation_id, updated_by, is_edited)
  select p_project_id, v.id, coalesce(p_body, t.body, ''), w.translation_id,
    (select auth.uid()), p_body is not null
  from public.project_books pb
  join public.books b on b.id = pb.book_id
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  where pb.project_id = p_project_id and b.slug = p_book_slug
    and c.number = p_chapter and v.id = p_verse_id
  on conflict (project_id, verse_id) do update
    set body = excluded.body, base_translation_id = excluded.base_translation_id,
      updated_by = excluded.updated_by, is_edited = excluded.is_edited;
  if not found then
    raise exception 'Verse is not in this project chapter' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.project_english_chapter(bigint, text, integer) from public, anon;
revoke all on function public.save_project_english(bigint, text, integer, bigint, text) from public, anon;
grant execute on function public.project_english_chapter(bigint, text, integer) to authenticated;
grant execute on function public.save_project_english(bigint, text, integer, bigint, text) to authenticated;

-- Refresh unedited copies, but never overwrite a project override.
create or replace function public.seed_project_book(p_project_id bigint, p_book_id bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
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

  insert into public.project_verse_translations as existing (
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
  on conflict (project_id, verse_id) do update
    set body = excluded.body, base_translation_id = excluded.base_translation_id,
      updated_by = excluded.updated_by
  where not existing.is_edited
    and (existing.body, existing.base_translation_id)
      is distinct from (excluded.body, excluded.base_translation_id);

  get diagnostics affected = row_count;
  return affected;
end;
$$;
