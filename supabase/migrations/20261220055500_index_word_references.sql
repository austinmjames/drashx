-- Read-only concordance access. No manuscript tables or existing access policies change.
-- Bound lock wait so token imports cannot make this migration block indefinitely.
set local lock_timeout = '2s';
set local statement_timeout = '60s';

create index if not exists verse_tokens_reference_strong_idx on public.verse_tokens
  using gin (pg_catalog.string_to_array(lexicon_id, ' · ')) where lexicon_id is not null;
create index if not exists verse_tokens_reference_lexicon_idx
  on public.verse_tokens (lexicon_id, verse_id) where lexicon_id is not null;
create index if not exists verse_tokens_reference_lemma_idx
  on public.verse_tokens (lemma, verse_id) where lemma is not null;
create index if not exists verse_tokens_reference_surface_idx
  on public.verse_tokens (surface, verse_id);

create function public.reader_word_reference_page(p_kind text, p_term text, p_language text, p_after bigint)
returns table(id bigint, osis_id text, original_text text)
language sql stable security invoker set search_path = ''
as $function$
  with hit_ids as materialized (
    select t.verse_id from public.verse_tokens t
      where p_kind = 'strong' and ((p_language = 'hbo' and p_term ~ '^H[0-9]{1,6}$') or
        (p_language = 'grc' and p_term ~ '^G[0-9]{1,6}$')) and t.verse_id > p_after
        and t.lexicon_id is not null and pg_catalog.string_to_array(t.lexicon_id, ' · ') @> array[p_term]
    union all
    select t.verse_id from public.verse_tokens t
      where p_kind = 'lexicon' and pg_catalog.char_length(p_term) between 1 and 512
        and t.verse_id > p_after and t.lexicon_id = p_term
    union all
    select t.verse_id from public.verse_tokens t
      where p_kind = 'lemma' and pg_catalog.char_length(p_term) between 1 and 512
        and t.verse_id > p_after and t.lemma = p_term
    union all
    select t.verse_id from public.verse_tokens t
      where p_kind = 'surface' and pg_catalog.char_length(p_term) between 1 and 512
        and t.verse_id > p_after and t.surface = p_term
  ), unique_ids as (
    select distinct h.verse_id from hit_ids h
  )
  select v.id, v.osis_id, v.original_text
    from unique_ids h
    join public.verses v on v.id = h.verse_id
    join public.chapters c on c.id = v.chapter_id
    join public.books b on b.id = c.book_id
    join public.works w on w.id = b.work_id
    where p_language in ('hbo', 'grc') and p_after >= 0 and w.language_code = p_language
    order by v.id
    limit 21;
$function$;

revoke all on function public.reader_word_reference_page(text, text, text, bigint) from public;
grant execute on function public.reader_word_reference_page(text, text, text, bigint) to anon, authenticated;
