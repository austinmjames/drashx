-- #502: a collection is translated only when switched on, from its own base edition.
begin;
insert into auth.users(id) values ('72000000-0000-4000-8000-000000000001'),('72000000-0000-4000-8000-000000000002') on conflict do nothing;
insert into public.legal_acceptances(user_id,slug,version) select u,d.slug,d.version from unnest(array['72000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000002']::uuid[]) u
 cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d on conflict do nothing;
insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('book-of-mormon','Book of Mormon','en','ltr','public-domain','https://example.com','Test',90) on conflict do nothing;
insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('locked-text','Locked text','en','ltr','public-domain','https://example.com','Test',91);
insert into public.translations(slug,title,language_code,license,source_url,attribution) values('bom-1920','1920 edition','en','cc-by-4.0','https://example.com','Test') on conflict do nothing;
insert into public.translations(slug,title,language_code,license,source_url,attribution) values('locked-edition','Locked edition','en','cc-by-nd-4.0','https://example.com','Test');
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'test-nephi','Test Nephi','TNe','TestNe',9001 from public.works where slug='book-of-mormon';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='test-nephi';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'TestNe.1.'||n,'1830 wording '||n from public.chapters c join public.books b on b.id=c.book_id cross join generate_series(1,2) n where b.slug='test-nephi';
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'1920 wording '||v.number from public.verses v cross join public.translations t where v.osis_id like 'TestNe.%' and t.slug='bom-1920';
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','בראשית' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 on conflict do nothing;
insert into public.projects(slug,title,owner_id) values('collection-edit','Collection edit','72000000-0000-4000-8000-000000000001');
update private.named_translation_controls set enabled=true;update private.manuscript_replace_controls set enabled=true;
select set_config('dx.c.p',(select id::text from public.projects where slug='collection-edit'),true),
 set_config('dx.c.w',(select id::text from public.works where slug='book-of-mormon'),true),
 set_config('dx.c.t',(select id::text from public.works where slug='tanakh'),true),
 set_config('dx.c.v1',(select id::text from public.verses where osis_id='TestNe.1.1'),true),
 set_config('dx.c.v2',(select id::text from public.verses where osis_id='TestNe.1.2'),true),
 set_config('dx.c.g',(select id::text from public.verses where osis_id='Gen.1.1'),true),
 set_config('dx.c.bom',(select id::text from public.translations where slug='bom-1920'),true),
 set_config('dx.c.base',(select md5(string_agg(x.body,'|' order by x.verse_id)) from public.verse_translations x join public.verses v on v.id=x.verse_id where v.osis_id like 'TestNe.%'),true);
create function pg_temp.refused(q text) returns boolean language plpgsql as $$begin execute q;return false;
exception when undefined_function or undefined_column or undefined_table or syntax_error then raise;when others then return true;end$$;
create function pg_temp.why(q text) returns text language plpgsql as $$begin execute q;return null;exception when others then return sqlerrm;end$$;

-- Editions that forbid changes, or are not loaded, cannot be switched on.
do $$begin
 if not pg_temp.refused($q$insert into private.editable_translations values('locked-text','locked-edition',true)$q$) then raise exception 'A no-changes edition was switched on';end if;
 if not pg_temp.refused($q$insert into private.editable_translations values('locked-text','not-loaded',true)$q$) then raise exception 'A missing edition was switched on';end if;
end$$;

