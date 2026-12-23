begin;
insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values
 ('qa-arabic-only','Arabic only','ar','rtl','public-domain','https://example.invalid/synthetic-source','synthetic',20301),
 ('qa-partial-greek','Partial Greek','grc','ltr','public-domain','https://example.invalid/synthetic-source','synthetic',20302),
 ('qa-section-empty','Empty','he','rtl','public-domain','https://example.invalid/synthetic-source','synthetic',20303),
 ('qa-no-rights','No rights for editing','ar','rtl','cc-by-nd','https://example.invalid/synthetic-source','synthetic',20304),
 ('qa-no-source','No verified provenance','ar','rtl','public-domain','','synthetic',20305);
insert into public.sections(work_id,kind,slug,title,sort_order)
select id,'chapter','first','First',1 from public.works where slug in ('qa-arabic-only','qa-partial-greek','qa-section-empty','qa-no-rights','qa-no-source');
insert into public.sections(work_id,kind,slug,title,sort_order)
select id,'chapter','second','Second',2 from public.works where slug in ('qa-arabic-only','qa-partial-greek');
insert into public.sections(work_id,kind,slug,title,sort_order)
select id,'container','outline','Structural container',3 from public.works where slug='qa-partial-greek';
insert into public.section_texts(section_id,language_code,direction,body)
select s.id,'ar','rtl','العربية' from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-arabic-only';
insert into public.section_texts(section_id,language_code,direction,body) select s.id,'ar','rtl','Synthetic test' from public.sections s join public.works w on w.id=s.work_id where w.slug in ('qa-no-rights','qa-no-source');
insert into public.section_texts(section_id,language_code,direction,body)
select s.id,'grc','ltr','λόγος' from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-partial-greek' and s.slug<>'outline';
insert into public.section_texts(section_id,language_code,direction,body)
select s.id,'en-us','ltr','Example' from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-partial-greek' and s.slug='first';
insert into public.section_texts(section_id,language_code,direction,body)
select s.id,'es-mx','ltr','Texto' from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-partial-greek' and s.slug='second';
set local role anon;
do $$ declare a record;g record;e record;begin
 select * into a from public.section_work_language_availability(array[(select id from public.works where slug='qa-arabic-only')]);
 if a.readable_units<>2 or a.english_units<>0 or a.languages is distinct from array['ar'] then raise exception 'Original-only coverage wrong';end if;
 select * into g from public.section_work_language_availability(array[(select id from public.works where slug='qa-partial-greek')]);
 if g.readable_units<>2 or g.english_units<>1 or g.languages is distinct from array['en-us','es-mx','grc'] then raise exception 'Partial coverage wrong, structural container counted or language lost';end if;
 select * into e from public.section_work_language_availability(array[(select id from public.works where slug='qa-section-empty')]);
 if e.readable_units<>0 or e.english_units<>0 or e.languages is distinct from '{}'::text[] then raise exception 'Empty outline mislabeled';end if;
 if (select count(*) from public.section_work_language_availability(array_fill(1::bigint,array[101])))<>0 then raise exception 'Unbounded availability batch';end if;
 if (select count(*) from public.search_catalog_sections('العربية',4) where work_slug='qa-arabic-only' and direction='rtl' and segments in (array['first'],array['second']))<>2 then raise exception 'Arabic original-only search/path failed';end if;
 if (select count(*) from public.search_catalog_sections('λογος',4) where work_slug='qa-partial-greek')<>2 then raise exception 'Greek accent-insensitive section search failed';end if;
