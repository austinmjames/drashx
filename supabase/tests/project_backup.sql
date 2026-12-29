begin;
-- Disposable synthetic accounts. No real data.
insert into auth.users(id) values ('19400000-0000-4000-8000-000000000001'),('19400000-0000-4000-8000-000000000002'),('19400000-0000-4000-8000-000000000003');
insert into public.legal_acceptances(user_id,slug,version)
 select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d where u.id::text like '19400000-%';
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','בְּרֵאשִׁית' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,2,'Gen.1.2','הָאָרֶץ' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 on conflict do nothing;
insert into public.projects(slug,title,description,owner_id) values('backup-fixture','Backup fixture','Synthetic project','19400000-0000-4000-8000-000000000001');
select set_config('dx.backup.p',(select id::text from public.projects where slug='backup-fixture'),true);
insert into public.project_members(project_id,user_id,role) values(current_setting('dx.backup.p')::bigint,'19400000-0000-4000-8000-000000000002','editor');
insert into public.project_books(project_id,book_id) select current_setting('dx.backup.p')::bigint,id from public.books where osis_code='Gen';
insert into public.project_verse_numbering values(current_setting('dx.backup.p')::bigint,'hebrew');
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited)
 select current_setting('dx.backup.p')::bigint,v.id,'Test translation – בְּרֵאשִׁית',t.id,'19400000-0000-4000-8000-000000000002',true
 from public.verses v cross join public.translations t where v.osis_id='Gen.1.1' and t.slug='jps-1917';
insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) select current_setting('dx.backup.p')::bigint,id,1,'Translation note' from public.verses where osis_id='Gen.1.1';
insert into public.commentaries(project_id,verse_id,end_verse_id,author_id,sort_order,kind,title,body,body_doc)
 select current_setting('dx.backup.p')::bigint,v.id,z.id,'19400000-0000-4000-8000-000000000002',0,'note','Source note','Greek λόγος', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Greek λόγος","marks":[{"type":"bold"}]}]}]}'::jsonb
 from public.verses v cross join public.verses z where v.osis_id='Gen.1.1' and z.osis_id='Gen.1.2';
insert into public.commentary_footnotes(commentary_id,sort_order,body) select id,1,'Source footnote' from public.commentaries where project_id=current_setting('dx.backup.p')::bigint;
select set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000002',true);
insert into public.chapter_intro_articles(project_id,scope,title,body,body_doc,position,hide_title)
 values(current_setting('dx.backup.p')::bigint,'project','Project article','Article wording','{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Article wording","marks":[{"type":"italic"}]}]}]}',0,true);
insert into private.project_documents(project_id,kind,body) values(current_setting('dx.backup.p')::bigint,'glossary','[{"term":"λόγος"}]');
insert into private.project_maps(project_id,title,document) values(current_setting('dx.backup.p')::bigint,'Map','{"points":[],"routes":[]}');
insert into private.project_timelines(project_id,title,events) values(current_setting('dx.backup.p')::bigint,'Timeline','[]');
insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition,abbreviation,edition_year) select current_setting('dx.backup.p')::bigint,id,'Custom Translation','standard','TEST',2026 from public.works where slug='tanakh';
insert into private.project_translation_families(project_id,display_name) values(current_setting('dx.backup.p')::bigint,'Family');
insert into private.project_translation_family_members(project_id,edition_id,family_id) select e.project_id,e.id,f.id from private.project_named_translation_editions e join private.project_translation_families f on f.project_id=e.project_id where e.project_id=current_setting('dx.backup.p')::bigint;
insert into private.project_languages(project_id,tag,created_by) values(current_setting('dx.backup.p')::bigint,'es','19400000-0000-4000-8000-000000000002');
insert into private.project_language_verses(project_id,tag,verse_id,body,updated_by) select current_setting('dx.backup.p')::bigint,'es',id,'Principio','19400000-0000-4000-8000-000000000002' from public.verses where osis_id='Gen.1.1';
update public.projects set export_settings=jsonb_build_object('trim',0,'researchArtifacts',(select jsonb_build_array('map:'||m.id,'timeline:'||t.id) from private.project_maps m join private.project_timelines t using(project_id) where m.project_id=current_setting('dx.backup.p')::bigint),'excludedArticles',(select jsonb_build_array('article:'||a.id) from public.chapter_intro_articles a where project_id=current_setting('dx.backup.p')::bigint)) where id=current_setting('dx.backup.p')::bigint;
-- Data from a discussion, other project and account settings is not archived.
insert into public.project_commentary_discussions(commentary_id,author_id,body) select id,'19400000-0000-4000-8000-000000000002','SECRET DISCUSSION' from public.commentaries where project_id=current_setting('dx.backup.p')::bigint;
insert into public.projects(slug,title,owner_id) values('backup-other','Other user private title','19400000-0000-4000-8000-000000000003');
select set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
 if public.project_backup_available() then raise exception 'default off failure';end if;
 begin perform public.download_project_backup(current_setting('dx.backup.p')::bigint);raise exception 'off download accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