-- Off, as shipped: every way in is closed and leaves nothing behind.
set local role authenticated;select set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('dx.c.p')::bigint;w bigint:=current_setting('dx.c.w')::bigint;v bigint:=current_setting('dx.c.v1')::bigint;g bigint:=current_setting('dx.c.g')::bigint;begin
 if public.editable_translation_works()<>'[{"work":"nt","translation":"web"},{"work":"tanakh","translation":"jps-1917"}]'::jsonb then raise exception 'Shipped list wrong: %',public.editable_translation_works();end if;
 if not pg_temp.refused(format($q$select public.studio_save_translation_base(%s,'test-nephi',1,%s,'Mine','[]','standard')$q$,p,v))
  or not pg_temp.refused(format($q$select public.studio_save_translation_checked(%s,'test-nephi',1,%s,'Mine','[]','standard',null,'[]')$q$,p,v))
  or not pg_temp.refused(format($q$select public.studio_save_named_translation_checked(%s,%s,null,'Mine','test-nephi',1,%s,'Mine','[]','standard',null,'[]')$q$,p,w,v))
  or not pg_temp.refused(format($q$select public.studio_save_named_translation_metadata_checked(%s,%s,'Mine','test-nephi',1,%s,'Mine','[]','standard',null,'[]',null,null)$q$,p,w,v)) then raise exception 'A closed collection was edited';end if;
 -- The tables themselves refuse too, for an editor writing past the functions, but the Bible stays open.
 if pg_temp.why(format($q$insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) values(%s,%s,'Mine',true,auth.uid())$q$,p,v)) is distinct from 'This text cannot be edited'
  or pg_temp.why(format($q$insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) values(%s,%s,'Mine',false,auth.uid())$q$,p,v)) is distinct from 'This text cannot be edited' then raise exception 'A direct insert reached a closed collection';end if;
 insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) values(p,g,'Direct',true,auth.uid());
 insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) values(p,g,1,'Note');
 update public.project_verse_translations set body='Direct again' where project_id=p and verse_id=g;
 if not found then raise exception 'A direct Bible edit was refused';end if;
 if pg_temp.why(format($q$update public.project_verse_translations set verse_id=%s where project_id=%s and verse_id=%s$q$,v,p,g)) is distinct from 'This text cannot be edited'
  or pg_temp.why(format($q$update public.project_verse_translation_footnotes set verse_id=%s where project_id=%s and verse_id=%s$q$,v,p,g)) is distinct from 'This text cannot be edited' then raise exception 'A Bible edit was moved to a closed collection';end if;
 perform public.studio_save_translation_base(p,'genesis',1,g,null,'[]','standard');
 if exists(select 1 from public.project_verse_translations where project_id=p and verse_id=g and is_edited) then raise exception 'Resetting a Bible verse failed';end if;
 delete from public.project_verse_translation_footnotes where project_id=p;delete from public.project_verse_translations where project_id=p;
 if jsonb_array_length(public.my_project_named_translations(p,w)->'items')<>0 then raise exception 'A closed collection is offered';end if;
 if exists(select 1 from public.project_verse_translations where project_id=p) then raise exception 'A refused save left a row';end if;
end$$;
reset role;

-- On: edits start from this collection's own base, beside the Bible, and never touch the base.
-- Exact rights evidence: an enabled candidate needs a matching, published reviewed edition and canonical base.
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'Synthetic translated text' from public.verses v,public.translations t where v.osis_id like 'TestNe.%' and t.slug='bom-1920' on conflict do nothing;
insert into public.work_base_translations(work_id,translation_id) select w.id,t.id from public.works w,public.translations t where w.slug='book-of-mormon' and t.slug='bom-1920' on conflict(work_id) do update set translation_id=excluded.translation_id;
insert into public.scripture_edition_collections(work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes)
 select w.id,'bom-1920','Synthetic rights source','cc-by-4.0','Test','https://example.com',repeat('a',64),1,(select count(*) from public.verses where osis_id like 'TestNe.%'),0 from public.works w where w.slug='book-of-mormon';
insert into public.scripture_edition_chapters(edition_id,source_chapter_key,source_book_key,chapter_number,label)
 select id,'test-1','test-nephi',1,'Chapter 1' from public.scripture_edition_collections where edition_slug='bom-1920';
insert into public.scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state)
 select e.id,v.osis_id,'test-1',v.number,v.osis_id,'Synthetic text','mapped' from public.scripture_edition_collections e,public.verses v where e.edition_slug='bom-1920' and v.osis_id like 'TestNe.%';
insert into public.scripture_edition_unit_anchors(edition_id,source_unit_key,verse_id,ordinal)
 select e.id,v.osis_id,v.id,1 from public.scripture_edition_collections e,public.verses v where e.edition_slug='bom-1920' and v.osis_id like 'TestNe.%';
