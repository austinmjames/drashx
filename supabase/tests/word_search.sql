begin;
do $$ begin
 if public.word_key('λόγον,')<>public.word_key('λόγον') or public.word_key('[[(αὐτοῦ).')<>public.word_key('αὐτοῦ') or public.word_key('ἀλλ’')<>public.word_key('ἀλλ') or public.word_key('εἴκοσι(ν)')<>'εικοσι(ν)' or public.word_key(',.') is not null then raise exception 'punctuation beside a word';end if;
 if public.word_spelling('θεὸς,')<>public.word_spelling('θεός') or public.word_spelling('λόγος')=public.word_spelling('λόγου') or public.word_spelling(U&'\05D0\0591\05D5\05B9\05E8\05C3')<>U&'\05D0\05D5\05B9\05E8' then raise exception 'spelling';end if;
end $$;
do $$ declare k text; begin
 if public.word_key(U&'\05D7\05B6\05E1\05B6\05D3')<>public.word_key(U&'\05D7\05E1\05D3') or public.word_key(U&'\05E9\05C1\05B8\05DC\05D5\05B9\05DD')<>public.word_key(U&'\05E9\05DC\05D5\05DE') or public.word_key(U&'\03BB\1F79\03B3\03BF\03C2')<>public.word_key(U&'\039B\039F\0393\039F\03A3') or public.word_key(U&' \05B8 ') is not null then raise exception 'word key';end if;
end $$;
-- Synthetic words on synthetic verses in the real Hebrew work.
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-words','QA words','QA','QaWords',9999 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-words';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'QaWords.1.'||n,'Synthetic text' from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,30) n where b.slug='qa-words';
delete from public.verse_tokens;
insert into public.verse_tokens(verse_id,position,surface,lemma,root,part_of_speech,gender,number,gloss,tense_or_stem)
 select v.id,0,case when row_number() over(order by v.id)%2=0 then U&'\05D7\05B7\05E1\05B0\05D3\05D5\05B9' else U&'\05D7\05B6\05E1\05B6\05D3' end,U&'\05D7\05B6\05E1\05B6\05D3',U&'\05D7\05E1\05D3','Noun','Masculine',case when row_number() over(order by v.id)%2=0 then 'Plural' else 'Singular' end,'kindness','Qal imperfect'
 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where b.slug='qa-words';
insert into public.verse_tokens(verse_id,position,surface,lemma,part_of_speech) select min(verse_id),1,U&'\05D0\05D5\05B9\05E8',U&'\05D0\05D5\05B9\05E8','Noun' from public.verse_tokens;
set local role anon;
do $$ declare r jsonb;s jsonb;total int;begin
 r:=public.search_words('hbo','lemma',U&'\05D7\05E1\05D3');s:=r->'summary';total:=(s->>'words')::int;
 if total<10 or jsonb_array_length(s->'forms')<>2 or s->'lemmas'->0->>'gloss'<>'kindness' or s->'books'->0->>'slug' is null then raise exception 'summary % ',s;end if;
 if jsonb_array_length(r->'verses')>21 or (r->'verses'->0->>'original') is null then raise exception 'page';end if;
 if (public.search_words('hbo','root',U&'\05D7\05E1\05D3','{"number":"Plural"}')->'summary'->>'words')::int<>total/2 then raise exception 'filters must narrow';end if;
 if (public.search_words('hbo','root',U&'\05D7\05E1\05D3','{"form":"perfect"}')->'summary'->>'words')::int<>0 or (public.search_words('hbo','root',U&'\05D7\05E1\05D3','{"form":"imperfect","stem":"Qal"}')->'summary'->>'words')::int<>total then raise exception 'form must match whole words';end if;
 if (public.search_words('hbo','surface',U&'\05D7\05E1\05D3\05D5')->'summary'->>'words')::int<>total/2 then raise exception 'surface';end if;
 if (public.search_words('grc','lemma',U&'\05D7\05E1\05D3')->'summary'->>'words')::int<>0 then raise exception 'language leaked';end if;
 r:=public.search_words('hbo','lemma',U&'\05D7\05E1\05D3','{}',null,(r->'verses'->0->>'id')::bigint);
 if r->'summary'<>'null'::jsonb or jsonb_array_length(r->'verses')=0 then raise exception 'second page';end if;
 begin perform public.search_words('hbo','lemma','');raise exception 'unbounded accepted';exception when invalid_parameter_value then null;end;
 begin perform public.search_words('hbo','lemma','x','{"surface":"y"}');raise exception 'unknown filter accepted';exception when invalid_parameter_value then null;end;
 begin perform public.search_words('ar','lemma','x');raise exception 'language accepted';exception when invalid_parameter_value then null;end;
 if (public.search_words('hbo','lemma','','{"partOfSpeech":"Noun"}',(public.search_words('hbo','lemma',U&'\05D7\05E1\05D3')->'summary'->'books'->0->>'slug'))->'summary'->>'words')::int<=1 then raise exception 'book grammar search';end if;
end $$;
-- Visitors must get the index, not a scan of every word.
reset role;
insert into public.verse_tokens(verse_id,position,surface,lemma) select v.id,n,'w'||v.id||'-'||n,'w'||v.id||'-'||n from public.verses v,generate_series(10,200) n where v.osis_id like 'QaWords.1.%';
analyze public.verse_tokens;
set local role anon;
do $$ declare line text;plan text:='';begin
 for line in explain select 1 from public.verse_tokens t where public.word_key(t.lemma)='x' and t.lemma is not null loop plan:=plan||line;end loop;
 if plan not like '%verse_tokens_word_lemma_idx%' then raise exception 'index unused: %',plan;end if;
end $$;
rollback;
