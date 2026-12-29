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
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;c bigint;v bigint:=current_setting('drashx.tools.verse')::bigint;ch bigint;r jsonb;one jsonb;begin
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
 if jsonb_array_length(r)<>1 or r->0->'reference'->>'chapter' is null or not (r->0->>'canRestore')::boolean then raise exception 'history wrong %',r;end if;
 one:=public.read_project_revision(p,(r->0->>'id')::bigint);
 if one->'content'->>'body'<>'Quiet edit' or one->'current'->>'body'<>'Third wording' or one->'content'->'notes'->0->>'body'<>'First footnote' then raise exception 'version wrong %',one;end if;
 -- one chapter at a time
 if jsonb_array_length(public.list_project_revisions(p,p_chapter=>ch))<>1 or jsonb_array_length(public.list_project_revisions(p,p_chapter=>-1))<>0 then raise exception 'chapter filter wrong';end if;
 -- a restore needs the wording that was shown
 begin perform public.keep_seen_wording(p,'commentary',c,'stale');raise exception 'stale restore accepted';exception when serialization_failure then null;end;
 begin perform public.keep_seen_wording(p,'commentary',c,null);raise exception 'unseen restore accepted';exception when serialization_failure then null;end;
 perform public.keep_seen_wording(p,'commentary',c,one->>'seen');
 if public.read_project_revision(p,(public.list_project_revisions(p)->0->>'id')::bigint)->'content'->>'body'<>'Third wording' then raise exception 'current wording not kept';end if;
 perform public.keep_seen_wording(p,'commentary',c,one->>'seen');
 if jsonb_array_length(public.list_project_revisions(p))<>2 then raise exception 'same wording kept twice';end if;
 if public.keep_seen_wording(p,'article',-1,'x') or public.keep_seen_wording(p,'translation',-1,'x') then raise exception 'kept a missing entry';end if;
 -- restoring puts back text and footnotes, drops later footnotes, keeps the author, and keeps what it replaced
 insert into public.commentary_footnotes(commentary_id,sort_order,body) values(c,2,'Later footnote');
 one:=public.read_project_revision(p,(r->0->>'id')::bigint);
 perform public.restore_commentary_wording(p,c,one->>'seen','note','Note','Quiet edit {{fn:1}}','{"type":"doc","content":[]}',null,'[{"sort_order":1,"body":"First footnote"}]');
 if (select body<>'Quiet edit {{fn:1}}' or author_id<>'19900000-0000-4000-8000-000000000001' from public.commentaries where id=c) or (select count(*) from public.commentary_footnotes where commentary_id=c)<>1 then raise exception 'restore wrong';end if;
 if public.read_project_revision(p,(public.list_project_revisions(p)->0->>'id')::bigint)->'content'->'notes'->1->>'body'<>'Later footnote' then raise exception 'replaced footnote not kept';end if;
 begin perform public.restore_commentary_wording(p,c,one->>'seen','note','Note','Again','{"type":"doc","content":[]}',null,'[]');raise exception 'second stale restore accepted';exception when serialization_failure then null;end;
 for i in 1..25 loop update public.commentaries set body='Turn '||i where id=c;
  perform public.keep_seen_wording(p,'commentary',c,public.read_project_revision(p,(public.list_project_revisions(p)->0->>'id')::bigint)->>'seen');end loop;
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
 -- an editor can read history, but only the author or an admin puts someone's commentary back
 if (public.list_project_revisions(p,p_chapter=>ch)->0->>'canRestore')::boolean then raise exception 'editor offered a restore';end if;
 begin perform public.keep_seen_wording(p,'commentary',(public.list_project_revisions(p)->0->>'entityId')::bigint,'x');raise exception 'editor kept another author''s wording';exception when insufficient_privilege then null;end;
 -- the editor's own article: a title-only edit counts, and an unknown project does not
 insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values(p,'chapter',ch,'Essay','Essay text');
 update public.chapter_intro_articles set title='New name' where project_id=p;
 if public.list_project_revisions(p,p_chapter=>ch)->0->>'kind'<>'article' or public.list_project_revisions(p,p_chapter=>ch)->0->'reference'->>'verse' is not null then raise exception 'chapter article missing';end if;