-- Even an existing translation and mapping cannot be opened before review/publication.
do $$begin begin update private.editable_translations set enabled=true,rights_state='cleared',reviewed_edition_id=(select id from public.scripture_edition_collections where edition_slug='bom-1920') where work_slug='book-of-mormon';raise exception 'unreviewed edition enabled';exception when invalid_parameter_value then null;end;end$$;
update public.scripture_edition_collections set rights_reviewed=true,published_at=now() where edition_slug='bom-1920';
update private.editable_translations set rights_state='cleared',reviewed_edition_id=(select id from public.scripture_edition_collections where edition_slug='bom-1920') where work_slug='book-of-mormon';
update private.editable_translations set enabled=true where work_slug='book-of-mormon';
set local role authenticated;
do $$declare p bigint:=current_setting('dx.c.p')::bigint;w bigint:=current_setting('dx.c.w')::bigint;t bigint:=current_setting('dx.c.t')::bigint;v bigint:=current_setting('dx.c.v1')::bigint;g bigint:=current_setting('dx.c.g')::bigint;e bigint;ge bigint;s jsonb;r jsonb;begin
 e:=public.studio_save_named_translation_checked(p,w,null,'My Nephi','test-nephi',1,v,'My wording','[]','standard',null,'[]');
 ge:=public.studio_save_named_translation_checked(p,t,null,'My Torah','genesis',1,g,'My beginning','[]','standard',null,'[]');
 s:=public.my_project_named_translations(p,w)->'items'->0;
 if e=ge or s->>'workSlug'<>'book-of-mormon' or s->>'originalSlug'<>'bom-1920' or s->>'name'<>'My Nephi' or not (s->>'consistent')::boolean then raise exception 'Named collection wrong: %',s;end if;
 if (public.my_project_named_translations(p,t)->'items'->0)->>'originalSlug'<>'jps-1917' then raise exception 'The Tanakh changed base';end if;
 if jsonb_array_length(public.my_project_named_translations(p,null)->'items')<>2 then raise exception 'Project list wrong';end if;
 if (select base_translation_id from public.project_verse_translations where project_id=p and verse_id=v)<>current_setting('dx.c.bom')::bigint then raise exception 'Wrong base recorded';end if;
 -- Find and replace reads this collection's edited and unedited wording, and only that.
 r:=public.manuscript_replace_preview_page_v2(p,w,e,(s->>'revision')::bigint,'standard','translation',null);
 if (select array_agg(x->'record'->>'body' order by (x->>'id')::bigint) from jsonb_array_elements(r->'rows') x)<>array['My wording','1920 wording 2'] or (r->>'sourceCount')::int<>2 then raise exception 'Replacement scope wrong: %',r;end if;
 -- One verse belongs to one collection.
 if not pg_temp.refused(format($q$select public.studio_save_named_translation_checked(%s,%s,null,'My Torah','test-nephi',1,%s,'Mixed','[]','standard',null,'[]')$q$,p,t,current_setting('dx.c.v2'))) then raise exception 'Collections were mixed';end if;
 perform set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000002',true);
 if not pg_temp.refused(format($q$select public.studio_save_translation_base(%s,'test-nephi',1,%s,'Theirs','[]','standard')$q$,p,v)) or public.my_project_named_translations(p,w) is not null then raise exception 'An outsider reached the collection';end if;
end$$;
reset role;
do $$begin
 if (select md5(string_agg(x.body,'|' order by x.verse_id)) from public.verse_translations x join public.verses v on v.id=x.verse_id where v.osis_id like 'TestNe.%')<>current_setting('dx.c.base') then raise exception 'The base text changed';end if;
 if not pg_temp.refused($q$update private.editable_translations set translation_slug='web' where work_slug='book-of-mormon'$q$) then raise exception 'The base was switched under existing edits';end if;
 -- Switching it off closes editing and keeps the work.
 update private.editable_translations set enabled=false where work_slug='book-of-mormon';
 if not exists(select 1 from public.project_verse_translations where verse_id=current_setting('dx.c.v1')::bigint and body='My wording') then raise exception 'Switching off lost work';end if;
 -- Work kept from before cannot be reworded, but its editor's account can still go.
 if pg_temp.why(format($q$update public.project_verse_translations set body='Changed' where verse_id=%s$q$,current_setting('dx.c.v1'))) is distinct from 'This text cannot be edited' then raise exception 'A closed row was reworded';end if;
 update public.project_verse_translations set updated_by=null where verse_id=current_setting('dx.c.v1')::bigint;
 if has_table_privilege('authenticated','private.editable_translations','select') or has_function_privilege('anon','public.editable_translation_works()','execute') then raise exception 'Rule is exposed';end if;
end$$;
rollback;
