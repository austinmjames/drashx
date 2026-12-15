-- Member-only, read-only coverage of the same loaded verses used by the reader.
create function public.project_progress(p_project_id bigint)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with access as materialized (
    select p.id from public.projects p where p.id = p_project_id
      and (select private.can_read(p_project_id))
  ), entries as materialized (
    select c.id, c.verse_id, c.end_verse_id
    from public.commentaries c join access a on a.id = c.project_id
  ), covered as (
    select verse_id from entries
    union
    select v.id
    from entries e
    join public.verses start_v on start_v.id = e.verse_id
    join public.verses end_v on end_v.id = e.end_verse_id
      and end_v.chapter_id = start_v.chapter_id and end_v.number > start_v.number
    join public.verses v on v.chapter_id = start_v.chapter_id
      and (v.number, v.suffix) > (start_v.number, start_v.suffix)
      and (v.number, v.suffix) <= (end_v.number, end_v.suffix)
  ), books as (
    select b.id, b.slug, b.title, w.slug as work, w.sort_order as work_order, b.sort_order,
      min(ch.number) as first_chapter, count(v.id) as total, count(covered.verse_id) as covered,
      count(t.verse_id) as translated
    from access
    cross join public.books b
    join public.works w on w.id = b.work_id
    join public.chapters ch on ch.book_id = b.id
    join public.verses v on v.chapter_id = ch.id
    left join covered on covered.verse_id = v.id
    left join public.project_verse_translations t on t.project_id = access.id
      and t.verse_id = v.id and t.is_edited
    group by b.id, w.id
  )
  select jsonb_build_object(
    'commentaries', (select count(*) from entries),
    'unresolvedReplies', (
      select count(*) from entries e
      join public.project_commentary_discussions d on d.commentary_id = e.id
      where d.resolved_at is null
    ),
    'books', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'slug', b.slug, 'title', b.title, 'work', b.work,
        'chapter', b.first_chapter, 'total', b.total, 'covered', b.covered, 'translated', b.translated
      ) order by b.work_order, b.sort_order) from books b
    ), '[]'::jsonb)
  ) from access;
$$;

revoke execute on function public.project_progress(bigint) from public, anon, authenticated;
grant execute on function public.project_progress(bigint) to authenticated;