update private.project_backup_controls set enabled=true;
-- RFC 4231 HMAC test vector.
do $$ begin if encode(private.project_backup_mac(decode(repeat('0b',20),'hex'),convert_to('Hi There','UTF8')),'hex')<>'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7' then raise exception 'HMAC vector failed';end if;end $$;
set local role authenticated;
do $$ declare archive text;preview jsonb;attempt uuid:='19400000-0000-4000-8000-000000000099';
begin
 archive:=public.download_project_backup(current_setting('dx.backup.p')::bigint);
 if archive~'SECRET DISCUSSION|Other user private title|email|token|signing_key|project_members|project_invites' then raise exception 'Unexpected private data in archive';end if;
 preview:=public.preview_project_backup(archive);
 if (preview#>>'{counts,commentaries}')::int<>1 or (preview#>>'{counts,project_verse_translations}')::int<>1 or (preview#>>'{counts,chapter_intro_articles}')::int<>1 or preview->'blockers'<>'[]'::jsonb then raise exception 'Wrong preview %',preview;end if;
 perform set_config('dx.backup.archive',archive,true);
 begin perform public.restore_project_backup(replace(archive,'Greek λόγος','Forged wording'),'Forged','backup-forged',attempt);raise exception 'Tampered file accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000002',true);
 begin perform public.download_project_backup(current_setting('dx.backup.p')::bigint);raise exception 'Editor backup accepted';exception when insufficient_privilege then null;end;
 begin perform public.preview_project_backup(archive);raise exception 'Editor archive preview accepted';exception when insufficient_privilege then null;end;
 begin perform public.restore_project_backup(archive,'Forbidden','backup-forbidden',attempt);raise exception 'Editor restore accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000001',true);
 if public.restore_project_backup(archive,'Restored fixture','backup-restored',attempt)<>'backup-restored' then raise exception 'Restore failed';end if;
 if public.restore_project_backup(archive,'Restored fixture','backup-other-slug',attempt)<>'backup-restored' then raise exception 'Retry not idempotent';end if;
 begin perform public.restore_project_backup(archive,'Changed request','backup-other-slug',attempt);raise exception 'Request accepted changed parameters';exception when serialization_failure then null;end;
