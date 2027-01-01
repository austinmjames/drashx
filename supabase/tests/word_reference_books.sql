-- #351: counts, book filter, passage order and the work boundary. Everything is rolled back.
begin;
do $$
declare w bigint;f bigint;b1 bigint;b2 bigint;bf bigint;c bigint;v bigint;r jsonb;again jsonb;n integer;
begin
 insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-words','QA words','hbo','rtl','test','','test',739991) returning id into w;
 insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-other','QA other','hbo','rtl','test','','test',739992) returning id into f;
 -- The later book is added first, so row ids run against passage order.
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) values(w,'qa-two','Two','Two','QTwo',2) returning id into b2;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) values(w,'qa-one','One','One','QOne',1) returning id into b1;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) values(f,'qa-decoy','Decoy','Decoy','QDecoy',1) returning id into bf;
 insert into public.chapters(book_id,number) values(b2,1) returning id into c;
 for n in 1..3 loop insert into public.verses(chapter_id,number,osis_id,original_text) values(c,n,'QTwo.1.'||n,'x') returning id into v;
  insert into public.verse_tokens(verse_id,position,surface,lexicon_id) values(v,0,'x','H999991'),(v,1,'y','H1 · H999991'); end loop;
 insert into public.chapters(book_id,number) values(b1,1) returning id into c;
 for n in reverse 25..1 loop insert into public.verses(chapter_id,number,osis_id,original_text) values(c,n,'QOne.1.'||n,'x') returning id into v;
  insert into public.verse_tokens(verse_id,position,surface,lexicon_id) values(v,0,'x','H999991'); end loop;
 insert into public.chapters(book_id,number) values(bf,1) returning id into c;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,1,'QDecoy.1.1','x') returning id into v;
 insert into public.verse_tokens(verse_id,position,surface,lexicon_id) values(v,0,'x','H999991');
 set local role anon;
 r:=public.reader_word_reference_books('strong','H999991','qa-words',null,0,true);
 if r->'books' is distinct from '[{"book":"QOne","times":25},{"book":"QTwo","times":6}]'::jsonb then raise exception 'Wrong counts: %',r->'books';end if;
 if jsonb_array_length(r->'rows')<>21 or r#>>'{rows,0,osis_id}'<>'QOne.1.1' or r#>>'{rows,19,osis_id}'<>'QOne.1.20' then raise exception 'First page is not in passage order';end if;
 again:=public.reader_word_reference_books('strong','H999991','qa-words',null,(r#>>'{rows,19,id}')::bigint);
 if jsonb_array_length(again->'rows')<>8 or again#>>'{rows,0,osis_id}'<>'QOne.1.21' or again#>>'{rows,7,osis_id}'<>'QTwo.1.3' or again->'books'<>'null'::jsonb then raise exception 'Wrong second page: %',again;end if;
 r:=public.reader_word_reference_books('strong','H999991','qa-words','QTwo',0);
 if jsonb_array_length(r->'rows')<>3 or r#>>'{rows,0,osis_id}'<>'QTwo.1.1' then raise exception 'Book filter failed';end if;
 if jsonb_array_length(public.reader_word_reference_books('strong','H999991','qa-words','QDecoy',0)->'rows')<>0 then raise exception 'Another work leaked';end if;
 if jsonb_array_length(public.reader_word_reference_books('strong','H99999','qa-words')->'rows')<>0 or jsonb_array_length(public.reader_word_reference_books('strong','x','qa-words')->'rows')<>0 then raise exception 'Unrelated ids matched';end if;
 if jsonb_array_length(public.reader_word_reference_books('surface','y','qa-words')->'rows')<>3 or jsonb_array_length(public.reader_word_reference_books('lexicon','H1 · H999991','qa-words')->'rows')<>3 then raise exception 'Exact kinds failed';end if;
end $$;
rollback;
