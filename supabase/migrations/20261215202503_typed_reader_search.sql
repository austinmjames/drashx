-- Publishing a profile link alone does not put it in the search directory.
alter table public.public_profile_drafts
  add column search_discoverable boolean not null default false;

create function public.search_public_profiles(p_query text)
returns table(handle text, public_name text)
language sql stable security definer set search_path = '' as $$
  select d.handle, d.public_name
  from public.public_profile_drafts d
  where char_length(btrim(p_query)) between 2 and 80
    and d.published and d.publication_consent_at is not null and d.search_discoverable
    and coalesce(to_jsonb(d)->>'visibility','public') = 'public'
    and exists (select 1 from public.legal_acceptances a where a.user_id=d.user_id
      and a.slug='privacy' and a.version='2026-12-15.1')
    and (strpos(lower(d.handle), lower(ltrim(btrim(p_query),'@'))) > 0
      or strpos(lower(d.public_name), lower(btrim(p_query))) > 0)
    and char_length(ltrim(btrim(p_query),'@')) >= 2
  order by (lower(d.handle)=lower(ltrim(btrim(p_query),'@'))) desc,
    (strpos(lower(d.handle),lower(ltrim(btrim(p_query),'@')))=1) desc,
    lower(d.public_name), d.handle
  limit 4;
$$;
revoke all on function public.search_public_profiles(text) from public, anon, authenticated;
grant execute on function public.search_public_profiles(text) to anon, authenticated;

create function public.search_project_writing(p_slug text, p_query text, p_type text default 'all')
returns table(kind text, entry_id bigint, book text, chapter integer, verse integer, label text)
language sql stable security invoker set search_path = '' as $$
  with current_project as materialized (
    select p.id from public.projects p
      where p.slug=p_slug and (select private.can_read(p.id))
        and char_length(btrim(p_query)) between 2 and 120
  ), articles as (
    select 'article'::text as kind, a.id as entry_id, b.slug as book,
      coalesce(ch.number, case when s.range_start ~ '^[^.]+\.[0-9]{1,3}\.[0-9]{1,3}$'
        then split_part(s.range_start,'.',2)::integer end, first_chapter.number) as chapter,
      null::integer as verse, coalesce(nullif(btrim(a.title),''),'Untitled article') as label
    from current_project p join public.chapter_intro_articles a on a.project_id=p.id
    left join public.chapters ch on ch.id=a.chapter_id
    left join public.sections s on s.id=a.section_id and s.kind='parashah'
    join public.books b on b.id=coalesce(a.book_id,ch.book_id)
      or (b.work_id=s.work_id and b.osis_code=split_part(s.range_start,'.',1))
      or (a.scope='project' and b.slug='genesis')
    left join lateral (select min(c.number) as number from public.chapters c where c.book_id=b.id) first_chapter on true
    where p_type in ('all','article')
      and (strpos(lower(coalesce(a.title,'')),lower(btrim(p_query)))>0 or strpos(lower(a.body),lower(btrim(p_query)))>0)
    order by (lower(coalesce(a.title,''))=lower(btrim(p_query))) desc,
      (strpos(lower(coalesce(a.title,'')),lower(btrim(p_query)))>0) desc, a.id
    limit 4
  ), comments as (
    select 'commentary'::text as kind,c.id as entry_id,b.slug as book,ch.number as chapter,v.number as verse,
      coalesce(nullif(btrim(c.title),''),nullif(btrim(c.lemma),''),'Commentary on '||b.title||' '||ch.number||':'||v.number) as label
    from current_project p join public.commentaries c on c.project_id=p.id
    join public.verses v on v.id=c.verse_id
    join public.chapters ch on ch.id=v.chapter_id
    join public.books b on b.id=ch.book_id
    where p_type in ('all','commentary') and (
      strpos(lower(coalesce(c.title,'')),lower(btrim(p_query)))>0 or
      strpos(lower(coalesce(c.lemma,'')),lower(btrim(p_query)))>0 or
      strpos(lower(c.body),lower(btrim(p_query)))>0)
    order by (lower(coalesce(c.title,''))=lower(btrim(p_query))) desc,
      (strpos(lower(coalesce(c.title,'')),lower(btrim(p_query)))>0) desc, c.id
    limit 4
  )
  select * from articles where articles.chapter is not null
  union all select * from comments;
$$;
revoke all on function public.search_project_writing(text,text,text) from public, anon, authenticated;
grant execute on function public.search_project_writing(text,text,text) to authenticated;