end $$;
reset role;
-- a footnote changed on its own is kept, once
do $$ declare c bigint;n integer;begin
 select id into c from public.commentaries where project_id=current_setting('drashx.tools.project')::bigint;
 update public.commentaries set body='Settled wording' where id=c;
 update private.project_revisions set replaced_at=now()-interval '1 hour';
 select max(id) into n from private.project_revisions;
 update public.commentary_footnotes set body='Corrected footnote' where commentary_id=c and sort_order=1;
 update public.commentary_footnotes set body=body where commentary_id=c;
 if (select count(*) from private.project_revisions where id>n)<>1 or (select content->'notes'->0->>'body' from private.project_revisions order by id desc limit 1)<>'First footnote' then raise exception 'footnote edit not kept';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;begin
 if (public.read_project_document(p,'glossary')->>'canEdit')::boolean or (public.read_project_document(p,'glossary')->>'revision')::int<>2 then raise exception 'viewer read failed';end if;
 if (public.list_verse_reviews(p,(select chapter_id from public.verses where id=current_setting('drashx.tools.verse')::bigint))->>'canEdit')::boolean then raise exception 'viewer may edit verses';end if;
 begin perform public.transition_verse_review(p,current_setting('drashx.tools.verse')::bigint,'submit',2);raise exception 'viewer moved a verse';exception when insufficient_privilege then null;end;
 if public.list_project_revisions(p) is not null or public.read_project_revision(p,1) is not null then raise exception 'viewer read drafts';end if;
 begin perform public.keep_seen_wording(p,'commentary',1,'x');raise exception 'viewer kept wording';exception when insufficient_privilege then null;end;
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
-- a project with edited translation footnotes can still be deleted while history is on
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,is_edited)
 select current_setting('drashx.tools.project')::bigint,current_setting('drashx.tools.verse')::bigint,'Our wording',(select min(id) from public.translations),true;
insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) values(current_setting('drashx.tools.project')::bigint,current_setting('drashx.tools.verse')::bigint,1,'Translation footnote');
update public.project_verse_translation_footnotes set body='Changed footnote' where project_id=current_setting('drashx.tools.project')::bigint;
do $$ begin if (select content->'notes'->0->>'body' from private.project_revisions where kind='translation' order by id desc limit 1) is distinct from 'Translation footnote' then raise exception 'translation footnote edit not kept';end if;end $$;
-- translation: a verse reset to the base can be put back, and a stale view cannot
set local role authenticated;
select set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.tools.project')::bigint;v bigint:=current_setting('drashx.tools.verse')::bigint;b text;ch integer;ed text;t record;one jsonb;r jsonb;a bigint;begin
 select bk.slug,c.number into b,ch from public.verses x join public.chapters c on c.id=x.chapter_id join public.books bk on bk.id=c.book_id where x.id=v;
 select base_edition into ed from public.project_verse_translations where project_id=p and verse_id=v;
 perform public.studio_save_translation_exact(p,b,ch,v,null,'[]',ed);
 r:=public.list_project_revisions(p,p_kind=>'translation')->0;
 if r is null or not (r->>'canRestore')::boolean then raise exception 'reset translation lost its history';end if;
 one:=public.read_project_revision(p,(r->>'id')::bigint);
 if one->'content'->>'body'<>'Our wording' or one->'current'->>'body'='Our wording' then raise exception 'reset comparison wrong %',one;end if;
 begin perform public.keep_seen_wording(p,'translation',v,'stale');raise exception 'stale translation restore accepted';exception when serialization_failure then null;end;
 if not public.keep_seen_wording(p,'translation',v,one->>'seen') then raise exception 'reset translation not restorable';end if;
 select updated_at into t from public.project_verse_translations where project_id=p and verse_id=v;
 perform public.studio_save_translation_checked(p,b,ch,v,one->'content'->>'body',one->'content'->'notes',one->'content'->>'edition',t.updated_at,'[]');
 if not exists(select 1 from public.project_verse_translations where project_id=p and verse_id=v and body='Our wording' and is_edited) then raise exception 'translation not restored';end if;
 -- article
 select id into a from public.chapter_intro_articles where project_id=p;
 one:=public.read_project_revision(p,(public.list_project_revisions(p,p_kind=>'article')->0->>'id')::bigint);
 if one->'content'->>'title'<>'Essay' or one->'current'->>'title'<>'New name' or not public.keep_seen_wording(p,'article',a,one->>'seen') then raise exception 'article comparison wrong';end if;
 if public.read_project_revision(p,(public.list_project_revisions(p,p_kind=>'article')->0->>'id')::bigint)->'content'->>'title'<>'New name' then raise exception 'replaced article not kept';end if;
end $$;
reset role;
delete from public.projects where slug='tools-fixture';
do $$ begin if exists(select 1 from private.project_revisions) then raise exception 'deleted project kept history';end if;end $$;
rollback;