end $$;
reset role;
insert into auth.users(id) values('20300000-0000-4000-8000-000000000001'),('20300000-0000-4000-8000-000000000002'),('20300000-0000-4000-8000-000000000003');
insert into public.projects(slug,title,owner_id) values('qa-original-project','Original project','20300000-0000-4000-8000-000000000001'),('qa-original-other','Other','20300000-0000-4000-8000-000000000003');
select set_config('drashx.orig.project',id::text,true) from public.projects where slug='qa-original-project';
select set_config('drashx.orig.other',id::text,true) from public.projects where slug='qa-original-other';
select set_config('drashx.orig.work',id::text,true) from public.works where slug='qa-arabic-only';
select set_config('drashx.orig.section',id::text,true) from public.sections where work_id=current_setting('drashx.orig.work')::bigint and slug='first';
insert into public.project_members(project_id,user_id,role,access_level)
values(current_setting('drashx.orig.project')::bigint,'20300000-0000-4000-8000-000000000002','viewer','read_only');
insert into public.legal_acceptances(user_id,slug,version) select '20300000-0000-4000-8000-000000000001',slug,version
from (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) docs;
set local role authenticated;
select set_config('request.jwt.claim.sub','20300000-0000-4000-8000-000000000001',true);
do $$ begin if public.section_translation_capability(current_setting('drashx.orig.section')::bigint) then raise exception 'Translation gate not off';end if;end $$;
reset role;
update private.section_translation_controls set enabled=true;
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.orig.project')::bigint;s bigint:=current_setting('drashx.orig.section')::bigint;w bigint:=current_setting('drashx.orig.work')::bigint;d jsonb;begin
 if not public.section_translation_capability(s) then raise exception 'Eligible original unavailable';end if;
 if exists(select 1 from public.sections s join public.works w on w.id=s.work_id where w.slug in ('qa-no-rights','qa-no-source') and public.section_translation_capability(s.id)) then raise exception 'Unverified source/license enabled';end if;
 if public.create_section_translation_project('qa-source-created','Created source project','',s) is distinct from 'qa-source-created' then raise exception 'Source project creation failed';end if;
 if not exists(select 1 from public.my_project_section_starts() x join public.projects p on p.id=x.project_id where p.slug='qa-source-created' and x.work_slug='qa-arabic-only' and x.segments=array['first']) then raise exception 'Exact source project starting path missing';end if;
 d:=public.my_project_section_work_export(p,w,null);
 if jsonb_array_length(d->'items')<>2 or jsonb_array_length(d->'items'->0->'translations')<>0 then raise exception 'Original-only export failed';end if;
 d:=public.save_project_section_translation(p,s,'en','My translation',0);
 if d->'items'->0->>'body' is distinct from 'My translation' or d->'items'->0->>'revision' is distinct from '1' then raise exception 'Translation save failed: %',d;end if;
 if exists(select 1 from public.search_catalog_sections('My translation',4)) then raise exception 'Private project translation indexed by public section search';end if;
 if public.save_project_section_translation(p,s,'en','Stale write',0) is distinct from '{"conflict":true}'::jsonb then raise exception 'Stale write accepted';end if;
 if public.save_project_section_translation(p,s,'ar','Original edit',0) is not null or public.save_project_section_translation(p,s,'en',' ',1) is not null or public.save_project_section_translation(p,s,'mx','Country tag',0) is not null or public.save_project_section_translation(p,s,'und','Unknown tag',0) is not null then raise exception 'Invalid write accepted';end if;
 d:=public.my_project_section_work_export(p,w,null);
 if d->'items'->0->'translations'->0->>'body' is distinct from 'My translation' or jsonb_array_length(d->'items'->1->'translations')<>0 then raise exception 'Partial translation falsely filled missing sections';end if;
end $$;
select set_config('request.jwt.claim.sub','20300000-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.orig.project')::bigint;s bigint:=current_setting('drashx.orig.section')::bigint;d jsonb;begin
 d:=public.my_project_section_translation(p,s);
 if d->>'editable' is distinct from 'false' or d->'items'->0->>'body' is distinct from 'My translation' then raise exception 'Viewer read/permission wrong';end if;
 if public.save_project_section_translation(p,s,'en','Denied edit',1) is not null then raise exception 'Viewer write accepted';end if;
 if exists(select 1 from public.my_project_section_starts()) then raise exception 'Other member saw unshared project start';end if;
end $$;
select set_config('request.jwt.claim.sub','20300000-0000-4000-8000-000000000003',true);
do $$ begin
 if public.my_project_section_translation(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.section')::bigint) is not null
 or public.my_project_section_work_export(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.work')::bigint,null) is not null then raise exception 'Nonmember obtained project translation';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.project_manuscript_contributors(current_setting('drashx.orig.project')::bigint) where user_id='20300000-0000-4000-8000-000000000001' and translator) then raise exception 'Section translator missing from credits eligibility';end if;
end $$;
update private.section_translation_controls set enabled=false;
set local role authenticated;
select set_config('request.jwt.claim.sub','20300000-0000-4000-8000-000000000001',true);
do $$ begin
 if public.my_project_section_translation(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.section')::bigint)->'items'->0->>'body' is distinct from 'My translation' then raise exception 'Rollback lost private manuscript';end if;
 if public.save_project_section_translation(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.section')::bigint,'en','Disabled edit',1) is not null then raise exception 'Disabled gate accepted a change';end if;
 if (select public.my_project_section_work_export(id,current_setting('drashx.orig.work')::bigint,null) from public.projects where slug='qa-source-created') is null then raise exception 'Paused gate removed original-only saved project export';end if;
 if public.create_section_translation_project('qa-source-disabled','Disabled','',current_setting('drashx.orig.section')::bigint) is not null then raise exception 'Disabled gate created project';end if;
end $$;
reset role;
alter table auth.users add column if not exists banned_until timestamptz;
update auth.users set banned_until=now()+interval '1 day' where id='20300000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 if public.my_project_section_translation(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.section')::bigint) is not null
 or public.my_project_section_work_export(current_setting('drashx.orig.project')::bigint,current_setting('drashx.orig.work')::bigint,null) is not null
 or exists(select 1 from public.my_project_section_starts()) then raise exception 'Suspended session obtained private manuscript';end if;
end $$;
reset role;
rollback;
