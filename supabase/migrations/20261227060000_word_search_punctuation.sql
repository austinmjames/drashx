-- Word search: a comma or full stop beside a word is not part of it (#174, #175).
-- 19,623 Greek words are stored with the mark that follows them, so an exact spelling search missed them.
begin;
-- Marks around a word. A closing bracket stays when the word itself opens one, as in the dictionary form "eikosi(n)".
create function public.word_edges(p text) returns text language sql immutable parallel safe strict set search_path='' as $$
 select case when strpos(x,'(')>0 then x else regexp_replace(x,U&'[][)0-9,.;\00B7\0387\037E\2014\2019 ]+$','') end from (select regexp_replace(p,U&'^[][()0-9,.;\00B7\0387\037E\2014\2019 ]+','') x) s
$$;
revoke all on function public.word_edges(text) from public;
grant execute on function public.word_edges(text) to anon,authenticated,service_role;
-- Same folding as before, then the edges. Mirrors occurrenceKey in lib/occurrence-aggregation.ts.
create or replace function public.word_key(p text) returns text language sql immutable parallel safe strict set search_path='' as $$
 select nullif(public.word_edges(btrim(regexp_replace(translate(lower(normalize(regexp_replace(normalize(p,NFD),U&'[\0591-\05C7\0300-\036F\200B-\200F\202A-\202E\2066-\2069\FEFF]','','g'),NFC)),U&'\05DA\05DD\05DF\05E3\05E5\03C2',U&'\05DB\05DE\05E0\05E4\05E6\03C3'),'\s+',' ','g'))),'')
$$;
-- How a spelling is listed: vowels and breathings stay; chant marks, punctuation and the sentence-dependent Greek grave do not split it.
create function public.word_spelling(p text) returns text language sql immutable parallel safe strict set search_path='' as $$
 select public.word_edges(btrim(normalize(replace(regexp_replace(normalize(p,NFD),U&'[\0591-\05AF\05BD\05BE\05BF\05C0\05C3-\05C6\200B-\200F\FEFF]','','g'),U&'\0300',U&'\0301'),NFC)))
$$;
revoke all on function public.word_spelling(text) from public;
grant execute on function public.word_spelling(text) to anon,authenticated;
create or replace function public.search_words(p_language text,p_match text,p_word text,p_filters jsonb default '{}',p_book text default null,p_after bigint default 0) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare wanted text:=public.word_key(p_word); result jsonb; f jsonb:=coalesce(p_filters,'{}');
begin
 if p_language is null or p_language not in ('hbo','grc') or p_match is null or p_match not in ('lemma','root','surface') or char_length(coalesce(p_word,''))>100 or p_after is null or p_after<0
  or jsonb_typeof(f)<>'object' or octet_length(f::text)>1000 or exists(select 1 from jsonb_each(f) e where e.key not in ('partOfSpeech','gender','number','person','stem','form') or jsonb_typeof(e.value)<>'string') then
  raise exception 'Invalid word search' using errcode='22023';
 end if;
 -- Without a word, a grammar search must stay inside one book.
 if wanted is null and (p_book is null or f='{}'::jsonb) then raise exception 'Choose a word, or a book and a form' using errcode='22023';end if;
 with books_wanted as materialized (
  select b.id,b.slug,b.title,b.sort_order from public.books b join public.works w on w.id=b.work_id
   where w.language_code=p_language and w.slug in ('tanakh','nt') and (p_book is null or b.slug=p_book)
 ), word_hits as materialized (
  select t.verse_id,t.position,t.surface,t.lemma,t.root,t.gloss,t.part_of_speech,t.gender,t.number,t.person,t.tense_or_stem from public.verse_tokens t where wanted is not null and p_match='lemma' and public.word_key(t.lemma)=wanted and t.lemma is not null
  union all select t.verse_id,t.position,t.surface,t.lemma,t.root,t.gloss,t.part_of_speech,t.gender,t.number,t.person,t.tense_or_stem from public.verse_tokens t where wanted is not null and p_match='root' and public.word_key(t.root)=wanted and t.root is not null
  union all select t.verse_id,t.position,t.surface,t.lemma,t.root,t.gloss,t.part_of_speech,t.gender,t.number,t.person,t.tense_or_stem from public.verse_tokens t where wanted is not null and p_match='surface' and public.word_key(t.surface)=wanted
  union all select t.verse_id,t.position,t.surface,t.lemma,t.root,t.gloss,t.part_of_speech,t.gender,t.number,t.person,t.tense_or_stem from books_wanted b join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id join public.verse_tokens t on t.verse_id=v.id where wanted is null
 ), hits as materialized (
  select h.*,b.slug,b.title,b.sort_order,c.number chapter,v.number verse,v.suffix,v.original_text from word_hits h
   join public.verses v on v.id=h.verse_id join public.chapters c on c.id=v.chapter_id join books_wanted b on b.id=c.book_id
   where (f->>'partOfSpeech' is null or h.part_of_speech=f->>'partOfSpeech') and (f->>'gender' is null or h.gender=f->>'gender') and (f->>'number' is null or h.number=f->>'number')
    and (f->>'person' is null or h.person=f->>'person') and (f->>'stem' is null or strpos(' '||h.tense_or_stem||' ',' '||(f->>'stem')||' ')>0)
    and (f->>'form' is null or strpos(' '||h.tense_or_stem||' ',' '||(f->>'form')||' ')>0)
 ), page as (
  select h.verse_id,min(h.slug) slug,min(h.title) title,min(h.chapter) chapter,min(h.verse||h.suffix) verse,min(h.original_text) original,jsonb_agg(distinct h.surface) words
   from hits h where h.verse_id>p_after group by h.verse_id order by h.verse_id limit 21
 )
 select jsonb_build_object(
  'verses',coalesce((select jsonb_agg(jsonb_build_object('id',p.verse_id,'slug',p.slug,'title',p.title,'chapter',p.chapter,'verse',p.verse,'original',p.original,'words',p.words) order by p.verse_id) from page p),'[]'::jsonb),
  'summary',case when p_after=0 then jsonb_build_object(
   'words',(select count(*) from hits),'verses',(select count(distinct verse_id) from hits),
   'books',coalesce((select jsonb_agg(jsonb_build_object('slug',x.slug,'title',x.title,'count',x.n) order by x.sort_order) from (select slug,title,sort_order,count(*) n from hits group by 1,2,3) x),'[]'::jsonb),
   'lemmas',coalesce((select jsonb_agg(jsonb_build_object('text',x.lemma,'count',x.n,'gloss',x.gloss) order by x.n desc,x.lemma) from (select lemma,count(*) n,mode() within group(order by gloss) gloss from hits where lemma is not null group by 1 order by 2 desc,1 limit 12) x),'[]'::jsonb),
   'forms',coalesce((select jsonb_agg(jsonb_build_object('text',x.surface,'count',x.n) order by x.n desc,x.surface) from (select public.word_spelling(surface) surface,count(*) n from hits group by 1 order by 2 desc,1 limit 12) x),'[]'::jsonb)) end)
 into result;
 return result;
end $$;
-- The stored keys were made by the earlier function.
reindex index public.verse_tokens_word_lemma_idx;
reindex index public.verse_tokens_word_root_idx;
reindex index public.verse_tokens_word_surface_idx;
commit;
