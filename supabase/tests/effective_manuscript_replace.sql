-- #671: isolated snapshots and full candidate paging; all state rolled back.
begin;
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Matt' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text)
select c.id,n,'Matt.1.'||n,'synthetic original' from public.chapters c join public.books b on b.id=c.book_id cross join generate_series(1,2003) n where b.osis_code='Matt' and c.number=1 on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body)
select v.id,t.id,case when v.osis_id='Matt.1.2003' then 'Rare virgin' when v.osis_id in ('Matt.1.23','Matt.1.24') then 'A virgin in the native text' else 'Jesus synthetic' end
from public.verses v cross join public.translations t where v.osis_id like 'Matt.1.%' and t.slug='web' on conflict do nothing;
insert into public.projects(slug,title,owner_id) values
 ('effective-replace-new','Synthetic initial edition','11111111-1111-4111-8111-111111111111'),
 ('effective-replace-other','Synthetic separate edition','11111111-1111-4111-8111-111111111111'),
 ('effective-replace-asv','Synthetic ASV edition','11111111-1111-4111-8111-111111111111');
select set_config('drashx.eff.p',(select id::text from public.projects where slug='effective-replace-new'),true),
 set_config('drashx.eff.other',(select id::text from public.projects where slug='effective-replace-other'),true),
 set_config('drashx.eff.asv',(select id::text from public.projects where slug='effective-replace-asv'),true),
 set_config('drashx.eff.nt',(select id::text from public.works where slug='nt'),true),
 set_config('drashx.eff.tanakh',(select id::text from public.works where slug='tanakh'),true),
 set_config('drashx.eff.book',(select id::text from public.books where osis_code='Matt'),true),
 set_config('drashx.eff.m23',(select id::text from public.verses where osis_id='Matt.1.23'),true),
 set_config('drashx.eff.m24',(select id::text from public.verses where osis_id='Matt.1.24'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values(current_setting('drashx.eff.p')::bigint,'44444444-4444-4444-8444-444444444444','viewer','read_only','{}');
insert into public.legal_acceptances(user_id,slug,version) select '11111111-1111-4111-8111-111111111111',slug,version from (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d on conflict do nothing;
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
select current_setting('drashx.eff.p')::bigint,current_setting('drashx.eff.m24')::bigint,'stale seed',id,'11111111-1111-4111-8111-111111111111',false,'standard'
from public.translations where slug='web';
insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) values
 (current_setting('drashx.eff.p')::bigint,current_setting('drashx.eff.m24')::bigint,1,'Keep virgin note');
update private.named_translation_controls set enabled=true;
update private.manuscript_replace_controls set enabled=true;
update private.project_tool_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint:=current_setting('drashx.eff.p')::bigint; n bigint:=current_setting('drashx.eff.nt')::bigint;
 m23 bigint:=current_setting('drashx.eff.m23')::bigint; m24 bigint:=current_setting('drashx.eff.m24')::bigint;
 b bigint:=current_setting('drashx.eff.book')::bigint; page jsonb; r jsonb; next_id bigint; scanned int:=0;
 old23 jsonb; old24 jsonb; rare boolean:=false; changes jsonb; result jsonb; eid bigint; receipt uuid;
 prior jsonb; bulk jsonb; started timestamptz;
begin
 -- Preview begins with no named edition and never creates a row or base lock.
 loop
  page:=public.manuscript_replace_preview_page_v2(p,n,null,0,'standard','translation',null,next_id,600);
  if next_id is null and (page->>'sourceCount')::int<>2003 then raise exception 'Source count incorrect';end if;
  for r in select x from jsonb_array_elements(page->'rows') x loop
   scanned:=scanned+1;
   if (r->>'id')::bigint=m23 then old23:=r->'record';end if;
   if (r->>'id')::bigint=m24 then old24:=r->'record';end if;
   if r->'record'->>'body'='Rare virgin' then rare:=true;end if;
  end loop;
  next_id:=(page->>'next')::bigint;exit when next_id is null;
 end loop;
 if scanned<>2003 or not rare or old23->>'body'<>'A virgin in the native text' or old23->'_stored'<>'null'::jsonb
   or old24->>'body'<>'A virgin in the native text' or old24->'_stored'->>'body'<>'stale seed'
 then raise exception 'Effective source or keyset paging incorrect';end if;
 if (public.my_project_named_translations(p,n)->'items'->0->>'editionId') is not null
 or exists(select 1 from public.project_translation_settings where project_id=p and locked_at is not null)
 or exists(select 1 from public.project_verse_translations where project_id=p and verse_id=m23)
 then raise exception 'Preview mutated project';end if;
 changes:=jsonb_build_array(
  jsonb_build_object('kind','translation','id',m23,'before',old23,'after',jsonb_set(old23,'{body}','"A young maiden in the native text"')),
  jsonb_build_object('kind','translation','id',m24,'before',old24,'after',jsonb_set(old24,'{body}','"A young maiden in the native text"'))
 );
 -- Invalid later record rolls back an earlier insertion, name and base lock.
 begin
  perform public.manuscript_replace_commit_v2(p,n,null,0,'standard','translation',b,'Bulk NT',changes||jsonb_build_array(jsonb_build_object('kind','translation','id',999999999,'before','{}'::jsonb,'after','{}'::jsonb)));
  raise exception 'Forged record accepted';
 exception when serialization_failure then null;end;
 if exists(select 1 from public.project_verse_translations where project_id=p and is_edited)
 or (public.my_project_named_translations(p,n)->'items'->0->>'editionId') is not null
 then raise exception 'Rejected initial bulk wrote a partial edition';end if;
 result:=public.manuscript_replace_commit_v2(p,n,null,0,'standard','translation',b,'Bulk NT',changes);
 eid:=(result->>'editionId')::bigint;receipt:=(result->>'batch')::uuid;
 perform set_config('drashx.eff.eid',eid::text,true);
 if eid is null or receipt is null or (public.my_project_named_translations(p,n)->'items'->0->>'name')<>'Bulk NT'
 or not exists(select 1 from public.project_translation_settings where project_id=p and locked_at is not null and edition='standard')
 or (select count(*) from public.project_verse_translations where project_id=p and is_edited and body='A young maiden in the native text')<>2
 then raise exception 'First bulk edition not created atomically';end if;
 if not exists(select 1 from public.project_verse_translation_footnotes where project_id=p and verse_id=m24 and body='Keep virgin note')
 then raise exception 'Footnote lost';end if;
 if public.project_bulk_translation_verses(p,array[m23,m24]) is distinct from array[m23,m24] then raise exception 'Bulk-only reader provenance missing';end if;
 if not public.manuscript_replace_undo_v2(p,n,eid,receipt) then raise exception 'Undo failed';end if;
 if (select is_edited from public.project_verse_translations where project_id=p and verse_id=m23)
 or (select body from public.project_verse_translations where project_id=p and verse_id=m23)<>'A virgin in the native text'
 or (select is_edited from public.project_verse_translations where project_id=p and verse_id=m24)
 or (select body from public.project_verse_translations where project_id=p and verse_id=m24)<>'stale seed'
 or (public.my_project_named_translations(p,n)->'items'->0->>'editionId')::bigint<>eid then raise exception 'Undo failed to restore actual fallback/provenance';end if;
 if cardinality(public.project_bulk_translation_verses(p,array[m23,m24]))<>0 then raise exception 'Undo left bulk provenance';end if;
 -- Stale named-edition version, wrong work and stale persisted snapshot fail.
 begin perform public.manuscript_replace_preview_page_v2(p,n,eid,99,'standard','translation',b);raise exception 'Wrong revision accepted';exception when insufficient_privilege then null;end;
 begin perform public.manuscript_replace_preview_page_v2(p,current_setting('drashx.eff.tanakh')::bigint,eid,1,'standard','translation',b);raise exception 'Wrong category accepted';exception when insufficient_privilege then null;end;
 begin perform public.manuscript_replace_preview_page_v2(current_setting('drashx.eff.other')::bigint,n,eid,1,'standard','translation',b);raise exception 'Foreign edition accepted';exception when insufficient_privilege then null;end;
 begin perform public.manuscript_replace_commit_v2(p,n,eid,1,'standard','translation',b,null,changes);raise exception 'Stale initial preview accepted';exception when serialization_failure then null;end;
 -- Direct deliberate verse save after bulk clears the marker even when
 -- wording is unchanged; that makes the previous batch's Undo stale.
 page:=public.manuscript_replace_preview_page_v2(p,n,eid,1,'standard','translation',b,null,600);
 select x->'record' into prior from jsonb_array_elements(page->'rows') x where (x->>'id')::bigint=m23;
 result:=public.manuscript_replace_commit_v2(p,n,eid,1,'standard','translation',b,null,jsonb_build_array(jsonb_build_object('kind','translation','id',m23,'before',prior,'after',jsonb_set(prior,'{body}','"A young maiden in the native text"'))));
 if public.project_bulk_translation_verses(p,array[m23]) is distinct from array[m23] then raise exception 'Expected bulk-only override';end if;
 perform public.studio_save_named_translation_checked(p,n,eid,null,'matthew',1,m23,'A young maiden in the native text','[]','standard',
 (select updated_at from public.project_verse_translations where project_id=p and verse_id=m23),'[]');
 if cardinality(public.project_bulk_translation_verses(p,array[m23]))<>0 then raise exception 'Direct save did not clear provenance';end if;
 begin perform public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid);raise exception 'Undo overwrote deliberate edit';exception when serialization_failure then null;end;
 page:=public.manuscript_replace_preview_page_v2(p,n,eid,1,'standard','translation',b,null,600);
 select x->'record' into prior from jsonb_array_elements(page->'rows') x where (x->>'id')::bigint=m23;
 result:=public.manuscript_replace_commit_v2(p,n,eid,1,'standard','translation',b,null,jsonb_build_array(jsonb_build_object('kind','translation','id',m23,'before',prior,'after',jsonb_set(prior,'{body}','"A young woman in the native text"'))));
 if cardinality(public.project_bulk_translation_verses(p,array[m23]))<>0 then raise exception 'Bulk change erased manual provenance';end if;
 if not public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid) or cardinality(public.project_bulk_translation_verses(p,array[m23]))<>0 then raise exception 'Undo did not preserve manual provenance';end if;
 -- One wide, ordinary review can replace 2000 records atomically without
 -- regressing the existing 500-record v1 endpoint. Includes prior unedited
 -- source, tests repeatable paging, a late concurrent change and stale undo.
 next_id:=null;bulk:='[]'::jsonb;
 loop
  page:=public.manuscript_replace_preview_page_v2(p,n,eid,1,'standard','translation',b,next_id,600);
  for r in select x from jsonb_array_elements(page->'rows') x loop
   prior:=r->'record';
   if prior->>'body'='Jesus synthetic' and jsonb_array_length(bulk)<2000 then
    bulk:=bulk||jsonb_build_array(jsonb_build_object('kind','translation','id',r->'id','before',prior,'after',jsonb_set(prior,'{body}','"Yeshua synthetic"')));
   end if;
  end loop;
  next_id:=(page->>'next')::bigint;exit when next_id is null;
 end loop;
 if jsonb_array_length(bulk)<>2000 then raise exception 'Wide review lost matches';end if;
 started:=clock_timestamp();
 result:=public.manuscript_replace_commit_v2(p,n,eid,1,'standard','translation',b,null,bulk);
 raise notice '2000-record replacement completed in %',clock_timestamp()-started;
 if (select count(*) from public.project_verse_translations where project_id=p and is_edited and body='Yeshua synthetic')<>2000 then raise exception 'Wide replacement lost records';end if;
 started:=clock_timestamp();
 if not public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid) then raise exception 'Wide Undo failed';end if;
 raise notice '2000-record Undo completed in %',clock_timestamp()-started;
 if exists(select 1 from public.project_verse_translations where project_id=p and is_edited and body='Yeshua synthetic') then raise exception 'Wide Undo left edited records';end if;
 -- V2 retains legacy receipts. Existing edited rows remain fully scoped.
 perform public.studio_save_named_translation_checked(p,n,eid,null,'matthew',1,m23,'Legacy virgin','[]','standard',
 (select updated_at from public.project_verse_translations where project_id=p and verse_id=m23),'[]');
 prior:=public.manuscript_replace_preview(p,n,eid,'translation',b)->'rows'->0->'record';
 result:=jsonb_build_object('batch',public.manuscript_replace_commit(p,n,eid,'translation',b,jsonb_build_array(jsonb_build_object('kind','translation','id',m23,'before',prior,'after',jsonb_set(prior,'{body}','"Legacy maiden"')))));
 if not public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid) then raise exception 'Legacy Undo no longer available';end if;
 if (select body from public.project_verse_translations where project_id=p and verse_id=m23)<>'Legacy virgin' then raise exception 'Legacy Undo restored wrong text';end if;
 page:=public.manuscript_replace_preview_page_v2(p,n,eid,1,'standard','translation',b,null,600);
 select x->'record' into prior from jsonb_array_elements(page->'rows') x where (x->>'id')::bigint=m23;
 result:=public.manuscript_replace_commit_v2(p,n,eid,1,'standard','translation',b,null,jsonb_build_array(jsonb_build_object('kind','translation','id',m23,'before',prior,'after',jsonb_set(prior,'{body}','"Legacy maiden"'))));
 if cardinality(public.project_bulk_translation_verses(p,array[m23]))<>0 then raise exception 'Manual edit marked bulk-only';end if;
 update public.project_verse_translations set body='Independent wording' where project_id=p and verse_id=m23;
 begin perform public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid);raise exception 'Undo overwrote newer text';exception when serialization_failure then null;end;
 if (select body from public.project_verse_translations where project_id=p and verse_id=m23)<>'Independent wording' then raise exception 'Newer work lost';end if;
 -- ASV existing saved edits only; never inject the standard source.
 if not public.choose_project_translation(current_setting('drashx.eff.asv')::bigint,'asv-1901') then raise exception 'ASV selection failed';end if;
 eid:=public.studio_save_named_translation_checked(current_setting('drashx.eff.asv')::bigint,n,null,'ASV edited','matthew',1,m23,'Saved ASV wording','[]','asv-1901',null,'[]');
 page:=public.manuscript_replace_preview_page_v2(current_setting('drashx.eff.asv')::bigint,n,eid,1,'asv-1901','translation',b);
 if jsonb_array_length(page->'rows')<>1 or page->'rows'->0->'record'->>'body'<>'Saved ASV wording' or page->>'sourceCount' is not null then raise exception 'ASV search used the wrong base';end if;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$begin
 begin perform public.manuscript_replace_preview_page_v2(current_setting('drashx.eff.p')::bigint,current_setting('drashx.eff.nt')::bigint,current_setting('drashx.eff.eid')::bigint,1,'standard','translation',null);raise exception 'Viewer searched private manuscript';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if not exists(select 1 from private.project_revisions where project_id=current_setting('drashx.eff.p')::bigint and entity_id=current_setting('drashx.eff.m23')::bigint and kind='translation') then raise exception 'Undo erased translation history';end if;
 if (select body from public.verse_translations where verse_id=current_setting('drashx.eff.m23')::bigint and translation_id=(select id from public.translations where slug='web'))<>'A virgin in the native text' then raise exception 'Native source altered';end if;
 if has_function_privilege('anon','public.manuscript_replace_preview_page_v2(bigint,bigint,bigint,bigint,text,text,bigint,bigint,integer)','EXECUTE')
 or has_function_privilege('service_role','public.manuscript_replace_commit_v2(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb)','EXECUTE')
 or has_table_privilege('authenticated','private.project_bulk_translation_only','SELECT')
 or has_function_privilege('anon','public.project_bulk_translation_verses(bigint,bigint[])','EXECUTE')
 or has_function_privilege('authenticated','private.replace_effective_translation_batch(bigint,bigint,text,bigint,jsonb)','EXECUTE') then raise exception 'Replacement privileges leaked';end if;
end$$;
rollback;
