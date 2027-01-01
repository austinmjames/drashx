-- #351: word-card references by book, with how often the word occurs in each one.
-- The work of the word that was opened limits matches, counts and books alike. Reads public text only; the
-- older reader_word_reference_page stays for the concordance and for pages still open on the previous release.
create function public.reader_word_reference_books(p_kind text,p_term text,p_work text,p_book text default null,p_after bigint default 0,p_counts boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$
 with hits as materialized (
  select t.verse_id from public.verse_tokens t
   where p_kind='strong' and p_term~'^[HG][0-9]{1,6}$' and t.lexicon_id is not null and pg_catalog.string_to_array(t.lexicon_id,' · ')@>array[p_term]
  union all select t.verse_id from public.verse_tokens t where p_kind='lexicon' and pg_catalog.char_length(p_term) between 1 and 512 and t.lexicon_id=p_term
  union all select t.verse_id from public.verse_tokens t where p_kind='lemma' and pg_catalog.char_length(p_term) between 1 and 512 and t.lemma=p_term
  union all select t.verse_id from public.verse_tokens t where p_kind='surface' and pg_catalog.char_length(p_term) between 1 and 512 and t.surface=p_term
 ), found as materialized (
  select v.id,b.osis_code book,b.sort_order bo,c.number ch,v.number vn,v.suffix,h.times
   from (select verse_id,pg_catalog.count(*) times from hits group by verse_id) h
   join public.verses v on v.id=h.verse_id join public.chapters c on c.id=v.chapter_id
   join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
   where w.slug=p_work and w.language_code in ('hbo','grc')
 ), page as (
  select f.* from found f where (p_book is null or f.book=p_book)
   and (p_after=0 or (f.bo,f.ch,f.vn,f.suffix,f.id)>(select a.bo,a.ch,a.vn,a.suffix,a.id from found a where a.id=p_after))
   order by f.bo,f.ch,f.vn,f.suffix,f.id limit 21
 )
 select pg_catalog.jsonb_build_object(
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',p.id,'osis_id',v.osis_id,'original_text',v.original_text) order by p.bo,p.ch,p.vn,p.suffix,p.id) from page p join public.verses v on v.id=p.id),'[]'::jsonb),
  'books',case when p_counts then coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('book',x.book,'times',x.times) order by x.bo) from (select book,bo,pg_catalog.sum(times)::bigint times from found group by book,bo) x),'[]'::jsonb) end)
$$;
revoke all on function public.reader_word_reference_books(text,text,text,text,bigint,boolean) from public;
grant execute on function public.reader_word_reference_books(text,text,text,text,bigint,boolean) to anon,authenticated;
