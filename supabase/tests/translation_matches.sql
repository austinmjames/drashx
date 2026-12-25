-- Earlier wording for similar verses (#189). Made-up people and words; everything rolls back.
begin;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('18918900-0000-4000-8000-00000000000'||n)::uuid $$;
insert into auth.users(id) select pg_temp.u(n) from generate_series(1,2) n;
insert into public.projects(slug,title,owner_id) values('qa-memory-a','A',pg_temp.u(1)),('qa-memory-b','B',pg_temp.u(2));
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-memory','QA Memory','QM','QaMemory',9994 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug like 'qa-memory%';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,x.n,'QaMemory.1.'||x.n,x.t from public.chapters c join public.books b on b.id=c.book_id,
 (values(1,U&'\05D5\05B7\05D9\05B9\05BC\05D0\05DE\05B6\05E8 \05D0\05DC\05BE\05DE\05E9\05D4 \05D3\05D1\05E8\05C3'),(2,U&'\05D5\05D9\05D0\05DE\05E8 \05D0\05DC \05DE\05E9\05D4 \05D3\05D1\05E8'),
  (3,U&'\05D5\05D9\05D0\05DE\05E8 \05D0\05DC \05DE\05E9\05D4 \05E9\05D5\05D1'),(4,U&'\05D0\05D7\05E8 \05DC\05D2\05DE\05E8\05D9'),(5,U&'\05D5\05D9\05D0\05DE\05E8 \05D0\05DC \05DE\05E9\05D4 \05D3\05D1\05E8')) x(n,t) where b.slug='qa-memory';
insert into public.verse_tokens(verse_id,position,surface) select v.id,w.n,w.t from public.verses v,regexp_split_to_table(replace(replace(v.original_text,U&'\05BE',' '),U&'\05C3',''),' ') with ordinality w(t,n) where v.osis_id like 'QaMemory%';
create temporary table f as select (select id from public.projects where slug='qa-memory-a') a,(select id from public.projects where slug='qa-memory-b') b,(select id from public.verses where osis_id='QaMemory.1.1') v;
grant select on f to authenticated,anon;
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select f.a,v.id,'A '||v.osis_id,v.number<>5,pg_temp.u(1) from f,public.verses v where v.osis_id like 'QaMemory%';
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select f.b,v.id,'B secret',true,pg_temp.u(2) from f,public.verses v where v.osis_id='QaMemory.1.2';
set local role authenticated;select set_config('request.jwt.claim.sub',pg_temp.u(1)::text,true);
do $$ declare r jsonb:=public.translation_matches((select a from f),(select v from f));begin
 -- Same words first, then close ones. Not the open verse, unrelated text, unedited rows, or another project.
 if (select jsonb_agg(x->>'osis') from jsonb_array_elements(r->'verses') x)<>'["QaMemory.1.2","QaMemory.1.3"]'::jsonb or r->'source'->>'language'<>'hbo' or r::text like '%secret%' then raise exception 'matches %',r;end if;
 r:=public.translation_matches((select b from f),(select v from f));
 if r->'verses'<>'[]'::jsonb then raise exception 'another project was read';end if;
end $$;
reset role;set local role anon;
do $$ begin begin perform public.translation_matches(1,1);exception when insufficient_privilege then return;end;raise exception 'anon can read';end $$;
rollback;