end $$;
reset role;
do $$ declare oldp bigint:=current_setting('dx.backup.p')::bigint;newp bigint:=(select id from public.projects where slug='backup-restored');oldid bigint;newid bigint;
begin
 if (select count(*) from public.project_members where project_id=newp)<>1 or not exists(select 1 from public.project_members where project_id=newp and role='owner' and user_id='19400000-0000-4000-8000-000000000001') then raise exception 'New project membership copied';end if;
 select id into oldid from public.commentaries where project_id=oldp;
 select id into newid from public.commentaries where project_id=newp;
 if oldid=newid or (select to_jsonb(c)-array['id','project_id'] from public.commentaries c where id=oldid) is distinct from (select to_jsonb(c)-array['id','project_id'] from public.commentaries c where id=newid) then raise exception 'Commentary source or author changed';end if;
 if not exists(select 1 from public.commentary_footnotes where commentary_id=newid and body='Source footnote') then raise exception 'Notes lost';end if;
 if exists(select 1 from public.project_commentary_discussions where commentary_id=newid) then raise exception 'Discussion copied';end if;
 if not exists(select 1 from public.chapter_intro_articles where project_id=newp and credit_author_id='19400000-0000-4000-8000-000000000002' and hide_title and body_doc#>>'{content,0,content,0,marks,0,type}'='italic') then raise exception 'Article author or formatting lost';end if;
 if not exists(select 1 from public.project_verse_translations where project_id=newp and updated_by='19400000-0000-4000-8000-000000000002' and body='Test translation – בְּרֵאשִׁית' and is_edited) then raise exception 'Translation/author lost';end if;
 if not exists(select 1 from public.project_verse_translation_footnotes where project_id=newp and body='Translation note') then raise exception 'Translation notes lost';end if;
 if not exists(select 1 from private.project_translation_family_members m join private.project_named_translation_editions e on e.id=m.edition_id and e.project_id=m.project_id join private.project_translation_families f on f.id=m.family_id and f.project_id=m.project_id where m.project_id=newp and e.abbreviation='TEST' and f.display_name='Family') then raise exception 'Translation family lost';end if;
 if not exists(select 1 from private.project_language_verses where project_id=newp and body='Principio') or not exists(select 1 from private.project_documents where project_id=newp and kind='glossary') then raise exception 'Resources missing';end if;
 if not exists(select 1 from private.project_maps m join private.project_timelines t using(project_id) join public.projects p on p.id=m.project_id join public.chapter_intro_articles a on a.project_id=p.id where p.id=newp and p.export_settings->'researchArtifacts'=jsonb_build_array('map:'||m.id,'timeline:'||t.id) and p.export_settings->'excludedArticles'=jsonb_build_array('article:'||a.id)) then raise exception 'Export settings not remapped';end if;
 if exists(select 1 from private.project_publications where project_id=newp) then raise exception 'Restore published automatically';end if;
 -- Compare original snapshot again, source unchanged.
 if (select title from public.projects where id=oldp)<>'Backup fixture' or not exists(select 1 from public.project_commentary_discussions where commentary_id=oldid and body='SECRET DISCUSSION') then raise exception 'Source changed';end if;
end $$;
-- Catalog drift must abort. A source with an unsafe rich link is downloadable
-- but must not silently lose or copy a private link during restoration.
update public.commentaries set body_doc='{"type":"doc","content":[{"type":"paragraph","content":[{"type":"articleReference","attrs":{"articleId":1,"label":"A linked article"}}]}]}' where project_id=current_setting('dx.backup.p')::bigint;
set local role authenticated;
do $$ declare a text;begin
 a:=public.download_project_backup(current_setting('dx.backup.p')::bigint);
 if public.preview_project_backup(a)->'blockers'='[]'::jsonb then raise exception 'Unsafe document not blocked';end if;
 begin perform public.restore_project_backup(a,'Unsafe','unsafe-backup','19400000-0000-4000-8000-000000000098');raise exception 'Unsafe restore accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
-- A deleted source is not needed when archived contributor accounts and reference catalog survive.
delete from public.project_commentary_discussions where commentary_id in (select id from public.commentaries where project_id=current_setting('dx.backup.p')::bigint);
delete from public.projects where id=current_setting('dx.backup.p')::bigint;
set local role authenticated;
do $$ begin
 if public.restore_project_backup(current_setting('dx.backup.archive'),'After source removal','backup-source-removed','19400000-0000-4000-8000-000000000096')<>'backup-source-removed' then raise exception 'Recovery after source removal failed';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.commentaries c join public.projects p on p.id=c.project_id where p.slug='backup-source-removed' and c.author_id='19400000-0000-4000-8000-000000000002') then raise exception 'Deleted source recovery lost author';end if;
end $$;
update public.verses set original_text='Changed witness'  where osis_id='Gen.1.1';
set local role authenticated;
do $$ begin
 begin perform public.restore_project_backup(current_setting('dx.backup.archive'),'Drift','drift-backup','19400000-0000-4000-8000-000000000097');raise exception 'Changed catalog accepted';exception when serialization_failure then null;end;
end $$;
reset role;
do $$ begin
 if exists(select 1 from public.projects where slug in ('backup-forged','backup-forbidden','unsafe-backup','drift-backup','backup-other-slug')) then raise exception 'Partial project created';end if;
 if has_table_privilege('authenticated','private.project_backup_controls','SELECT') or has_function_privilege('anon','public.download_project_backup(bigint)','EXECUTE') then raise exception 'Secret exposed';end if;
end $$;
rollback;
