-- AUS-267: equivalent book-level public English edition availability without
-- the nested PostgREST LATERAL scan across unrelated translation bodies.
-- Invoker retains the catalog tables' existing SELECT grants and RLS.
create function public.public_book_translation_availability(p_book_id bigint)
returns table(id bigint, slug text, title text)
language sql stable security invoker set search_path = ''
as $$
  select t.id, t.slug, t.title
  from public.translations t
  where t.license = 'public-domain'
    and t.language_code = 'en'
    and exists (
      select 1 from public.chapters c
      join public.verses v on v.chapter_id = c.id
      join public.verse_translations vt on vt.verse_id = v.id
      where c.book_id = p_book_id and vt.translation_id = t.id
    )
  order by t.title;
$$;
revoke all on function public.public_book_translation_availability(bigint) from public, anon, authenticated, service_role;
grant execute on function public.public_book_translation_availability(bigint) to anon, authenticated;
