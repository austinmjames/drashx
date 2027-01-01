-- #677: original ASV wording in Find & Replace; everything is rolled back.
begin;
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Matt' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text)
select c.id,n,'Matt.1.'||n,'synthetic original' from public.chapters c join public.books b on b.id=c.book_id cross join generate_series(1,6) n where b.osis_code='Matt' and c.number=1 on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body)
select v.id,t.id,'Standard wording' from public.verses v cross join public.translations t where v.osis_id like 'Matt.1.%' and t.slug='web' on conflict do nothing;
insert into public.projects(slug,title,owner_id) values
 ('asv-replace','Synthetic ASV','11111111-1111-4111-8111-111111111111'),
 ('asv-replace-standard','Synthetic standard','11111111-1111-4111-8111-111111111111');
insert into public.project_members(project_id,user_id,role,access_level,permissions)
select id,'44444444-4444-4444-8444-444444444444','viewer','read_only','{}' from public.projects where slug='asv-replace';
insert into public.legal_acceptances(user_id,slug,version) select '11111111-1111-4111-8111-111111111111',slug,version from (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d on conflict do nothing;
select set_config('drashx.asv.p',(select id::text from public.projects where slug='asv-replace'),true),
 set_config('drashx.asv.std',(select id::text from public.projects where slug='asv-replace-standard'),true),
 set_config('drashx.asv.nt',(select id::text from public.works where slug='nt'),true),
 set_config('drashx.asv.book',(select id::text from public.books where osis_code='Matt'),true),
 set_config('drashx.asv.other',(select id::text from public.books where osis_code='Mark'),true),
 set_config('drashx.asv.v1',(select id::text from public.verses where osis_id='Matt.1.1'),true),
 set_config('drashx.asv.v2',(select id::text from public.verses where osis_id='Matt.1.2'),true);
update private.named_translation_controls set enabled=true;
update private.manuscript_replace_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint:=current_setting('drashx.asv.p')::bigint; std bigint:=current_setting('drashx.asv.std')::bigint; n bigint:=current_setting('drashx.asv.nt')::bigint;
 b bigint:=current_setting('drashx.asv.book')::bigint; v1 bigint:=current_setting('drashx.asv.v1')::bigint; v2 bigint:=current_setting('drashx.asv.v2')::bigint;
 found_rows jsonb; one jsonb; two jsonb; page jsonb; result jsonb; again jsonb; eid bigint; bad jsonb;
begin
 if not public.choose_project_translation(p,'asv-1901') then raise exception 'ASV not selected';end if;
 -- Before any edition is named: unedited verses come back without wording.
 found_rows:=public.manuscript_replace_asv_rows(p,n,null,0,null,array['Matt.1.2','Matt.1.1']);
 one:=found_rows->0;two:=found_rows->1;
 if jsonb_array_length(found_rows)<>2 or one->>'osis' is distinct from 'Matt.1.1' or (one->>'id')::bigint is distinct from v1 or (two->>'id')::bigint is distinct from v2
  or one->'record'->'body' is distinct from 'null'::jsonb or one->'record'->>'base_edition' is distinct from 'asv-1901' or one->'record'->'_stored' is distinct from 'null'::jsonb
 then raise exception 'Unedited ASV rows incorrect: %',found_rows;end if;
 if public.manuscript_replace_asv_rows(p,n,null,0,b,'{}') is distinct from '[]'::jsonb then raise exception 'Empty request incorrect';end if;
 -- The paged preview still never stands another edition in for the ASV.
 page:=public.manuscript_replace_preview_page_v2(p,n,null,0,'asv-1901','translation',b);
 if jsonb_array_length(page->'rows')<>0 then raise exception 'Preview filled ASV from another edition';end if;
 -- Unknown verse, verse outside the chosen book, wrong base, too many.
 begin perform public.manuscript_replace_asv_rows(p,n,null,0,null,array['Matt.1.999']);raise exception 'Unknown verse accepted' using errcode='P0004';exception when invalid_parameter_value then null;end;
 begin perform public.manuscript_replace_asv_rows(p,n,null,0,current_setting('drashx.asv.other')::bigint,array['Matt.1.1']);raise exception 'Other book accepted' using errcode='P0004';exception when invalid_parameter_value then null;end;
 begin perform public.manuscript_replace_asv_rows(std,n,null,0,null,array['Matt.1.1']);raise exception 'Standard project accepted' using errcode='P0004';exception when insufficient_privilege then null;end;
 begin perform public.manuscript_replace_asv_rows(p,n,null,0,null,(select array_agg('Matt.1.'||x) from generate_series(1,501) x));raise exception 'Oversized request accepted' using errcode='P0004';exception when insufficient_privilege then null;end;
 one:=jsonb_set(one->'record','{body}','"The ASV wording of one"');two:=jsonb_set(two->'record','{body}','"The ASV wording of two"');
 -- Without wording, with changed stored facts, or with a broken protected token, nothing is written.
 foreach bad in array array[
  jsonb_build_object('kind','translation','id',v1,'before',jsonb_set(one,'{body}','null'),'after',jsonb_set(one,'{body}','"New"')),
  jsonb_build_object('kind','translation','id',v1,'before',jsonb_set(one,'{body}','"  "'),'after',jsonb_set(one,'{body}','"New"')),
  jsonb_build_object('kind','translation','id',v1,'before',jsonb_set(one,'{_bulkOnly}','true'),'after',jsonb_set(jsonb_set(one,'{_bulkOnly}','true'),'{body}','"New"')),
  jsonb_build_object('kind','translation','id',v1,'before',jsonb_set(one,'{base_edition}','"standard"'),'after',jsonb_set(jsonb_set(one,'{base_edition}','"standard"'),'{body}','"New"')),
  jsonb_build_object('kind','translation','id',v1,'before',jsonb_set(one,'{body}','"Text {{fn:1}}"'),'after',jsonb_set(one,'{body}','"Text"'))
 ] loop
  begin perform public.manuscript_replace_commit_v2(p,n,null,0,'asv-1901','translation',b,'My ASV',jsonb_build_array(bad));raise exception 'Bad change accepted: %',bad using errcode='P0004';exception when serialization_failure then null;end;
 end loop;
 if exists(select 1 from public.project_verse_translations where project_id=p) then raise exception 'A refused change left text';end if;
 -- The first replacement names the edition and locks the ASV base.
 result:=public.manuscript_replace_commit_v2(p,n,null,0,'asv-1901','translation',b,'My ASV',jsonb_build_array(
  jsonb_build_object('kind','translation','id',v1,'before',one,'after',jsonb_set(one,'{body}','"My wording of one"')),
  jsonb_build_object('kind','translation','id',v2,'before',two,'after',jsonb_set(two,'{body}','"My wording of two"'))));
 eid:=(result->>'editionId')::bigint;
 if (select count(*) from public.project_verse_translations where project_id=p and is_edited and base_edition='asv-1901' and body like 'My wording of %') is distinct from 2::bigint
  or not exists(select 1 from public.project_translation_settings where project_id=p and edition='asv-1901' and locked_at is not null)
  or public.project_bulk_translation_verses(p,array[v1,v2]) is distinct from array[v1,v2]
 then raise exception 'ASV replacement not saved';end if;
 -- Saved wording is now the preview's job, and is not offered as original text.
 if public.manuscript_replace_asv_rows(p,n,eid,1,b,array['Matt.1.1','Matt.1.2','Matt.1.3'])->0->>'osis' is distinct from 'Matt.1.3' then raise exception 'Edited verse returned as original';end if;
 page:=public.manuscript_replace_preview_page_v2(p,n,eid,1,'asv-1901','translation',b);
 if jsonb_array_length(page->'rows') is distinct from 2 then raise exception 'Saved ASV wording missing from preview';end if;
 -- The same request cannot be replayed over the saved wording.
 begin perform public.manuscript_replace_commit_v2(p,n,eid,1,'asv-1901','translation',b,null,jsonb_build_array(jsonb_build_object('kind','translation','id',v1,'before',one,'after',jsonb_set(one,'{body}','"Replayed"'))));raise exception 'Replay accepted' using errcode='P0004';exception when serialization_failure then null;end;
 -- Undo returns both verses to the original ASV.
 if not public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid) then raise exception 'Undo failed';end if;
 if exists(select 1 from public.project_verse_translations where project_id=p and is_edited) or cardinality(public.project_bulk_translation_verses(p,array[v1,v2]))<>0 then raise exception 'Undo kept edited wording';end if;
 again:=public.manuscript_replace_asv_rows(p,n,eid,1,b,array['Matt.1.1'])->0->'record';
 if again->'body' is distinct from 'null'::jsonb or again->'_stored'->>'is_edited' is distinct from 'false' then raise exception 'Restored verse not offered as original';end if;
 -- A verse that was edited and put back can be replaced again, and undone.
 again:=jsonb_set(again,'{body}','"The ASV wording of one"');
 result:=public.manuscript_replace_commit_v2(p,n,eid,1,'asv-1901','translation',b,null,jsonb_build_array(jsonb_build_object('kind','translation','id',v1,'before',again,'after',jsonb_set(again,'{body}','"Second wording of one"'))));
 if (select body from public.project_verse_translations where project_id=p and verse_id=v1) is distinct from 'Second wording of one' then raise exception 'Second replacement lost';end if;
 -- Later manual wording is safe from Undo.
 update public.project_verse_translations set body='Typed later' where project_id=p and verse_id=v1;
 begin perform public.manuscript_replace_undo_v2(p,n,eid,(result->>'batch')::uuid);raise exception 'Undo overwrote later wording' using errcode='P0004';exception when serialization_failure then null;end;
 perform set_config('drashx.asv.eid',eid::text,true);
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$begin
 begin perform public.manuscript_replace_asv_rows(current_setting('drashx.asv.p')::bigint,current_setting('drashx.asv.nt')::bigint,current_setting('drashx.asv.eid')::bigint,1,null,array['Matt.1.3']);raise exception 'Viewer read replacement rows' using errcode='P0004';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin
 if has_function_privilege('anon','public.manuscript_replace_asv_rows(bigint,bigint,bigint,bigint,bigint,text[])','EXECUTE')
 or has_function_privilege('service_role','public.manuscript_replace_asv_rows(bigint,bigint,bigint,bigint,bigint,text[])','EXECUTE')
 or has_function_privilege('authenticated','private.replace_effective_translation_rows(bigint,bigint,text,bigint,bigint,bigint,integer,bigint[])','EXECUTE')
 or has_function_privilege('authenticated','private.replace_effective_translation_batch(bigint,bigint,text,bigint,jsonb)','EXECUTE') then raise exception 'Replacement privileges leaked';end if;
 if exists(select 1 from public.verse_translations t join public.verses v on v.id=t.verse_id where v.osis_id like 'Matt.1.%' and t.body like '%wording of%') then raise exception 'A source edition was changed';end if;
end $$;
rollback;
