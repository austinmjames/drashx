-- Suggested edits to commentary (#154): who can suggest, see, accept and decline, and what the note keeps.
begin;
insert into auth.users(id,email,email_confirmed_at) select ('15400000-0000-4000-8000-00000000000'||n)::uuid,'suggest-'||n||'@example.invalid',now() from generate_series(1,5) n;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '15400000-%';
-- 1 owner, 2 note author (editor), 3 replies only, 4 reads only, 5 outside the project
insert into public.projects(slug,title,owner_id) values('suggest-fixture','Suggestions','15400000-0000-4000-8000-000000000001');
create temp table ids as select (select id from public.projects where slug='suggest-fixture') p,(select min(id) from public.verses) v,null::bigint c,null::bigint r;
grant all on ids to authenticated;
insert into public.project_members(project_id,user_id,role,access_level) select p,u::uuid,member_role,a from ids,(values
 ('15400000-0000-4000-8000-000000000002','editor','full_editor'),('15400000-0000-4000-8000-000000000003','viewer','reply_only'),('15400000-0000-4000-8000-000000000004','viewer','read_only')) x(u,member_role,a);
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body,body_doc) select p,v,'15400000-0000-4000-8000-000000000002',0,'note','Opening','In the beginning בְּרֵאשִׁית',
 '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"In the beginning בְּרֵאשִׁית"}]}]}' from ids;
update ids set c=(select id from public.commentaries where project_id=p);
insert into public.commentary_footnotes(commentary_id,sort_order,body) select c,1,'Old footnote' from ids;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub','15400000-0000-4000-8000-00000000000'||n,true) $$;
create function pg_temp.seen() returns text language sql as $$ select public.read_commentary_for_suggestion(p,c)->>'seen' from ids $$;
create function pg_temp.suggest(body text,seen text,reason text default null,notes jsonb default '[]',style text default 'note') returns bigint language sql as $$
 select public.suggest_commentary_edit(p,c,seen,reason,style,'Opening',body,jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',body))))),null,notes) from ids $$;
create function pg_temp.waiting() returns jsonb language sql as $$ select public.commentary_suggestions(p,(select chapter_id from public.verses where id=v)) from ids $$;

-- Off by default.
update private.project_tool_controls set enabled=false;
set local role authenticated;
do $$ begin perform pg_temp.act(3);
 if pg_temp.seen() is not null or pg_temp.waiting() is not null or public.withdraw_commentary_suggestion((select p from ids),(select c from ids),1) then raise exception 'on by default';end if;
 begin perform pg_temp.suggest('x','x');raise exception 'suggested while off';exception when insufficient_privilege then null;end;
end $$;
reset role;update private.project_tool_controls set enabled=true;
do $$ begin if exists(select 1 from public.project_commentary_discussions d,ids where d.commentary_id=c) then raise exception 'a refused suggestion left a reply';end if;end $$;
set local role authenticated;

do $$ declare s text;r bigint;r2 bigint;ordinary bigint;w jsonb;begin
 -- Readers, outsiders and the author cannot suggest.
 perform pg_temp.act(4);if pg_temp.seen() is not null then raise exception 'reader can suggest';end if;
 perform pg_temp.act(3);s:=pg_temp.seen();if s is null then raise exception 'reply member cannot suggest';end if;
 perform pg_temp.act(4);begin perform pg_temp.suggest('x',s);raise exception 'reader suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(5);begin perform pg_temp.suggest('x',s);raise exception 'outsider suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(2);begin perform pg_temp.suggest('x',s);raise exception 'author suggested on their own note';exception when insufficient_privilege then null;end;
 -- Bad shapes, a stale copy and no change.
 perform pg_temp.act(3);
 begin perform pg_temp.suggest('x','nope');raise exception 'stale copy accepted';exception when serialization_failure then null;end;
 begin perform pg_temp.suggest(' ',s);raise exception 'empty body accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',s,null,'[{"sort_order":1,"body":"a"},{"sort_order":1,"body":"b"}]');raise exception 'repeated footnote accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',s,null,'[]','poem');raise exception 'unknown style accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('In the beginning בְּרֵאשִׁית',s,null,'[{"sort_order":1,"body":"Old footnote"}]');raise exception 'unchanged wording accepted';exception when invalid_parameter_value then null;end;
 -- The withdrawal operation cannot target an ordinary reply.
 insert into public.project_commentary_discussions(commentary_id,author_id,body) select c,auth.uid(),'Ordinary reply survives' from ids returning id into ordinary;
 if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),ordinary) or not exists(select 1 from public.project_commentary_discussions where id=ordinary) then raise exception 'ordinary reply withdrawn';end if;
 delete from public.project_commentary_discussions where id=ordinary;
 -- One waiting suggestion each; a second replaces it. The note does not move.
 r:=pg_temp.suggest('First try',s);r2:=pg_temp.suggest('When God began בְּרֵאשִׁית',s,'Closer to the Hebrew','[{"sort_order":2,"body":"New footnote"}]');
 if exists(select 1 from public.project_commentary_discussions where id=r) or not exists(select 1 from public.project_commentary_discussions where id=r2 and body='Closer to the Hebrew') then raise exception 'replacement failed';end if;
 if (select body from public.commentaries,ids where id=c)<>'In the beginning בְּרֵאשִׁית' then raise exception 'the note changed by itself';end if;
 w:=pg_temp.waiting();if jsonb_array_length(w)<>1 or (w->0->>'canDecide')::boolean or (w->0->>'outdated')::boolean or w->0->'content'->>'body'<>'When God began בְּרֵאשִׁית' then raise exception 'own suggestion wrong: %',w;end if;
 begin perform public.decide_commentary_suggestion(r2,true,s);raise exception 'suggester accepted it';exception when insufficient_privilege then null;end;
 -- Others: a reader sees none of it, the author and owner do.
 perform pg_temp.act(4);if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),r2) then raise exception 'reader withdrew another suggestion';end if;if jsonb_array_length(pg_temp.waiting())<>0 then raise exception 'reader sees the wording';end if;
 perform pg_temp.act(5);if coalesce(jsonb_array_length(pg_temp.waiting()),0)<>0 then raise exception 'outsider sees the wording';end if;
 perform pg_temp.act(1);if not (pg_temp.waiting()->0->>'canDecide')::boolean then raise exception 'owner cannot decide';end if;
 perform pg_temp.act(2);if not (pg_temp.waiting()->0->>'canDecide')::boolean then raise exception 'author cannot decide';end if;
 begin perform public.decide_commentary_suggestion(r2,true,'nope');raise exception 'accepted without seeing the note';exception when serialization_failure then null;end;
 begin perform private.keep_commentary_suggestion(r2,s,'{}');raise exception 'attached wording to another person’s reply';exception when insufficient_privilege then null;end;
 update ids set r=r2;
