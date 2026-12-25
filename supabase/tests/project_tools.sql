begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) select ('19900000-0000-4000-8000-00000000000'||n)::uuid,'tools-'||n||'@example.invalid',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '19900000-%';
insert into public.projects(slug,title,owner_id) values('tools-fixture','Private fixture','19900000-0000-4000-8000-000000000001');
select set_config('drashx.tools.project',(select id::text from public.projects where slug='tools-fixture'),true),
 set_config('drashx.tools.verse',(select min(id)::text from public.verses),true);
insert into public.project_members(project_id,user_id,role) values
 (current_setting('drashx.tools.project')::bigint,'19900000-0000-4000-8000-000000000002','viewer'),
 (current_setting('drashx.tools.project')::bigint,'19900000-0000-4000-8000-000000000004','editor');
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values
 (current_setting('drashx.tools.project')::bigint,current_setting('drashx.tools.verse')::bigint,'19900000-0000-4000-8000-000000000001',0,'note','Note','First wording');
insert into public.commentary_footnotes(commentary_id,sort_order,body) select id,1,'First footnote' from public.commentaries where title='Note' and project_id=current_setting('drashx.tools.project')::bigint;

-- Off by default: no reads, no writes, no history.
update public.commentaries set body='Quiet edit' where project_id=current_setting('drashx.tools.project')::bigint;
do $$ begin if exists(select 1 from private.project_revisions) then raise exception 'history kept while off';end if;end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;begin
 if public.project_tools_available(p) or public.read_project_document(p,'sources') is not null or public.list_project_editions(p) is not null then raise exception 'default-off failure';end if;
 begin perform public.save_project_document(p,'sources','',0,'[]');raise exception 'write gate failure';exception when insufficient_privilege then null;end;
end $$;
reset role;
update private.project_tool_controls set enabled=true;

set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;c bigint;v bigint:=current_setting('drashx.tools.verse')::bigint;ch bigint;r jsonb;begin
 -- documents: revisions, shape, keys
 if public.save_project_document(p,'glossary','',0,'[{"term":"חסד"}]')<>1 or public.save_project_document(p,'glossary','',1,'[]')<>2 then raise exception 'document save failed';end if;
 begin perform public.save_project_document(p,'glossary','',1,'[]');raise exception 'stale document accepted';exception when serialization_failure then null;end;
 begin perform public.save_project_document(p,'glossary','',0,'[]');raise exception 'second first save accepted';exception when serialization_failure then null;end;
 begin perform public.save_project_document(p,'glossary','',2,'{}');raise exception 'object accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_document(p,'glossary','',2,'["text"]');raise exception 'text item accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_document(p,'secrets','',0,'[]');raise exception 'unknown kind accepted';exception when invalid_parameter_value then null;end;
 begin perform public.save_project_document(p,'alignment','Not.1.1',0,'[]');raise exception 'unknown verse accepted';exception when invalid_parameter_value then null;end;
 perform public.save_project_document(p,'alignment',(select osis_id from public.verses where id=v),0,'[]');
 -- approvals
 select chapter_id into ch from public.verses where id=v;
 begin perform public.transition_chapter_review(p,ch,'approve',0);raise exception 'approved a draft';exception when invalid_parameter_value then null;end;
 r:=public.transition_chapter_review(p,ch,'submit',0);
 if r->>'state'<>'in_review' or (r->>'revision')::int<>1 then raise exception 'submit failed';end if;
 begin perform public.transition_chapter_review(p,ch,'approve',0);raise exception 'stale approval accepted';exception when serialization_failure then null;end;
 -- verse approvals: own status and revision, chapter untouched
 r:=public.list_verse_reviews(p,ch);
 if jsonb_array_length(r->'verses')=0 or jsonb_array_length(r->'reviews')<>0 then raise exception 'verse list wrong';end if;
 begin perform public.transition_verse_review(p,v,'approve',0);raise exception 'approved a draft verse';exception when invalid_parameter_value then null;end;
 begin perform public.transition_verse_review(p,-1,'submit',0);raise exception 'unknown verse accepted';exception when invalid_parameter_value then null;end;
 r:=public.transition_verse_review(p,v,'submit',0);
 if r->>'state'<>'in_review' or (r->>'revision')::int<>1 then raise exception 'verse submit failed';end if;
 begin perform public.transition_verse_review(p,v,'approve',0);raise exception 'stale verse approval accepted';exception when serialization_failure then null;end;
 if public.list_verse_reviews(p,ch)->'reviews'->0->>'state'<>'in_review' or public.list_chapter_reviews(p)->'reviews'->0->>'revision'<>'1' then raise exception 'verse review mixed with chapter';end if;
 -- editions
 perform public.record_project_edition(p,1,'{"fields":{"title":"A"}}');
 begin perform public.record_project_edition(p,1,'{}');raise exception 'edition replaced';exception when serialization_failure then null;end;
 begin perform public.record_project_edition(p,3,'{}');raise exception 'edition skipped';exception when serialization_failure then null;end;
 -- history: earlier wording with its footnotes, quick edits joined
 select id into c from public.commentaries where project_id=p;
 update public.commentaries set body='Second wording' where id=c;
 update public.commentaries set body='Third wording' where id=c;
 update public.commentaries set sort_order=4 where id=c;
 r:=public.list_project_revisions(p);
 if jsonb_array_length(r)<>1 or r->0->>'before'<>'Quiet edit' or r->0->>'after'<>'Third wording' or r->0->'reference'->>'chapter' is null then raise exception 'history wrong %',r;end if;
 if public.read_project_revision(p,(r->0->>'id')::bigint)->'content'->'notes'->0->>'body'<>'First footnote' then raise exception 'footnote history lost';end if;
 perform public.keep_current_wording(p,'commentary',c);
 if public.list_project_revisions(p)->0->>'before'<>'Third wording' then raise exception 'current wording not kept';end if;
 if public.keep_current_wording(p,'commentary',-1) or public.keep_current_wording(p,'other',c) then raise exception 'kept a missing entry';end if;
 for i in 1..25 loop perform public.keep_current_wording(p,'commentary',c);end loop;
 if jsonb_array_length(public.list_project_revisions(p))<>20 then raise exception 'history limit missed';end if;
