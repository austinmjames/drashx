-- #280: made-up people and words; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}';
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('28028000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'import-'||n||'@example.invalid',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-import-a','Source A',pg_temp.u(1)),('qa-import-b','Source B',pg_temp.u(2));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(2),'editor' from public.projects where slug='qa-import-a';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-import','QA Import','QA','QaImport',9996 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-import';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'QaImport.1.'||n,'Synthetic' from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,4) n where b.slug='qa-import';
create temporary table f as select (select id from public.projects where slug='qa-import-a') a,(select id from public.projects where slug='qa-import-b') b;
create temporary table v as select number n,id from public.verses where osis_id like 'QaImport.1.%';
grant select on f,v to authenticated;
-- Person 2 writes in A (owned by 1) and in their own B. Note 2 was also edited by person 1; note 3 is person 1's.
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body,body_doc) select f.a,v.id,pg_temp.u(case when n=3 then 1 else 2 end),1,'callout','Title '||n,'Note '||n,
 '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"See "},{"type":"articleReference","attrs":{"id":99,"label":"My essay"}},{"type":"image","attrs":{"src":"x"}},{"type":"text","text":"in","marks":[{"type":"bold"},{"type":"link","attrs":{"href":"/projects/secret/x"}}]},{"type":"text","text":"out","marks":[{"type":"link","attrs":{"href":"https://example.org/projects/x"}}]}]}]}' from f,v where n<4;
insert into public.commentary_footnotes(commentary_id,sort_order,body) select id,1,'Kept footnote' from public.commentaries where project_id=(select a from f) and body='Note 1';
insert into public.project_commentary_discussions(commentary_id,author_id,body) select id,pg_temp.u(1),'Private reply' from public.commentaries where project_id=(select a from f) and body='Note 1';
insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select a,'commentary',c.id,'{}',pg_temp.u(1) from f join public.commentaries c on c.project_id=a and c.body='Note 2';
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select f.a,v.id,'A wording '||n,true,pg_temp.u(case when n=4 then 1 else 2 end) from f,v;
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select f.b,v.id,case n when 2 then ' A wording 2 ' else 'B wording '||n end,true,pg_temp.u(2) from f,v where n<3;
insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) select f.b,v.id,1,'B note' from f,v where n=1;
insert into public.chapter_intro_articles(project_id,scope,title,body,credit_author_id) select a,'project','Essay by 2','Words',pg_temp.u(2) from f union all select a,'project','Essay by 1','Words',pg_temp.u(1) from f;
update public.chapter_intro_articles set at_end=true where title='Essay by 2' and project_id=(select a from f);
set local role authenticated;select pg_temp.act(2);
do $$ begin
 if public.my_import_sources() is not null then raise exception 'must start off';end if;
 perform pg_temp.fails('select public.preview_work_import(array[''project:1''],array[''article''])','42501');
end $$;
reset role;update private.work_import_controls set enabled=true;set local role authenticated;
do $$ declare s text[]:=array['project:'||(select f.a from f)];begin -- Free: sources are visible, importing is not. A lapsed or malformed date is still free.
 if public.my_work_import_access()<>'{"pro":false}'::jsonb or public.my_import_sources() is null then raise exception 'free access';end if;
 perform pg_temp.fails(format('select public.preview_work_import(%L,array[''article''])',s),'42501');
 perform pg_temp.fails(format('select public.create_project_from_my_work(''qa-free'',''Free'',%L,array[''article''],''{}'',''{"commentary":0,"translation":0,"article":1}'')',s),'42501');
