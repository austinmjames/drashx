-- #672: explicit, work-scoped edition metadata and backwards-compatible writes.
begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),('44444444-4444-4444-8444-444444444444') on conflict do nothing;
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d on conflict do nothing;
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code in ('Gen','Matt') on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,23,'Matt.1.23','βίβλος' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Matt' and c.number=1 on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','בראשית' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'A virgin in native WEB' from public.verses v cross join public.translations t where v.osis_id='Matt.1.23' and t.slug='web' on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'In the beginning' from public.verses v cross join public.translations t where v.osis_id='Gen.1.1' and t.slug='jps-1917' on conflict do nothing;
insert into public.projects(slug,title,owner_id) values
 ('meta-family','Metadata family','11111111-1111-4111-8111-111111111111'),('meta-legacy','Metadata legacy','11111111-1111-4111-8111-111111111111'),('meta-bulk','Metadata bulk','11111111-1111-4111-8111-111111111111');
select set_config('dx.meta.p',(select id::text from public.projects where slug='meta-family'),true),
 set_config('dx.meta.legacy',(select id::text from public.projects where slug='meta-legacy'),true),
 set_config('dx.meta.bulk',(select id::text from public.projects where slug='meta-bulk'),true),
 set_config('dx.meta.t',(select id::text from public.works where slug='tanakh'),true),
 set_config('dx.meta.n',(select id::text from public.works where slug='nt'),true),
 set_config('dx.meta.g',(select id::text from public.verses where osis_id='Gen.1.1'),true),
 set_config('dx.meta.m',(select id::text from public.verses where osis_id='Matt.1.23'),true),
 set_config('dx.meta.book',(select id::text from public.books where osis_code='Matt'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values(current_setting('dx.meta.p')::bigint,'44444444-4444-4444-8444-444444444444','viewer','read_only','{}');
update private.named_translation_controls set enabled=true;
update private.project_translation_family_controls set enabled=true;
update private.manuscript_replace_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint:=current_setting('dx.meta.p')::bigint;l bigint:=current_setting('dx.meta.legacy')::bigint;bulk bigint:=current_setting('dx.meta.bulk')::bigint;
 t bigint:=current_setting('dx.meta.t')::bigint;n bigint:=current_setting('dx.meta.n')::bigint;g bigint:=current_setting('dx.meta.g')::bigint;m bigint:=current_setting('dx.meta.m')::bigint;b bigint:=current_setting('dx.meta.book')::bigint;
 ti bigint;ni bigint;li bigint;bi bigint;fid bigint; rev bigint; fr bigint; a jsonb; z jsonb; changes jsonb; result jsonb;
begin
 if public.my_project_named_translations(p,t)->>'metadataAvailable' is distinct from 'true' then raise exception 'Metadata unavailable';end if;
 if public.my_project_named_translations(p,t)->'items'->0->'editionYear' is distinct from 'null'::jsonb then raise exception 'Year inferred for unnamed edition';end if;
 begin perform public.studio_save_named_translation_metadata_checked(p,t,'No save','genesis',1,g,'Rejected','[]','standard',null,'[]','MNT',0);raise exception 'Invalid year accepted';exception when invalid_parameter_value then null;end;
 if exists(select 1 from public.project_verse_translations where project_id=p) or exists(select 1 from public.project_translation_settings where project_id=p and locked_at is not null) then raise exception 'Invalid metadata mutated first save';end if;
 ti:=public.studio_save_named_translation_metadata_checked(p,t,'Shared full name','genesis',1,g,'First wording {{fn:1}}','[{"sort_order":1,"body":"Keep note"}]','standard',null,'[]','תנ״ך',2026);
 a:=public.my_project_named_translations(p,t)->'items'->0;
 if a->>'name'<>'Shared full name' or a->>'abbreviation'<>'תנ״ך' or (a->>'editionYear')::int<>2026 or (a->>'revision')::int<>1 then raise exception 'First explicit metadata not stored';end if;
 ni:=public.studio_save_named_translation_family_metadata_checked(p,n,'Shared full name',ti,1,null,0,'matthew',1,m,'Other wording','[]','standard',null,'[]','תנ״ך',2027);
 a:=public.my_project_named_translations(p,t)->'items'->0;z:=public.my_project_named_translations(p,n)->'items'->0;
 if ni=ti or (a->>'editionYear')::int<>2026 or (z->>'editionYear')::int<>2027 or a->>'abbreviation'<>z->>'abbreviation' then raise exception 'Family edition values were conflated';end if;
 rev:=(z->>'revision')::bigint;
 if public.name_project_translation_metadata(p,n,ni,'Shared full name',rev,'ΝΤ',null)<>ni then raise exception 'Metadata changed identity';end if;
 z:=public.my_project_named_translations(p,n)->'items'->0;
 if z->>'abbreviation'<>'ΝΤ' or z->'editionYear'<>'null'::jsonb or (z->>'revision')::bigint<>rev+1 then raise exception 'Metadata CAS/update/clear failed';end if;
 begin perform public.name_project_translation_metadata(p,n,ni,'Shared full name',rev,'STALE',2040);raise exception 'Stale metadata saved';exception when serialization_failure then null;end;
 begin perform public.name_project_translation_metadata(p,n,ni,'Unsafe family rename',rev+1,null,2020);raise exception 'Family name guard bypassed';exception when serialization_failure then null;end;
 a:=public.my_project_translation_families(p)->'items'->0;fid:=(a->>'familyId')::bigint;fr:=(a->>'familyRevision')::bigint;
 if not public.rename_project_translation_family(p,fid,fr,'New shared full name') then raise exception 'Legacy family rename failed';end if;
 a:=public.my_project_named_translations(p,t)->'items'->0;z:=public.my_project_named_translations(p,n)->'items'->0;
 if a->>'name'<>'New shared full name' or z->>'name'<>'New shared full name' or a->>'abbreviation'<>'תנ״ך' or z->>'abbreviation'<>'ΝΤ' or (a->>'editionYear')::int<>2026 or z->'editionYear'<>'null'::jsonb then raise exception 'Family rename lost per-work metadata';end if;
 if (select body from public.project_verse_translations where project_id=p and verse_id=g)<>'First wording {{fn:1}}' or not exists(select 1 from public.project_verse_translation_footnotes where project_id=p and verse_id=g and body='Keep note') then raise exception 'Metadata changed translation or notes';end if;
 li:=public.studio_save_named_translation_checked(l,t,null,'Legacy title','genesis',1,g,'Legacy wording','[]','standard',null,'[]');
 a:=public.my_project_named_translations(l,t)->'items'->0;
 if a->'abbreviation'<>'null'::jsonb or a->'editionYear'<>'null'::jsonb then raise exception 'Legacy values inferred';end if;
 perform public.name_project_translation_metadata(l,t,li,'Legacy title',1,U&'\00A0LEG\202F',1917);
 perform public.name_project_translation_edition(l,t,li,'Legacy renamed',2);
 a:=public.my_project_named_translations(l,t)->'items'->0;
 if a->>'name'<>'Legacy renamed' or a->>'abbreviation'<>'LEG' or (a->>'editionYear')::int<>1917 then raise exception 'Old client cleared metadata';end if;
 begin perform public.name_project_translation_metadata(l,t,li,'Legacy renamed',3,repeat('a',25),2020);raise exception 'Oversize abbreviation accepted';exception when invalid_parameter_value then null;end;
 begin perform public.name_project_translation_metadata(l,t,li,'Legacy renamed',3,E'bad\n',null);raise exception 'Control abbreviation accepted';exception when invalid_parameter_value then null;end;
 begin perform public.name_project_translation_metadata(l,t,li,'Legacy renamed',3,U&'MNT\202E',null);raise exception 'Bidi control abbreviation accepted';exception when invalid_parameter_value then null;end;
 perform public.name_project_translation_metadata(l,t,li,'Legacy renamed',3,null,null);
 a:=public.my_project_named_translations(l,t)->'items'->0;
 if a->'abbreviation'<>'null'::jsonb or a->'editionYear'<>'null'::jsonb then raise exception 'Explicit clearing failed';end if;
 a:=public.manuscript_replace_preview_page_v2(bulk,n,null,0,'standard','translation',b);
 select row->'record' into z from jsonb_array_elements(a->'rows') row where (row->>'id')::bigint=m;
 changes:=jsonb_build_array(jsonb_build_object('kind','translation','id',m,'before',z,'after',jsonb_set(z,'{body}','"A maiden in native WEB"')));
 begin perform public.manuscript_replace_commit_named_v3(bulk,n,null,0,'standard','translation',b,'Bulk name',changes,'BULK',10000);raise exception 'Invalid bulk metadata accepted';exception when invalid_parameter_value then null;end;
 if exists(select 1 from public.project_verse_translations where project_id=bulk) or exists(select 1 from public.project_translation_settings where project_id=bulk and locked_at is not null) then raise exception 'Invalid bulk metadata mutated project';end if;
 result:=public.manuscript_replace_commit_named_v3(bulk,n,null,0,'standard','translation',b,'Bulk name',changes,'BULK',2026);bi:=(result->>'editionId')::bigint;
 a:=public.my_project_named_translations(bulk,n)->'items'->0;
 if a->>'abbreviation'<>'BULK' or (a->>'editionYear')::int<>2026 or (a->>'revision')::int<>1 then raise exception 'Bulk metadata missing';end if;
 if not public.manuscript_replace_undo_v2(bulk,n,bi,(result->>'batch')::uuid) then raise exception 'Bulk receipt broken';end if;
 a:=public.my_project_named_translations(bulk,n)->'items'->0;
 if a->>'abbreviation'<>'BULK' or (a->>'editionYear')::int<>2026 or (a->>'editionId')::bigint<>bi then raise exception 'Undo erased metadata';end if;
 perform set_config('dx.meta.ni',ni::text,true);
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$declare p bigint:=current_setting('dx.meta.p')::bigint;n bigint:=current_setting('dx.meta.n')::bigint;ni bigint:=current_setting('dx.meta.ni')::bigint;r jsonb;begin
 r:=public.my_project_named_translations(p,n);
 if r->>'editable' is distinct from 'false' or r->'items'->0->>'abbreviation'<>'ΝΤ' then raise exception 'Member read permission regression';end if;
 if public.my_project_named_translations(current_setting('dx.meta.bulk')::bigint,n) is not null then raise exception 'Unrelated project metadata leaked';end if;
 begin perform public.name_project_translation_metadata(p,n,ni,'New shared full name',(r->'items'->0->>'revision')::bigint,'FORGED',2000);raise exception 'Viewer edited metadata';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin
 if has_table_privilege('authenticated','private.project_named_translation_editions','UPDATE') or has_function_privilege('anon','public.name_project_translation_metadata(bigint,bigint,bigint,text,bigint,text,integer)','EXECUTE') or has_function_privilege('service_role','public.manuscript_replace_commit_named_v3(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb,text,integer)','EXECUTE') then raise exception 'Metadata grant leaked';end if;
end $$;
rollback;
