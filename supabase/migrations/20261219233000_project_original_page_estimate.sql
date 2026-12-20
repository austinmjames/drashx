-- Estimate printable original prose from already project-readable rows.
-- Keep the same invoker, membership gate, response and grants; add counts only.
create or replace function public.project_progress(p_project_id bigint)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with access as materialized (
    select p.id from public.projects p where p.id = p_project_id
      and (select private.can_read(p_project_id))
  ), entries as materialized (
    select c.id, c.verse_id, c.end_verse_id
    from public.commentaries c join access a on a.id = c.project_id
  ), authored_articles as materialized (
    select article.body
    from public.chapter_intro_articles article join access a on a.id = article.project_id
  ), plaintext as (
    select body from authored_articles
    union all
    select c.body from public.commentaries c join entries e on e.id = c.id
    union all
    select t.body from public.project_verse_translations t
    join access a on a.id = t.project_id where t.is_edited
  ), original_total as (
    -- Approximate words, not tokenization for search. Ignore whitespace-only
    -- and punctuation-only segments and exclude numeric inline note markers.
    select coalesce(sum(regexp_count(
      regexp_replace(body, '[{][0-9]{1,4}[}]', ' ', 'g'),
      '(^|[[:space:] ])[^[:space:] ]*[[:alnum:]א-ת][^[:space:] ]*'
    )), 0) as words from plaintext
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
  ), article_books as (
    -- The unified collection is authoritative. Legacy articles were migrated;
    -- counting legacy rows again would resurrect articles deleted afterwards.
    select distinct coalesce(a.book_id, article_chapter.book_id, portion_book.id) as book_id
    from public.chapter_intro_articles a
    join access on access.id = a.project_id
    left join public.chapters article_chapter on article_chapter.id = a.chapter_id
    left join public.sections portion on portion.id = a.section_id and portion.kind = 'parashah'
    left join public.books portion_book on portion_book.work_id = portion.work_id
      and portion_book.osis_code = split_part(portion.range_start, '.', 1)
    where a.scope in ('book', 'chapter', 'parashah')
  ), books as (
    select b.id, b.slug, b.title, w.slug as work, w.sort_order as work_order, b.sort_order,
      coalesce(min(ch.number) filter (where v.id is not null), min(ch.number)) as first_chapter,
      count(v.id) as total, count(covered.verse_id) as covered,
      count(t.verse_id) as translated, count(coalesce(covered.verse_id, t.verse_id)) as worked, (a.book_id is not null) as has_articles
    from access
    cross join public.books b
    join public.works w on w.id = b.work_id
    left join article_books a on a.book_id = b.id
    left join public.chapters ch on ch.book_id = b.id
    left join public.verses v on v.chapter_id = ch.id
    left join covered on covered.verse_id = v.id
    left join public.project_verse_translations t on t.project_id = access.id
      and t.verse_id = v.id and t.is_edited
    group by b.id, w.id, a.book_id
    having count(v.id) > 0 or a.book_id is not null
  )
  select jsonb_build_object(
    'articleCount', (select count(*) from authored_articles),
    'originalWordCount', (select words from original_total),
    'commentaries', (select count(*) from entries),
    'unresolvedReplies', (
      select count(*) from entries e
      join public.project_commentary_discussions d on d.commentary_id = e.id
      where d.resolved_at is null
    ),
    'books', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'slug', b.slug, 'title', b.title, 'work', b.work,
        'chapter', b.first_chapter, 'total', b.total, 'covered', b.covered, 'translated', b.translated,
        'hasArticles', b.has_articles, 'worked', b.worked
      ) order by b.work_order, b.sort_order) from books b
    ), '[]'::jsonb)
  ) from access;
$$;

revoke execute on function public.project_progress(bigint) from public, anon, authenticated;
grant execute on function public.project_progress(bigint) to authenticated;
