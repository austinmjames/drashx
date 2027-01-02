-- Suggested edits to articles (#154): who can suggest, see, accept, decline and withdraw, and what the article keeps.
begin;
insert into auth.users(id,email,email_confirmed_at) select ('15410000-0000-4000-8000-00000000000'||n)::uuid,'suggest-article-'||n||'@example.invalid',now() from generate_series(1,6) n;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '15410000-%';
-- 1 owner, 2 editor, 3 replies only, 4 reads only, 5 outside the project, 6 another reply-only member
insert into public.projects(slug,title,owner_id) values('suggest-article-fixture','Suggestions','15410000-0000-4000-8000-000000000001');
create temp table ids as select (select id from public.projects where slug='suggest-article-fixture') p,null::bigint a,null::bigint other,null::bigint n;
grant all on ids to authenticated;
insert into public.project_members(project_id,user_id,role,access_level) select p,u::uuid,member_role,l from ids,(values
 ('15410000-0000-4000-8000-000000000002','editor','full_editor'),('15410000-0000-4000-8000-000000000003','viewer','reply_only'),
 ('15410000-0000-4000-8000-000000000004','viewer','read_only'),('15410000-0000-4000-8000-000000000006','viewer','reply_only')) x(u,member_role,l);
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub','15410000-0000-4000-8000-00000000000'||n,true) $$;
create function pg_temp.doc(body text) returns jsonb language sql as $$ select jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',body))))) $$;
select pg_temp.act(1);
insert into public.chapter_intro_articles(project_id,chapter_id,scope,title,body,body_doc) select p,(select min(id) from public.chapters),'chapter','Opening','In the beginning בְּרֵאשִׁית',pg_temp.doc('In the beginning בְּרֵאשִׁית') from ids;
update ids set a=(select id from public.chapter_intro_articles where project_id=p);
insert into public.chapter_intro_articles(project_id,chapter_id,scope,title,body,body_doc) select p,(select min(id) from public.chapters),'chapter','Other','Other',pg_temp.doc('Other') from ids;
update ids set other=(select max(id) from public.chapter_intro_articles where project_id=p);
create function pg_temp.look() returns jsonb language sql as $$ select public.article_suggestions(p,a) from ids $$;
create function pg_temp.seen() returns text language sql as $$ select pg_temp.look()->>'seen' $$;
create function pg_temp.suggest(body text,seen text,reason text default null,title text default 'Opening') returns bigint language sql as $$ select public.suggest_article_edit(p,a,seen,reason,title,body,pg_temp.doc(body)) from ids $$;
create function pg_temp.settle(note bigint,choice text,seen text default null) returns boolean language sql as $$ select public.settle_article_suggestion(p,a,note,choice,seen) from ids $$;

-- Off by default.
update private.project_tool_controls set enabled=false;
set local role authenticated;
do $$ begin perform pg_temp.act(3);
 if pg_temp.look() is not null then raise exception 'on by default';end if;
 begin perform pg_temp.suggest('x','x');raise exception 'suggested while off';exception when insufficient_privilege then null;end;
 begin perform pg_temp.settle(1,'withdraw');raise exception 'settled while off';exception when insufficient_privilege then null;end;
end $$;
reset role;update private.project_tool_controls set enabled=true;update private.review_filter_controls set enabled=true;update private.reply_branch_controls set enabled=true;update private.reply_thread_controls set enabled=true;
set local role authenticated;

do $$ declare s text;n bigint;n2 bigint;plain bigint;w jsonb;begin
 -- Readers, outsiders and people who can edit directly cannot suggest.
 perform pg_temp.act(3);s:=pg_temp.seen();if s is null or not (pg_temp.look()->>'canSuggest')::boolean then raise exception 'reply member cannot suggest';end if;
 perform pg_temp.act(4);if (pg_temp.look()->>'canSuggest')::boolean then raise exception 'reader can suggest';end if;
 begin perform pg_temp.suggest('x',s);raise exception 'reader suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(5);if pg_temp.look() is not null then raise exception 'outsider reads the article';end if;
 begin perform pg_temp.suggest('x',s);raise exception 'outsider suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(2);begin perform pg_temp.suggest('x',s);raise exception 'editor suggested';exception when insufficient_privilege then null;end;
 -- Bad shapes, a stale copy and no change.
 perform pg_temp.act(3);
 begin perform pg_temp.suggest('x','nope');raise exception 'stale copy accepted';exception when serialization_failure then null;end;
 begin perform pg_temp.suggest(' ',s);raise exception 'empty body accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',s,null,' ');raise exception 'empty title accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',s,repeat('r',1001));raise exception 'long reason accepted';exception when invalid_parameter_value then null;end;
 begin perform public.suggest_article_edit((select p from ids),(select a from ids),s,null,'T','shown text',pg_temp.doc('different text'));raise exception 'text that differs from its document accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('In the beginning בְּרֵאשִׁית',s);raise exception 'unchanged wording accepted';exception when invalid_parameter_value then null;end;
 if exists(select 1 from public.chapter_intro_notes x,ids where x.article_id=a) then raise exception 'a refused suggestion left a note';end if;
 -- One waiting suggestion each; a second replaces it. The article does not move.
 insert into public.chapter_intro_notes(article_id,body) select a,'Ordinary note' from ids returning id into plain;
 n:=pg_temp.suggest('First try',s);n2:=pg_temp.suggest('When God began בְּרֵאשִׁית',s,'Closer to the Hebrew');
 if not exists(select 1 from public.chapter_intro_notes where id=n and resolved_at is not null) or not exists(select 1 from public.chapter_intro_notes where id=n2 and body='Closer to the Hebrew' and resolved_at is null) then raise exception 'replacement failed';end if;
 if (select body from public.chapter_intro_articles,ids where id=a)<>'In the beginning בְּרֵאשִׁית' then raise exception 'the article changed by itself';end if;
 w:=pg_temp.look()->'waiting';if jsonb_array_length(w)<>1 or (w->0->>'canDecide')::boolean or (w->0->>'outdated')::boolean or w->0->'content'->>'body'<>'When God began בְּרֵאשִׁית' then raise exception 'own suggestion wrong: %',w;end if;
 begin perform pg_temp.settle(n2,'accept',s);raise exception 'suggester accepted it';exception when insufficient_privilege then null;end;
 begin perform pg_temp.settle(plain,'withdraw');raise exception 'ordinary note withdrawn';exception when object_not_in_prerequisite_state then null;end;
 -- Others: readers and fellow repliers see none of it, editors do.
 perform pg_temp.act(4);if jsonb_array_length(pg_temp.look()->'waiting')<>0 then raise exception 'reader sees the wording';end if;
 perform pg_temp.act(6);if jsonb_array_length(pg_temp.look()->'waiting')<>0 then raise exception 'another member sees the wording';end if;
 begin perform pg_temp.settle(n2,'withdraw');raise exception 'withdrew another suggestion';exception when object_not_in_prerequisite_state then null;end;
 perform pg_temp.act(1);if not (pg_temp.look()->'waiting'->0->>'canDecide')::boolean then raise exception 'owner cannot decide';end if;
 perform pg_temp.act(2);if not (pg_temp.look()->'waiting'->0->>'canDecide')::boolean then raise exception 'editor cannot decide';end if;
 begin perform pg_temp.settle(n2,'withdraw');raise exception 'editor withdrew it';exception when object_not_in_prerequisite_state then null;end;
 begin perform pg_temp.settle(n2,'accept','nope');raise exception 'accepted without seeing the article';exception when serialization_failure then null;end;
 begin perform pg_temp.settle(n2,'maybe');raise exception 'unknown choice accepted';exception when invalid_parameter_value then null;end;
 begin perform public.settle_article_suggestion((select p from ids),(select other from ids),n2,'accept',s);raise exception 'settled through another article';exception when object_not_in_prerequisite_state then null;end;
 begin perform public.settle_article_suggestion((select p+1 from ids),(select a from ids),n2,'accept',s);raise exception 'settled through another project';exception when insufficient_privilege then null;end;
 update ids set n=n2;