end $$;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000004',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;ch bigint;begin
 select chapter_id into ch from public.verses where id=current_setting('drashx.tools.verse')::bigint;
 perform public.save_project_document(p,'sources','',0,'[]');
 begin perform public.transition_chapter_review(p,ch,'approve',1);raise exception 'editor approved';exception when insufficient_privilege then null;end;
 begin perform public.transition_verse_review(p,current_setting('drashx.tools.verse')::bigint,'approve',1);raise exception 'editor approved a verse';exception when insufficient_privilege then null;end;
 perform public.transition_verse_review(p,current_setting('drashx.tools.verse')::bigint,'withdraw',1);
 begin perform public.record_project_edition(p,2,'{}');raise exception 'editor recorded edition';exception when insufficient_privilege then null;end;
 perform public.transition_chapter_review(p,ch,'withdraw',1);
end $$;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;begin
 if (public.read_project_document(p,'glossary')->>'canEdit')::boolean or (public.read_project_document(p,'glossary')->>'revision')::int<>2 then raise exception 'viewer read failed';end if;
 if (public.list_verse_reviews(p,(select chapter_id from public.verses where id=current_setting('drashx.tools.verse')::bigint))->>'canEdit')::boolean then raise exception 'viewer may edit verses';end if;
 begin perform public.transition_verse_review(p,current_setting('drashx.tools.verse')::bigint,'submit',2);raise exception 'viewer moved a verse';exception when insufficient_privilege then null;end;
 if public.list_project_revisions(p) is not null or public.read_project_revision(p,1) is not null then raise exception 'viewer read drafts';end if;
 begin perform public.keep_current_wording(p,'commentary',1);raise exception 'viewer kept wording';exception when insufficient_privilege then null;end;
 begin perform public.save_project_document(p,'glossary','',2,'[]');raise exception 'viewer wrote';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000003',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;begin
 if public.project_tools_available(p) or public.read_project_document(p,'glossary') is not null or public.list_chapter_reviews(p) is not null or public.list_verse_reviews(p,1) is not null or public.list_project_editions(p) is not null or public.list_project_revisions(p) is not null then raise exception 'foreign project leaked';end if;
end $$;
reset role;
delete from public.commentaries where project_id=current_setting('drashx.tools.project')::bigint;
do $$ begin
 if exists(select 1 from private.project_revisions where kind='commentary') then raise exception 'deleted commentary kept its history';end if;
 if has_table_privilege('authenticated','private.project_documents','select') or has_table_privilege('authenticated','private.project_verse_reviews','select') or has_function_privilege('anon','public.transition_verse_review(bigint,bigint,text,integer)','execute') or has_function_privilege('anon','public.read_project_document(bigint,text,text)','execute') or has_function_privilege('authenticated','private.keep_project_revision()','execute') then raise exception 'grant leak';end if;
end $$;
rollback;
