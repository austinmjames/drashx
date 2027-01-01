-- #262: private project tags on commentary and articles. A tag is metadata: it is
-- not part of the text, so no reading page, publication or export selects it.
begin;

create table public.project_entry_tags (
  project_id bigint not null references public.projects(id) on delete cascade,
  commentary_id bigint references public.commentaries(id) on delete cascade,
  article_id bigint references public.chapter_intro_articles(id) on delete cascade,
  tag text not null check (tag = btrim(tag) and char_length(tag) between 1 and 40 and tag !~ '[[:cntrl:],]'),
  check (num_nonnulls(commentary_id, article_id) = 1)
);
create unique index project_entry_tags_commentary on public.project_entry_tags (commentary_id, lower(tag)) where commentary_id is not null;
create unique index project_entry_tags_article on public.project_entry_tags (article_id, lower(tag)) where article_id is not null;
create index project_entry_tags_project on public.project_entry_tags (project_id, lower(tag));

alter table public.project_entry_tags enable row level security;
revoke all on public.project_entry_tags from public, anon, authenticated;
grant select on public.project_entry_tags to authenticated;
grant all on public.project_entry_tags to service_role;
create policy project_entry_tags_read on public.project_entry_tags for select to authenticated
  using ((select private.can_read(project_id)));

-- The only way to write tags. Whoever may edit the entry may change its tags.
create function public.set_project_entry_tags(p_kind text, p_entry bigint, p_tags text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_project bigint; v_tags text[];
begin
  if p_kind is null or p_kind not in ('commentary', 'article') or p_entry is null or p_tags is null or cardinality(p_tags) > 20 then
    raise exception 'Choose up to 20 tags' using errcode = '22023';
  end if;
  -- Locks the entry, so two saves cannot interleave.
  if p_kind = 'commentary' then
    select c.project_id into v_project from public.commentaries c
      where c.id = p_entry and private.can_edit_verse_post(c.project_id, c.author_id) for no key update;
  else
    select a.project_id into v_project from public.chapter_intro_articles a
      where a.id = p_entry and private.can_edit(a.project_id) for no key update;
  end if;
  if v_project is null then raise exception 'You cannot change these tags' using errcode = '42501'; end if;
  select coalesce(array_agg(t.tag), '{}') into v_tags from (
    select distinct on (lower(btrim(x.tag))) btrim(x.tag) as tag
    from unnest(p_tags) with ordinality x(tag, place)
    where btrim(coalesce(x.tag, '')) <> '' order by lower(btrim(x.tag)), x.place) t;
  if p_kind = 'commentary' then delete from public.project_entry_tags where commentary_id = p_entry;
  else delete from public.project_entry_tags where article_id = p_entry; end if;
  insert into public.project_entry_tags (project_id, commentary_id, article_id, tag)
    select v_project, case when p_kind = 'commentary' then p_entry end, case when p_kind = 'article' then p_entry end, t
    from unnest(v_tags) t;
end $$;
revoke all on function public.set_project_entry_tags(text, bigint, text[]) from public, anon, authenticated, service_role;
grant execute on function public.set_project_entry_tags(text, bigint, text[]) to authenticated;

-- Runs as the reader, so row security decides what they can find.
create function public.search_project_tags(p_slug text, p_query text)
returns table (kind text, entry_id bigint, book text, chapter integer, verse integer, label text, tag text)
language sql stable set search_path = '' as $$
  with matches as materialized (
    select t.commentary_id, t.article_id, min(t.tag) as tag, bool_or(lower(t.tag) = lower(btrim(p_query))) as exact
    from public.projects p join public.project_entry_tags t on t.project_id = p.id
    where p.slug = p_slug and (select private.can_read(p.id)) and char_length(btrim(p_query)) between 2 and 40
      and strpos(lower(t.tag), lower(btrim(p_query))) > 0
    group by t.commentary_id, t.article_id
  ), found as (
    select 'article'::text as kind, a.id as entry_id, b.slug as book,
      coalesce(ch.number, case when s.range_start ~ '^[^.]+\.[0-9]{1,3}\.[0-9]{1,3}$'
        then split_part(s.range_start, '.', 2)::integer end, first_chapter.number) as chapter,
      null::integer as verse, a.title as label, m.tag, m.exact
    from matches m join public.chapter_intro_articles a on a.id = m.article_id
    left join public.chapters ch on ch.id = a.chapter_id
    left join public.sections s on s.id = a.section_id and s.kind = 'parashah'
    join public.books b on b.id = coalesce(a.book_id, ch.book_id)
      or (b.work_id = s.work_id and b.osis_code = split_part(s.range_start, '.', 1))
      or (a.scope = 'project' and b.slug = 'genesis')
    left join lateral (select min(c.number) as number from public.chapters c where c.book_id = b.id) first_chapter on true
    union all
    select 'commentary', c.id, b.slug, ch.number, v.number,
      coalesce(nullif(btrim(c.title), ''), nullif(btrim(c.lemma), ''), 'Commentary on ' || b.title || ' ' || ch.number || ':' || v.number),
      m.tag, m.exact
    from matches m join public.commentaries c on c.id = m.commentary_id
    join public.verses v on v.id = c.verse_id
    join public.chapters ch on ch.id = v.chapter_id
    join public.books b on b.id = ch.book_id
  )
  select f.kind, f.entry_id, f.book, f.chapter, f.verse, f.label, f.tag from found f
  where f.chapter is not null
  order by f.exact desc, f.kind, lower(f.label), f.entry_id limit 20
$$;
revoke all on function public.search_project_tags(text, text) from public, anon, authenticated, service_role;
grant execute on function public.search_project_tags(text, text) to authenticated;

commit;