end $$;

-- The note changes in between: accepting is refused and nothing is lost.
update public.commentaries set body='In the very beginning' from ids where commentaries.id=c;
do $$ declare s text;begin
 if not (pg_temp.waiting()->0->>'outdated')::boolean then raise exception 'not marked as outdated';end if;
 s:=pg_temp.waiting()->0->>'seen';
 begin perform public.decide_commentary_suggestion((select r from ids),true,s);raise exception 'overwrote a newer edit';exception when serialization_failure then null;end;
end $$;
do $$ declare s text;x bigint;begin
 perform pg_temp.act(3);s:=pg_temp.seen();x:=pg_temp.suggest('When God began בְּרֵאשִׁית',s,null,'[{"sort_order":2,"body":"New footnote"}]');
 perform pg_temp.act(2);perform public.decide_commentary_suggestion(x,true,s);
 if not exists(select 1 from public.commentaries,ids where id=c and body='When God began בְּרֵאשִׁית' and author_id='15400000-0000-4000-8000-000000000002' and body_doc->'content'->0->'content'->0->>'text'='When God began בְּרֵאשִׁית') then raise exception 'not applied';end if;
 if (select array_agg(sort_order||f.body) from public.commentary_footnotes f,ids where commentary_id=c) is distinct from array['2New footnote'] then raise exception 'footnotes wrong';end if;
 if not exists(select 1 from public.project_commentary_discussions where id=x and resolved_at is not null) or jsonb_array_length(pg_temp.waiting())<>0 then raise exception 'not settled';end if;
 begin perform public.decide_commentary_suggestion(x,false);raise exception 'decided twice';exception when object_not_in_prerequisite_state then null;end;
 -- Even reopening the ordinary discussion cannot make already accepted wording withdrawable.
 update public.project_commentary_discussions set resolved_at=null where id=x;
 perform pg_temp.act(3);
 if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),x) then raise exception 'accepted proposal withdrawn after reopen';end if;
 if not exists(select 1 from public.project_commentary_discussions where id=x) then raise exception 'accepted proposal erased';end if;
 perform pg_temp.act(2);update public.project_commentary_discussions set resolved_at=now() where id=x;

 -- A suggestion manually resolved through the ordinary reply controls is no longer actionable from a stale tab.
 perform pg_temp.act(3);s:=pg_temp.seen();x:=pg_temp.suggest('Resolved proposal must not apply',s);
 perform pg_temp.act(2);update public.project_commentary_discussions set resolved_at=now() where id=x;
 if jsonb_array_length(pg_temp.waiting())<>0 then raise exception 'resolved proposal remained actionable';end if;
 begin perform public.decide_commentary_suggestion(x,true,s);raise exception 'accepted a resolved suggestion';exception when object_not_in_prerequisite_state then null;end;
 if (select body from public.commentaries,ids where id=c)<>'When God began בְּרֵאשִׁית' then raise exception 'resolved suggestion changed the note';end if;
 perform pg_temp.act(3);
 if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),x) then raise exception 'resolved suggestion withdrawn';end if;
 begin perform pg_temp.suggest('Replace a resolved proposal',pg_temp.seen());raise exception 'resolved proposal replaced';exception when object_not_in_prerequisite_state then null;end;
 if not exists(select 1 from public.project_commentary_discussions where id=x and resolved_at is not null) then raise exception 'resolved proposal erased';end if;
 delete from public.project_commentary_discussions where id=x;
 -- Declining leaves the note alone; deleting the reply withdraws the suggestion.
 perform pg_temp.act(3);x:=pg_temp.suggest('Another idea',pg_temp.seen());
 perform pg_temp.act(1);perform public.decide_commentary_suggestion(x,false);
 perform pg_temp.act(3);
 if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),x) then raise exception 'declined suggestion withdrawn';end if;
 x:=pg_temp.suggest('One more',pg_temp.seen());
 if public.withdraw_commentary_suggestion((select p+1 from ids),(select c from ids),x) or public.withdraw_commentary_suggestion((select p from ids),(select c+1 from ids),x) then raise exception 'cross-project or cross-entry withdrawal';end if;
 perform pg_temp.act(1);if public.withdraw_commentary_suggestion((select p from ids),(select c from ids),x) then raise exception 'owner withdrew another member suggestion';end if;
 perform pg_temp.act(3);if not public.withdraw_commentary_suggestion((select p from ids),(select c from ids),x) then raise exception 'waiting suggestion not withdrawn';end if;
 if jsonb_array_length(pg_temp.waiting())<>0 or (select body from public.commentaries,ids where id=c)<>'When God began בְּרֵאשִׁית' then raise exception 'decline or withdraw changed something';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.project_revisions r,ids where r.entity_id=c and r.kind='commentary' and r.content->>'body'='In the very beginning' and r.content->'notes'->0->>'body'='Old footnote') then raise exception 'the replaced wording was not kept';end if;
 if (select count(*) from private.commentary_suggestions s,ids where s.commentary_id=c)<>2 then raise exception 'wrong suggestions kept';end if;
 if not (select relrowsecurity from pg_class where oid='private.commentary_suggestions'::regclass) then raise exception 'private suggestion RLS disabled';end if;
 if has_table_privilege('authenticated','private.commentary_suggestions','select') or has_function_privilege('anon','public.commentary_suggestions(bigint,bigint)','execute') or has_function_privilege('anon','public.withdraw_commentary_suggestion(bigint,bigint,bigint)','execute') or has_function_privilege('service_role','public.withdraw_commentary_suggestion(bigint,bigint,bigint)','execute') or has_function_privilege('authenticated','private.commentary_wording(bigint)','execute') then raise exception 'privileges too wide';end if;
end $$;
rollback;
