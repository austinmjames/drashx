-- Disposable fixtures; no production data or activation. Roll back all writes.
begin;
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Matt' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text)
select c.id,1,'Matt.1.1','βίβλος' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Matt' and c.number=1 on conflict do nothing;
insert into public.verse_translations(verse_id,translation_id,body)
select v.id,t.id,'Synthetic WEB text' from public.verses v cross join public.translations t where v.osis_id='Matt.1.1' and t.slug='web' on conflict do nothing;
insert into public.projects(slug,title,owner_id)
values ('named-translation-fixture','Named translation fixture','11111111-1111-4111-8111-111111111111'),
 ('named-translation-other','Other fixture','11111111-1111-4111-8111-111111111111'),
 ('named-translation-legacy','Legacy fixture','11111111-1111-4111-8111-111111111111');
select set_config('drashx.named_project',(select id::text from public.projects where slug='named-translation-fixture'),true),
 set_config('drashx.named_other',(select id::text from public.projects where slug='named-translation-other'),true),
 set_config('drashx.named_legacy',(select id::text from public.projects where slug='named-translation-legacy'),true),
 set_config('drashx.named_tanakh',(select id::text from public.works where slug='tanakh'),true),
 set_config('drashx.named_nt',(select id::text from public.works where slug='nt'),true),
 set_config('drashx.named_gen',(select id::text from public.verses where osis_id='Gen.1.1'),true),
 set_config('drashx.named_matt',(select id::text from public.verses where osis_id='Matt.1.1'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values
 (current_setting('drashx.named_project')::bigint,'22222222-2222-4222-8222-222222222222','viewer','custom',array['edit_translation']),
 (current_setting('drashx.named_project')::bigint,'44444444-4444-4444-8444-444444444444','viewer','read_only','{}'),
 (current_setting('drashx.named_legacy')::bigint,'22222222-2222-4222-8222-222222222222','viewer','custom',array['edit_translation']);
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$declare p bigint:=current_setting('drashx.named_project')::bigint;begin
 if public.named_project_translations_available() or public.my_project_named_translations(p,null) is not null then raise exception 'Naming gate defaulted on';end if;
 begin perform public.name_project_translation_edition(p,current_setting('drashx.named_tanakh')::bigint,null,'Premature',0);raise exception 'Gate bypass';exception when insufficient_privilege then null;end;
-- Prove old clients still use their original save path when the gate is off.
 perform public.studio_save_translation_exact(current_setting('drashx.named_legacy')::bigint,'genesis',1,current_setting('drashx.named_gen')::bigint,'Legacy saved edit','[]','standard');
end$$;
reset role;
update private.named_translation_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$declare
 p bigint:=current_setting('drashx.named_project')::bigint;
 other bigint:=current_setting('drashx.named_other')::bigint;
 t bigint:=current_setting('drashx.named_tanakh')::bigint; n bigint:=current_setting('drashx.named_nt')::bigint;
 g bigint:=current_setting('drashx.named_gen')::bigint; m bigint:=current_setting('drashx.named_matt')::bigint;
 ti bigint; ni bigint; r timestamptz; original text; rows jsonb;
begin
 if not public.named_project_translations_available() then raise exception 'Named gate unavailable';end if;
 if public.my_project_named_translations(other,null) is not null then raise exception 'Foreign project name read';end if;
 if public.my_project_named_translations(current_setting('drashx.named_legacy')::bigint,t)->'items'->0->>'legacy' is distinct from 'true' then raise exception 'Legacy edit was silently named';end if;
 perform public.name_project_translation_edition(current_setting('drashx.named_legacy')::bigint,t,null,'Explicit legacy name',0);
 if (select body from public.project_verse_translations where project_id=current_setting('drashx.named_legacy')::bigint and verse_id=g) is distinct from 'Legacy saved edit' then raise exception 'Legacy naming rewrote text';end if;
 if public.my_project_named_translations(p,null)->'items' is distinct from '[]'::jsonb then raise exception 'No-edit project was automatically named';end if;
 begin perform public.name_project_translation_edition(p,t,null,'Too early',0);raise exception 'Empty version created';exception when serialization_failure or invalid_parameter_value then null;end;
 if exists(select 1 from public.project_translation_settings where project_id=p and locked_at is not null) then raise exception 'Naming locked source';end if;
 select x.body into original from public.verse_translations x join public.translations tr on tr.id=x.translation_id where x.verse_id=g and tr.slug='jps-1917';
 begin perform public.studio_save_named_translation_checked(p,n,null,'Wrong corpus','genesis',1,g,'Rejected','[]','standard',null,'[]');
 raise exception 'Foreign work accepted';exception when invalid_parameter_value then null;end;
 ti:=public.studio_save_named_translation_checked(p,t,null,'תורה ὁ','genesis',1,g,'Revised {{fn:1}}','[{"sort_order":1,"body":"Keep notes"}]','standard',null,'[]');
 ni:=public.studio_save_named_translation_checked(p,n,null,'New Testament','matthew',1,m,'Revised','[]','standard',null,'[]');
 if ti is null or ni is null or ti=ni then raise exception 'Category edition identity mismatch';end if;
 rows:=public.my_project_named_translations(p,null)->'items';
 if jsonb_array_length(rows)<>2 or not rows @> jsonb_build_array(jsonb_build_object('editionId',ti,'name','תורה ὁ','originalSlug','jps-1917'),jsonb_build_object('editionId',ni,'name','New Testament','originalSlug','web')) then raise exception 'Named edition read invalid %',rows;end if;
 select updated_at into r from public.project_verse_translations where project_id=p and verse_id=g;
 begin
  perform public.studio_save_named_translation_checked(p,t,ni,null,'genesis',1,g,'Foreign version mutation','[]','standard',r,'[{"sort_order":1,"body":"Keep notes"}]');
  raise exception 'Foreign version accepted';exception when serialization_failure then null;end;
 begin
  perform public.studio_save_named_translation_checked(p,t,null,'Duplicate first name','genesis',1,g,'Concurrent first edit','[]','standard',r,'[{"sort_order":1,"body":"Keep notes"}]');
  raise exception 'Concurrent duplicate accepted';exception when serialization_failure then null;end;
 if (select body from public.project_verse_translations where project_id=p and verse_id=g) is distinct from 'Revised {{fn:1}}' then raise exception 'Rejected named save changed prose';end if;
 if not exists(select 1 from public.project_verse_translation_footnotes where project_id=p and verse_id=g and body='Keep notes') then raise exception 'Rejected named save changed note';end if;
 if public.name_project_translation_edition(p,t,ti,'Renamed',1)<>ti then raise exception 'Rename changed ID';end if;
 begin perform public.name_project_translation_edition(p,t,ti,'Lost update',1);raise exception 'Stale rename accepted';exception when serialization_failure then null;end;
 if (public.my_project_named_translations(p,t)->'items'->0->>'name') is distinct from 'Renamed' then raise exception 'Rename not saved';end if;
 if (public.my_project_named_translations(p,n)->'items'->0->>'name') is distinct from 'New Testament' then raise exception 'Rename crossed category';end if;
 if (select x.body from public.verse_translations x join public.translations tr on tr.id=x.translation_id where x.verse_id=g and tr.slug='jps-1917') is distinct from original then raise exception 'Original source changed';end if;
 if exists(select 1 from public.project_verse_translations where project_id=other and verse_id in(g,m)) then raise exception 'Text crossed project';end if;
end$$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$declare p bigint:=current_setting('drashx.named_project')::bigint;t bigint:=current_setting('drashx.named_tanakh')::bigint;id bigint;begin
 id:=(public.my_project_named_translations(p,t)->'items'->0->>'editionId')::bigint;
 if id is null or (public.my_project_named_translations(p,t)->>'editable')::boolean then raise exception 'Viewer cannot view name or can edit';end if;
 begin perform public.name_project_translation_edition(p,t,id,'Unauthorized',2);raise exception 'Viewer renamed';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.my_project_named_translations(bigint,bigint)','EXECUTE') or
 has_function_privilege('service_role','public.studio_save_named_translation_checked(bigint,bigint,bigint,text,text,integer,bigint,text,jsonb,text,timestamptz,jsonb)','EXECUTE') or
 has_table_privilege('authenticated','private.project_named_translation_editions','INSERT') then raise exception 'Named translation grants leaked';end if;
end$$;
rollback;
