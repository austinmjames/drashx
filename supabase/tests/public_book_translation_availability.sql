-- Synthetic catalog data only; rollback leaves the real schema fixture intact.
begin;
insert into public.chapters(book_id,number)
select id,999 from public.books where osis_code='Gen';
insert into public.verses(chapter_id,number,osis_id,original_text)
select c.id,1,'Gen.999.1','synthetic' from public.chapters c join public.books b on b.id=c.book_id
where b.osis_code='Gen' and c.number=999;
insert into public.translations(slug,title,language_code,license,source_url,attribution)
values ('avail-fixture-late','Availability late','en','public-domain','https://example.test','Synthetic'),
       ('avail-fixture-held','Availability held','en','restricted','https://example.test','Synthetic'),
       ('avail-fixture-other-language','Availability French','fr','public-domain','https://example.test','Synthetic'),
       ('avail-fixture-absent','Availability absent','en','public-domain','https://example.test','Synthetic');
insert into public.verse_translations(verse_id,translation_id,body)
select v.id,t.id,'Synthetic' from public.verses v cross join public.translations t
where v.osis_id='Gen.999.1' and t.slug in ('avail-fixture-late','avail-fixture-held','avail-fixture-other-language');
set local role anon;
do $$
declare b bigint := (select id from public.books where osis_code='Gen');
begin
  if (select array_agg(slug order by slug) from public.public_book_translation_availability(b) where slug like 'avail-fixture-%')
    is distinct from array['avail-fixture-late'] then
    raise exception 'Book-wide license/language availability mismatch';
  end if;
  if exists(select 1 from public.public_book_translation_availability(-1)) then
    raise exception 'Missing book returned an edition';
  end if;
end $$;
reset role;
set local role authenticated;
do $$
declare b bigint := (select id from public.books where osis_code='Gen');
begin
  if (select array_agg(id order by id) from public.public_book_translation_availability(b))
    is distinct from
    (select array_agg(distinct t.id order by t.id) from public.translations t
      join public.verse_translations vt on vt.translation_id=t.id
      join public.verses v on v.id=vt.verse_id
      join public.chapters c on c.id=v.chapter_id
      where c.book_id=b and t.license='public-domain' and t.language_code='en') then
    raise exception 'Authenticated availability differs from visible public catalog';
  end if;
end $$;
reset role;
do $$
begin
  if (select prosecdef from pg_proc where oid='public.public_book_translation_availability(bigint)'::regprocedure)
     or has_function_privilege('service_role','public.public_book_translation_availability(bigint)','execute') then
    raise exception 'Unexpected availability privileges';
  end if;
end $$;
rollback;
