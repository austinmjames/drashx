-- #189: a project's own earlier translations of verses worded like this one. Read-only.
-- Runs as the caller, so row security decides which projects can be read.
-- Uses the word index from 20261224212000_word_search.sql, so a fully translated Bible stays fast.
begin;
create function public.translation_matches(p_project bigint,p_verse bigint) returns jsonb
language sql stable security invoker set search_path='' as $$
 with mine as materialized (
  select distinct public.word_key(t.surface) word from public.verse_tokens t where t.verse_id=p_verse
 ), hits as materialized (
  -- A verse cannot be close enough without sharing three sevenths of these words.
  select t.verse_id id,count(distinct m.word) shared from mine m join public.verse_tokens t on public.word_key(t.surface)=m.word
   where t.verse_id<>p_verse group by 1 having count(distinct m.word)*7>=3*(select count(word) from mine)
 ), scored as (
  select h.id,e.body,2.0*h.shared/((select count(word) from mine)+(select count(distinct public.word_key(t.surface)) from public.verse_tokens t where t.verse_id=h.id)) score
  from hits h join public.project_verse_translations e on e.verse_id=h.id and e.project_id=p_project and e.is_edited
 ), best as (select * from scored where score>=0.6 order by score desc,abs(id-p_verse),id limit 20)
 select jsonb_build_object('source',(select jsonb_build_object('text',v.original_text,'language',w.language_code) from public.verses v
   join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where v.id=p_verse),
  'verses',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'slug',b.slug,'title',b.title,'chapter',c.number,'number',v.number,'suffix',v.suffix,'osis',v.osis_id,'original',v.original_text,'body',m.body) order by m.score desc,abs(m.id-p_verse),m.id)
   from best m join public.verses v on v.id=m.id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id),'[]'::jsonb)) $$;
revoke all on function public.translation_matches(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.translation_matches(bigint,bigint) to authenticated;
commit;
