begin;
insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order)
values ('qa-word-index-he','Synthetic Hebrew','hbo','rtl','test','https://example.invalid','QA',318105),
       ('qa-word-index-el','Synthetic Greek','grc','ltr','test','https://example.invalid','QA',318106);

insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order)
select w.id,w.slug,w.title,'QA','QAI',1 from public.works w where w.slug in ('qa-word-index-he','qa-word-index-el');
insert into public.chapters(book_id,number)
select b.id,1 from public.books b where b.slug in ('qa-word-index-he','qa-word-index-el');
insert into public.verses(chapter_id,number,osis_id,original_text)
select c.id,n,case when b.slug='qa-word-index-he' then 'QaHeb' else 'QaGreek' end || '.1.' || n,'Synthetic text'
from public.chapters c join public.books b on b.id=c.book_id
cross join generate_series(1,25) as n where b.slug in ('qa-word-index-he','qa-word-index-el');

insert into public.verse_tokens(verse_id,position,surface,lemma,lexicon_id)
select v.id,p,'Synthetic token',case when v.osis_id like 'QaGreek.%' then 'QA-Greek-lemma' else 'QA-Hebrew-lemma' end,
case when v.osis_id like 'QaGreek.%' then null when p=0 then 'H999997' else 'H999995 · H999997' end
from public.verses v cross join generate_series(0,1) p where v.osis_id like 'QaHeb.%' or v.osis_id like 'QaGreek.%';

set local role anon;
do $test$
declare cutoff bigint;
begin
  select max(x.id) into cutoff from (
    select r.id from public.reader_word_reference_page('strong','H999997','hbo',0) r order by r.id limit 20
  ) x;
  if (select count(*) from public.reader_word_reference_page('strong','H999997','hbo',0)) <> 21 or
     (select count(*) from public.reader_word_reference_page('strong','H999997','hbo',cutoff)) <> 5 then
    raise exception 'Strong lookup pagination must count distinct verses';
  end if;
  if (select count(*) from public.reader_word_reference_page('lexicon','H999995 · H999997','hbo',cutoff)) <> 5 then
    raise exception 'Joined token must retain an exact compound reference';
  end if;
  if (select count(*) from public.reader_word_reference_page('lemma','QA-Greek-lemma','grc',0)) <> 21 or
     (select count(*) from public.reader_word_reference_page('lemma','QA-Greek-lemma','hbo',0)) <> 0 or
     (select count(*) from public.reader_word_reference_page('strong','H999997','grc',0)) <> 0 then
    raise exception 'Greek matches and the language boundary must be preserved';
  end if;
  if (select count(*) from public.reader_word_reference_page('surface','Synthetic token','hbo',0)) <> 21 or
     (select count(*) from public.reader_word_reference_page('unknown-kind','Synthetic token','hbo',0)) <> 0 or
     (select count(*) from public.reader_word_reference_page('strong','H999997','hbo',-1)) <> 0 then
    raise exception 'Surface lookup or validation failed';
  end if;
end;
$test$;
reset role;
select 'Anonymous public indexed lookup, language scope, exact joined tokens and unique cursor passed' as result;
rollback;