end $$;
reset role;update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2020-01-01T00:00:00Z"}' where id=pg_temp.u(2);set local role authenticated;
select pg_temp.fails(format('select public.preview_work_import(%L,array[''article''])',array['project:'||(select f.a from f)]),'42501');
reset role;update auth.users set raw_app_meta_data='{"drashx_pro_for_owned_projects":"true"}' where id=pg_temp.u(2);set local role authenticated;
do $$ begin if public.my_work_import_access()<>'{"pro":false}'::jsonb then raise exception 'text is not a grant';end if;end $$;
reset role;update auth.users set raw_app_meta_data='{"drashx_pro_for_owned_projects":true}' where id=pg_temp.u(2);set local role authenticated;
do $$ begin if public.my_work_import_access()<>'{"pro":true}'::jsonb then raise exception 'complimentary';end if;end $$;
reset role;update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' where id::text like '28028000-%';set local role authenticated;
do $$ begin if public.my_work_import_access()<>'{"pro":true}'::jsonb then raise exception 'pro access';end if;end $$;
do $$ declare a bigint:=(select f.a from f);b bigint:=(select f.b from f);s text[];k text[]:=array['commentary','translation','article'];r jsonb;c jsonb;p bigint;begin
 s:=array['project:'||a,'project:'||b];
 r:=public.my_import_sources();if jsonb_array_length(r)<>2 or r->0->>'commentary'<>'1' or r->0->>'translation'<>'3' or r->0->>'article'<>'1' or r->0->>'shared'<>'1' then raise exception 'sources %',r;end if;
 r:=public.preview_work_import(s,k);
 if (r->>'commentary')::int<>1 or (r->>'translation')::int<>3 or (r->>'article')::int<>1 or (r->>'conflicts')::int<>1 or r->'choices'->0->>'label'<>'QA Import 1:1' or r#>>'{choices,0,options,0,body}'<>'A wording 1' then raise exception 'preview %',r;end if;
 if r::text like '%Private reply%' then raise exception 'reply leak';end if;
 perform pg_temp.fails(format('select public.preview_work_import(%L,array[''replies''])',s),'22023');perform pg_temp.fails(format('select public.preview_work_import(%L,%L)',array['project:'||a,'project:'||a],k),'22023');
 c:=jsonb_build_object('commentary',1,'translation',3,'article',1);
 perform pg_temp.fails(format('select public.create_project_from_my_work(''qa-new'',''New'',%L,%L,''{}'',%L)',s,k,'{"commentary":9}'),'40001');
 perform pg_temp.fails(format('select public.create_project_from_my_work(''qa-new'',''New'',%L,%L,%L,%L)',s,k,jsonb_build_object('v'||(select id from v where n=3),s[2]),c),'22023');
 perform pg_temp.fails(format('select public.create_project_from_my_work(''qa-import-a'',''New'',%L,%L,''{}'',%L)',s,k,c),'23505');
 if public.create_project_from_my_work('qa-new','New',s,k,'{}',c)<>'qa-new' then raise exception 'slug';end if;
 if public.create_project_from_my_work('qa-new-2','New two',s,k,jsonb_build_object('v'||(select id from v where n=1),s[2]),c)<>'qa-new-2' then raise exception 'slug';end if;
 select id into p from public.projects where slug='qa-new';
 if (select string_agg(t.body,'|' order by v.n) from public.project_verse_translations t join v on v.id=t.verse_id where t.project_id=p)<>'A wording 1|A wording 2|A wording 3' then raise exception 'first wins';end if;
 if exists(select 1 from public.project_verse_translation_footnotes where project_id=p) then raise exception 'losing notes copied';end if;
 if not exists(select 1 from public.project_verse_translations t join v on v.id=t.verse_id join public.projects q on q.id=t.project_id where q.slug='qa-new-2' and v.n=1 and t.body='B wording 1')
  or not exists(select 1 from public.project_verse_translation_footnotes n join public.projects q on q.id=n.project_id where q.slug='qa-new-2' and n.body='B note') then raise exception 'choice';end if;
 if (select count(*) from public.commentaries where project_id=p)<>1 or exists(select 1 from public.commentaries where project_id=p and author_id<>pg_temp.u(2)) or not exists(select 1 from public.commentary_footnotes n join public.commentaries c on c.id=n.commentary_id where c.project_id=p and n.body='Kept footnote') then raise exception 'commentary';end if;
 select body_doc into r from public.commentaries where project_id=p;
 if r::text like '%articleReference%' or r::text like '%secret%' or r::text like '%image%' or r::text not like '%My essay%' or r::text not like '%example.org%' or r::text not like '%bold%' then raise exception 'doc %',r;end if;
 if (select count(*) from public.chapter_intro_articles where project_id=p and credit_author_id=pg_temp.u(2) and at_end)<>1 or exists(select 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id where c.project_id=p) then raise exception 'articles or replies';end if;
 if (select count(*) from public.project_members where project_id=p)<>1 then raise exception 'members copied';end if;
 -- The source keeps everything.
 if (select count(*) from public.commentaries where project_id=a)<>3 or (select count(*) from public.project_verse_translations where project_id=a)<>4 then raise exception 'source changed';end if;
end $$;
-- A stranger cannot name someone else's project or saved copy.
select pg_temp.act(3);
do $$ begin if (public.preview_work_import(array['project:'||(select a from f),'saved:'||(select a from f)],array['commentary','translation','article'])->>'commentary')::int<>0 then raise exception 'stranger';end if;end $$;
-- Removing person 2 with full cleanup deletes their note in A, but their own copy is kept first.
select pg_temp.act(1);
select public.remove_member_with_cleanup(f.a,pg_temp.u(2),public.preview_member_cleanup(f.a,pg_temp.u(2)),true,true,true) from f;
select pg_temp.act(2);
do $$ declare a bigint:=(select f.a from f);r jsonb:=public.my_import_sources();begin
 if not exists(select 1 from jsonb_array_elements(r) x where x->>'source'='saved:'||a and x->>'commentary'='1' and x->>'translation'='3') or exists(select 1 from jsonb_array_elements(r) x where x->>'source'='project:'||a) then raise exception 'saved %',r;end if;
 if (public.preview_work_import(array['project:'||a],array['translation'])->>'translation')::int<>0 then raise exception 'left project still readable';end if;
 perform public.create_project_from_my_work('qa-new-3','From saved',array['saved:'||a],array['commentary','article'],'{}','{"commentary":1,"translation":0,"article":1}');
 if not exists(select 1 from public.chapter_intro_articles ar join public.projects p on p.id=ar.project_id where p.slug='qa-new-3' and ar.credit_author_id=pg_temp.u(2) and ar.at_end and ar.title='Essay by 2') then raise exception 'saved article placement or authorship lost';end if;
 if not public.delete_saved_work(a) or public.delete_saved_work(a) then raise exception 'delete saved';end if;
end $$;
reset role;
-- Deleting a project keeps nothing.
delete from public.projects where slug='qa-new-3';
do $$ begin if exists(select 1 from private.saved_work) then raise exception 'kept after project deletion';end if;end $$;
rollback;
