-- #670: made-up people and words; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}';
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('67067000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end $$;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) select pg_temp.u(n),'start-'||n||'@example.invalid',now(),'{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' from generate_series(1,2) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,2) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-start','Source',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(2),'editor' from public.projects where slug='qa-start';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-start-'||slug,'QA '||slug,'QA','QaStart'||slug,9995 from public.works where slug in ('tanakh','nt');
insert into public.chapters(book_id,number) select id,1 from public.books where slug like 'qa-start-%';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,b.osis_code||'.1.'||n,'Synthetic' from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,4) n where b.slug like 'qa-start-%';
create temporary table f as select (select id from public.projects where slug='qa-start') p,(select id from public.works where slug='nt') nt;
create temporary table v as select v.number n,v.id,b.work_id=(select nt from f) nt from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id where b.slug like 'qa-start-%';
grant select on f,v to authenticated;
-- On the ASV: verses 1 and 2 are the owner's, 3 is the editor's, 4 was changed by both. One Tanakh verse belongs to no named translation.
insert into public.project_translation_settings(project_id,edition) select p,'asv-1901' from f;
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by,base_edition) select p,id,'Wording '||n,true,pg_temp.u(case when n=3 then 2 else 1 end),'asv-1901' from f,v where v.nt or n=1;
insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) select p,id,1,'Note '||n from f,v where v.nt;
insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select p,'translation',id,'{}',pg_temp.u(2) from f,v where v.nt and n=4;
insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition,revision,abbreviation,edition_year) select p,nt,'Numash','asv-1901',3,'NMSH',2026 from f;
-- Only Find & Replace changed verse 2, and the editor's verse 3. Verse 1 was edited by hand.
insert into private.project_bulk_translation_only(project_id,verse_id) select p,id from f,v where v.nt and n in (2,3);
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) select p,id,pg_temp.u(1),1,'callout','T','Never copied' from f,v where v.nt and n=1;
create temporary table e as select id from private.project_named_translation_editions where project_id=(select p from f);
grant select on e to authenticated;
create function pg_temp.start(slug text,revision int,digest text) returns text language sql as $$ select public.create_project_from_translation(slug,' New ','About',(select id from e),revision,digest) $$;
create function pg_temp.seen() returns text language sql as $$ select x->>'digest' from jsonb_array_elements(public.my_start_translations()) x where x->>'project'='Source' $$;
set local role authenticated;select pg_temp.act(1);
do $$ begin if public.my_start_translations() is not null then raise exception 'must start off';end if;perform pg_temp.fails('select pg_temp.start(''qa-s1'',3,''x'')','42501');end $$;
reset role;update private.work_import_controls set enabled=true;update private.named_translation_controls set enabled=false;set local role authenticated;
do $$ begin if public.my_start_translations() is not null then raise exception 'named translations off';end if;perform pg_temp.fails('select pg_temp.start(''qa-s1'',3,''x'')','42501');end $$;
reset role;update private.named_translation_controls set enabled=true;set local role authenticated;
do $$ declare r jsonb:=public.my_start_translations();made bigint;begin
 if jsonb_array_length(r)<>1 or r->0->>'name'<>'Numash' or r->0->>'verses'<>'2' or r->0->>'shared'<>'2' or r->0->>'project'<>'Source' then raise exception 'choices %',r;end if;
 -- A changed name or count creates nothing.
 if pg_temp.start('qa-s1',2,pg_temp.seen()) is not null or pg_temp.start('qa-s1',3,null) is not null or public.create_project_from_translation('qa-s1','New','',0,3,pg_temp.seen()) is not null or exists(select 1 from public.projects where slug='qa-s1') then raise exception 'stale';end if;
 perform pg_temp.fails('select pg_temp.start(''qa-start'',3,pg_temp.seen())','23505');
 perform pg_temp.fails('select public.create_project_from_translation(''qa-s1'','' '','''',1,3,''x'')','22023');
 if pg_temp.start('qa-s1',3,pg_temp.seen())<>'qa-s1' then raise exception 'slug';end if;
 select id into made from public.projects where slug='qa-s1' and title='New' and description='About' and owner_id=pg_temp.u(1);
 if (select string_agg(t.body||t.base_edition||t.is_edited,'|' order by v.n) from public.project_verse_translations t join v on v.id=t.verse_id where t.project_id=made)<>'Wording 1asv-1901true|Wording 2asv-1901true' then raise exception 'verses';end if;
 if (select string_agg(body,'|' order by body) from public.project_verse_translation_footnotes where project_id=made)<>'Note 1|Note 2' then raise exception 'notes';end if;
 if not exists(select 1 from public.project_translation_settings where project_id=made and edition='asv-1901' and locked_at is not null) then raise exception 'base';end if;
 if exists(select 1 from public.commentaries where project_id=made) or (select count(*) from public.project_members where project_id=made)<>1 then raise exception 'copied too much';end if;
 r:=public.my_project_named_translations(made);
 if r#>>'{items,0,name}'<>'Numash' or r#>>'{items,0,revision}'<>'1' or r#>>'{items,0,consistent}'<>'true' or (r#>>'{items,0,editionId}')::bigint=(select id from e) then raise exception 'edition %',r;end if;
 if r#>>'{items,0,abbreviation}'<>'NMSH' or r#>>'{items,0,editionYear}'<>'2026' then raise exception 'abbreviation and year %',r;end if;
 if public.project_bulk_translation_verses(made,(select array_agg(id) from v))<>(select array_agg(id) from v where nt and n=2) or public.project_bulk_translation_verses((select p from f),(select array_agg(id) from v))<>(select array_agg(id order by id) from v where nt and n in (2,3)) then raise exception 'bulk marks';end if;
 if (select count(*) from public.project_verse_translations where project_id=(select p from f))<>5 then raise exception 'source changed';end if;
 -- The copy can itself be a start, and later edits there stay there.
 update public.project_verse_translations set body='Changed' where project_id=made;
 if exists(select 1 from public.project_verse_translations where project_id=(select p from f) and body='Changed') then raise exception 'linked';end if;
end $$;
-- With the same number of verses, a new wording, a new footnote or a new co-author each make the earlier choice stale.
create temporary table kept as select pg_temp.seen() d;
-- A new abbreviation or year moves the source's revision, so an earlier choice is stale; a hand edit since then is copied as one; and no year stays no year.
reset role;update private.project_named_translation_editions set abbreviation='NEW',edition_year=null,revision=4 where id=(select id from e);delete from private.project_bulk_translation_only where project_id=(select p from f);set local role authenticated;
do $$ declare made bigint;r jsonb;begin
 if pg_temp.start('qa-s5',3,(select d from kept)) is not null or exists(select 1 from public.projects where slug='qa-s5') then raise exception 'stale abbreviation';end if;
 if pg_temp.start('qa-s5',4,(select d from kept))<>'qa-s5' then raise exception 'slug 5';end if;
 select id into made from public.projects where slug='qa-s5';r:=public.my_project_named_translations(made);
 if r#>>'{items,0,abbreviation}'<>'NEW' or r#>>'{items,0,editionYear}' is not null or public.project_bulk_translation_verses(made,(select array_agg(id) from v))<>'{}' then raise exception 'copied details %',r;end if;
end $$;
reset role;update private.project_named_translation_editions set revision=3 where id=(select id from e);set local role authenticated;
update public.project_verse_translation_footnotes set body='Other note' where project_id=(select p from f) and body='Note 1';
do $$ begin if pg_temp.start('qa-s4',3,(select d from kept)) is not null then raise exception 'footnote changed';end if;end $$;
update kept set d=pg_temp.seen();
update public.project_verse_translations set body='Other wording' where project_id=(select p from f) and body='Wording 2';
do $$ begin if pg_temp.start('qa-s4',3,(select d from kept)) is not null then raise exception 'wording changed';end if;end $$;
update kept set d=pg_temp.seen();
reset role;insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select p,'translation',id,'{}',pg_temp.u(2) from f,v where v.nt and n=2;set local role authenticated;
do $$ begin if pg_temp.start('qa-s4',3,(select d from kept)) is not null or not exists(select 1 from jsonb_array_elements(public.my_start_translations()) x where x->>'project'='Source' and x->>'shared'='3' and x->>'verses'='1') or exists(select 1 from public.projects where slug='qa-s4') then raise exception 'co-author';end if;
 if pg_temp.start('qa-s4',3,pg_temp.seen())<>'qa-s4' or (select string_agg(t.body,'|') from public.project_verse_translations t join public.projects q on q.id=t.project_id where q.slug='qa-s4')<>'Wording 1' then raise exception 'co-author copied';end if;end $$;
-- An editor who does not own the project cannot use it, even for their own verses.
select pg_temp.act(2);
do $$ begin if public.my_start_translations()<>'[]'::jsonb or pg_temp.start('qa-s2',3,(select d from kept)) is not null then raise exception 'editor';end if;end $$;
-- #502: another text can be a start only while it is switched on, and keeps its own base edition.
reset role;
insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('book-of-mormon','Book of Mormon','en','ltr','public-domain','https://example.com','Test',90) on conflict do nothing;
insert into public.translations(slug,title,language_code,license,source_url,attribution) values('bom-1920','1920 edition','en','cc-by-4.0','https://example.com','Test') on conflict do nothing;
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-start-nephi','QA Nephi','QN','QaStartNe',9996 from public.works where slug='book-of-mormon';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-start-nephi';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'QaStartNe.1.1','1830 wording' from public.chapters c join public.books b on b.id=c.book_id where b.slug='qa-start-nephi';
insert into public.projects(slug,title,owner_id) values('qa-start-c','Collection source',pg_temp.u(1));
insert into public.project_translation_settings(project_id,edition) select id,'standard' from public.projects where slug='qa-start-c' on conflict do nothing;
insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) select p.id,w.id,'My Nephi','standard' from public.projects p,public.works w where p.slug='qa-start-c' and w.slug='book-of-mormon';
-- Exact rights evidence: an enabled candidate needs a matching, published reviewed edition and canonical base.
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'Synthetic translated text' from public.verses v,public.translations t where v.osis_id like 'QaStartNe.%' and t.slug='bom-1920' on conflict do nothing;
insert into public.work_base_translations(work_id,translation_id) select w.id,t.id from public.works w,public.translations t where w.slug='book-of-mormon' and t.slug='bom-1920' on conflict(work_id) do update set translation_id=excluded.translation_id;
insert into public.scripture_edition_collections(work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes)
 select w.id,'bom-1920','Synthetic rights source','cc-by-4.0','Test','https://example.com',repeat('a',64),1,(select count(*) from public.verses where osis_id like 'QaStartNe.%'),0 from public.works w where w.slug='book-of-mormon';
insert into public.scripture_edition_chapters(edition_id,source_chapter_key,source_book_key,chapter_number,label)
 select id,'test-1','qa-start-nephi',1,'Chapter 1' from public.scripture_edition_collections where edition_slug='bom-1920';
insert into public.scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state)
 select e.id,v.osis_id,'test-1',v.number,v.osis_id,'Synthetic text','mapped' from public.scripture_edition_collections e,public.verses v where e.edition_slug='bom-1920' and v.osis_id like 'QaStartNe.%';
insert into public.scripture_edition_unit_anchors(edition_id,source_unit_key,verse_id,ordinal)
 select e.id,v.osis_id,v.id,1 from public.scripture_edition_collections e,public.verses v where e.edition_slug='bom-1920' and v.osis_id like 'QaStartNe.%';
-- Even an existing translation and mapping cannot be opened before review/publication.
do $$begin begin update private.editable_translations set enabled=true,rights_state='cleared',reviewed_edition_id=(select id from public.scripture_edition_collections where edition_slug='bom-1920') where work_slug='book-of-mormon';raise exception 'unreviewed edition enabled';exception when invalid_parameter_value then null;end;end$$;
update public.scripture_edition_collections set rights_reviewed=true,published_at=now() where edition_slug='bom-1920';
update private.editable_translations set rights_state='cleared',reviewed_edition_id=(select id from public.scripture_edition_collections where edition_slug='bom-1920') where work_slug='book-of-mormon';
update private.editable_translations set enabled=true where work_slug='book-of-mormon';
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by,base_edition,base_translation_id) select p.id,v.id,'My wording',true,pg_temp.u(1),'standard',t.id from public.projects p,public.verses v,public.translations t where p.slug='qa-start-c' and v.osis_id='QaStartNe.1.1' and t.slug='bom-1920';
update private.editable_translations set enabled=false where work_slug='book-of-mormon';
create function pg_temp.collection() returns jsonb language sql as $$ select x from jsonb_array_elements(public.my_start_translations()) x where x->>'project'='Collection source' $$;
set local role authenticated;select pg_temp.act(1);
do $$ begin if pg_temp.collection() is not null then raise exception 'a closed text was offered';end if;end $$;
reset role;create temporary table ce as select e.id,(select digest from private.start_translations(pg_temp.u(1)) where edition=e.id) digest from private.project_named_translation_editions e where display_name='My Nephi';grant select on ce to authenticated;
do $$ begin if (select digest from ce) is not null then raise exception 'a closed text was read';end if;end $$;
update private.editable_translations set enabled=true where work_slug='book-of-mormon';set local role authenticated;
do $$ declare c jsonb:=pg_temp.collection();begin
 if c is null or c->>'name'<>'My Nephi' or c->>'work'<>'Book of Mormon' or c->>'verses'<>'1' then raise exception 'collection start %',c;end if;
 if public.create_project_from_translation('qa-c1','Copy','',(select id from ce),(c->>'revision')::bigint,c->>'digest') is distinct from 'qa-c1' then raise exception 'collection copy';end if;
 if (select string_agg(t.body||'|'||b.slug,',') from public.project_verse_translations t join public.projects q on q.id=t.project_id join public.translations b on b.id=t.base_translation_id where q.slug='qa-c1') is distinct from 'My wording|bom-1920' then raise exception 'collection copied from the wrong base';end if;
 perform set_config('dx.start.c',c::text,true);
end $$;
-- A direct write cannot substitute another edition, even with an open collection.
select pg_temp.fails($q$update public.project_verse_translations set base_translation_id=(select id from public.translations where slug='web'),updated_by=pg_temp.u(1) where project_id=(select id from public.projects where slug='qa-c1')$q$,'42501');
-- A correction to the edition's licence closes it immediately even if its switch stays on.
reset role;update public.translations set license='cc-by-nd-4.0' where slug='bom-1920';set local role authenticated;
do $$ declare c jsonb:=current_setting('dx.start.c')::jsonb;begin
 if pg_temp.collection() is not null or exists(select 1 from jsonb_array_elements(public.editable_translation_works()) x where x->>'work'='book-of-mormon') then raise exception 'licence drift offered a closed text';end if;
 if public.create_project_from_translation('qa-c-nd','Copy','',(select id from ce),(c->>'revision')::bigint,c->>'digest') is not null or exists(select 1 from public.projects where slug='qa-c-nd') then raise exception 'licence drift permitted a copy';end if;
 perform pg_temp.fails($q$update public.project_verse_translations set body='Unlicensed change',updated_by=pg_temp.u(1) where project_id=(select id from public.projects where slug='qa-c1')$q$,'42501');
 if not exists(select 1 from public.project_verse_translations t join public.projects q on q.id=t.project_id where q.slug='qa-c1' and t.body='My wording') then raise exception 'licence drift lost work';end if;
end $$;
reset role;update public.translations set license='cc-by-4.0' where slug='bom-1920';
-- Source provenance drift is also a fail-closed condition, as is a rights hold.
update public.translations set source_url='https://example.com/changed-source' where slug='bom-1920';set local role authenticated;
do $$ begin if pg_temp.collection() is not null then raise exception 'source metadata drift offered an edition';end if;end $$;
reset role;update public.translations set source_url='https://example.com' where slug='bom-1920';
update private.editable_translations set rights_state='rights_hold' where work_slug='book-of-mormon';
do $$ begin if (select enabled from private.editable_translations where work_slug='book-of-mormon') then raise exception 'rights hold did not revoke the switch';end if;end $$;
select pg_temp.fails($q$update private.editable_translations set enabled=true where work_slug='book-of-mormon'$q$,'22023');
set local role authenticated;do $$ begin if pg_temp.collection() is not null then raise exception 'rights hold offered an edition';end if;end $$;
reset role;update private.editable_translations set rights_state='cleared',enabled=true where work_slug='book-of-mormon';set local role authenticated;
-- Switched off again: the same choice creates nothing, and the first copy stays.
reset role;update private.editable_translations set enabled=false where work_slug='book-of-mormon';set local role authenticated;
do $$ declare c jsonb:=current_setting('dx.start.c')::jsonb;begin
 if pg_temp.collection() is not null or public.create_project_from_translation('qa-c2','Copy','',(select id from ce),(c->>'revision')::bigint,c->>'digest') is not null or exists(select 1 from public.projects where slug='qa-c2') then raise exception 'a closed text was copied';end if;
 if not exists(select 1 from public.project_verse_translations t join public.projects q on q.id=t.project_id where q.slug='qa-c1') then raise exception 'closing lost work';end if;
end $$;
-- Free, or lapsed: nothing is offered and nothing is created.
reset role;update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2020-01-01T00:00:00Z"}' where id=pg_temp.u(1);set local role authenticated;select pg_temp.act(1);
do $$ begin if public.my_start_translations() is not null then raise exception 'free';end if;perform pg_temp.fails('select pg_temp.start(''qa-s3'',3,''x'')','42501');end $$;
reset role;set local role anon;
select pg_temp.fails('select public.my_start_translations()','42501');
reset role;rollback;
