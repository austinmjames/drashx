-- Existing project book selections and translation overrides are retained.
-- Project membership still governs reads and writes; book selection no longer
-- gates the reader. Keep existing function ownership, grants and RLS policies.
create or replace function public.project_english_chapter(
  p_project_id bigint, p_book_slug text, p_chapter integer
)
returns table(verse_id bigint, verse_number integer, suffix text, original text, english text, is_edited boolean)
language sql stable security invoker set search_path = ''
as $$
  select v.id, v.number, v.suffix, v.original_text,
    case when e.is_edited then e.body else coalesce(t.body, '') end,
    coalesce(e.is_edited, false)
  from public.books b
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  left join public.project_verse_translations e on e.project_id = p_project_id and e.verse_id = v.id
  where (select private.can_read(p_project_id)) and b.slug = p_book_slug and c.number = p_chapter
  order by v.number, v.suffix;
$$;

create or replace function public.save_project_english(
  p_project_id bigint, p_book_slug text, p_chapter integer, p_verse_id bigint, p_body text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not coalesce(private.can_edit(p_project_id), false) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_body is not null and p_body !~ '[^[:space:]]' then
    raise exception 'Translation cannot be blank' using errcode = '22023';
  end if;
  insert into public.project_verse_translations
    (project_id, verse_id, body, base_translation_id, updated_by, is_edited)
  select p_project_id, v.id, coalesce(p_body, t.body, ''), w.translation_id,
    (select auth.uid()), p_body is not null
  from public.books b
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  where b.slug = p_book_slug
    and c.number = p_chapter and v.id = p_verse_id
  on conflict (project_id, verse_id) do update
    set body = excluded.body, base_translation_id = excluded.base_translation_id,
      updated_by = excluded.updated_by, is_edited = excluded.is_edited;
  if not found then
    raise exception 'Verse is not in this chapter' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.studio_save_commentary(
  p_project bigint, p_verse bigint, p_entry bigint, p_style text, p_title text,
  p_body text, p_document jsonb, p_end bigint, p_notes jsonb
) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare v_id bigint;
begin
  if not coalesce(private.can_edit(p_project), false) then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.verses v where v.id = p_verse
  ) or p_style not in ('lemma','note','callout') or char_length(btrim(p_body)) not between 1 and 20000
    or char_length(coalesce(p_title, '')) > 200 or p_document ->> 'type' is distinct from 'doc'
    or octet_length(p_document::text) > 150000
    or coalesce(jsonb_typeof(p_notes), '') <> 'array' then
    raise exception 'Invalid commentary';
  end if;
  if p_end is not null and not exists (
    select 1 from public.verses a join public.verses b on a.chapter_id = b.chapter_id
    where a.id = p_verse and b.id = p_end and b.number > a.number
  ) then raise exception 'Invalid passage end'; end if;
  if jsonb_array_length(p_notes) > 100 or exists (
    select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    where sort_order is null or sort_order not between 1 and 9999 or body is null or char_length(btrim(body)) not between 1 and 12000
  ) then raise exception 'Invalid footnote'; end if;

  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:' || p_project || ':' || p_verse, 0));
  if p_entry is null then
    insert into public.commentaries(project_id, verse_id, author_id, sort_order, kind, title, body, body_doc, end_verse_id)
    values (p_project, p_verse, auth.uid(),
      coalesce((select max(c.sort_order) from public.commentaries c where c.project_id=p_project and c.verse_id=p_verse), -1)+1,
      p_style, nullif(btrim(p_title), ''), p_body, p_document, p_end)
    returning id into v_id;
  else
    update public.commentaries set kind=p_style, title=nullif(btrim(p_title), ''), body=p_body,
      body_doc=p_document, end_verse_id=p_end
    where id=p_entry and project_id=p_project and verse_id=p_verse returning id into v_id;
  end if;
  if v_id is null then raise exception 'Commentary not found'; end if;
  insert into public.commentary_footnotes(commentary_id, sort_order, body)
    select v_id, n.sort_order, btrim(n.body) from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    on conflict (commentary_id, sort_order) do update set body=excluded.body;
  return v_id;
end $$;