end $$;

-- The article changes in between: accepting is refused and nothing is lost.
update public.chapter_intro_articles set body='In the very beginning',body_doc=pg_temp.doc('In the very beginning') from ids where chapter_intro_articles.id=a;
do $$ declare s text;x bigint;begin
 if not (pg_temp.look()->'waiting'->0->>'outdated')::boolean then raise exception 'not marked as outdated';end if;
 s:=pg_temp.seen();
 begin perform pg_temp.settle((select n from ids),'accept',s);raise exception 'overwrote a newer edit';exception when serialization_failure then null;end;
 if jsonb_array_length(pg_temp.look()->'waiting')<>1 then raise exception 'a refused accept lost the suggestion';end if;
 -- Accepting applies exactly the wording, resolves the note, and settles once.
 perform pg_temp.act(3);x:=pg_temp.suggest('When God began בְּרֵאשִׁית',s,null,'Beginnings');
 perform pg_temp.act(2);perform pg_temp.settle(x,'accept',s);
 if not exists(select 1 from public.chapter_intro_articles,ids where id=a and title='Beginnings' and body='When God began בְּרֵאשִׁית' and body_doc=pg_temp.doc('When God began בְּרֵאשִׁית')) then raise exception 'not applied';end if;
 if not exists(select 1 from public.chapter_intro_notes where id=x and resolved_at is not null) or jsonb_array_length(pg_temp.look()->'waiting')<>0 then raise exception 'not settled';end if;
 begin perform pg_temp.settle(x,'decline');raise exception 'decided twice';exception when object_not_in_prerequisite_state then null;end;
 -- Reopening the note afterwards does not bring the suggestion back.
 perform pg_temp.act(1);update public.chapter_intro_notes set resolved_at=null where id=x;
 perform pg_temp.act(3);begin perform pg_temp.settle(x,'withdraw');raise exception 'withdrew an accepted suggestion';exception when object_not_in_prerequisite_state then null;end;
 -- A note resolved by hand ends its suggestion, and a new one can still be sent.
 x:=pg_temp.suggest('Resolved by hand',pg_temp.seen());s:=pg_temp.seen();
 perform pg_temp.act(1);update public.chapter_intro_notes set resolved_at=now() where id=x;
 if jsonb_array_length(pg_temp.look()->'waiting')<>0 then raise exception 'resolved suggestion remained';end if;
 begin perform pg_temp.settle(x,'accept',s);raise exception 'accepted a resolved suggestion';exception when object_not_in_prerequisite_state then null;end;
 -- Declining and withdrawing leave the article alone.
 perform pg_temp.act(3);x:=pg_temp.suggest('Another idea',s);
 perform pg_temp.act(2);perform pg_temp.settle(x,'decline');
 perform pg_temp.act(3);x:=pg_temp.suggest('One more',s);perform pg_temp.settle(x,'withdraw');
 if not exists(select 1 from public.chapter_intro_notes where id=x and resolved_at is not null) or jsonb_array_length(pg_temp.look()->'waiting')<>0 or pg_temp.seen()<>s then raise exception 'decline or withdraw changed something';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.project_revisions r,ids where r.entity_id=a and r.kind='article' and r.content->>'body'='In the very beginning') then raise exception 'the replaced wording was not kept';end if;
 if exists(select 1 from private.article_suggestions) then raise exception 'settled wording kept';end if;
 if not (select relrowsecurity from pg_class where oid='private.article_suggestions'::regclass) then raise exception 'private suggestion RLS disabled';end if;
 if has_table_privilege('authenticated','private.article_suggestions','select') or has_function_privilege('anon','public.article_suggestions(bigint,bigint)','execute')
  or has_function_privilege('service_role','public.settle_article_suggestion(bigint,bigint,bigint,text,text)','execute') or has_function_privilege('authenticated','private.close_article_suggestion(bigint)','execute')
  or has_function_privilege('authenticated','private.article_wording(bigint)','execute') then raise exception 'privileges too wide';end if;
end $$;
rollback;
