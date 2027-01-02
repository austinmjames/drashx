-- Suggested edits to translations (#154): who can suggest, see, accept, decline and withdraw, and what the verse keeps.
begin;
insert into auth.users(id,email,email_confirmed_at) select ('15420000-0000-4000-8000-00000000000'||n)::uuid,'suggest-translation-'||n||'@example.invalid',now() from generate_series(1,6) n;
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '15420000-%';
-- 1 owner, 2 editor, 3 replies only, 4 reads only, 5 outside the project, 6 another reply-only member
insert into public.projects(slug,title,owner_id) values('suggest-translation-fixture','Suggestions','15420000-0000-4000-8000-000000000001');
create temp table ids as select (select id from public.projects where slug='suggest-translation-fixture') p,x.* from
 (select v.id v,c.id c,b.slug book,c.number chapter,b.work_id work from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
  where w.slug='tanakh' order by v.id limit 1) x;
grant all on ids to authenticated;
insert into public.project_members(project_id,user_id,role,access_level) select p,u::uuid,member_role,l from ids,(values
 ('15420000-0000-4000-8000-000000000002','editor','full_editor'),('15420000-0000-4000-8000-000000000003','viewer','reply_only'),
 ('15420000-0000-4000-8000-000000000004','viewer','read_only'),('15420000-0000-4000-8000-000000000006','viewer','reply_only')) x(u,member_role,l);
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub','15420000-0000-4000-8000-00000000000'||n,true) $$;
create function pg_temp.base(body text default null,notes jsonb default '[]') returns jsonb language sql as $$ select jsonb_build_object('edition','standard','body',body,'notes',notes) $$;
create function pg_temp.look() returns jsonb language sql as $$ select public.translation_suggestions(p,c) from ids $$;
create function pg_temp.suggest(body text,base jsonb,reason text default null,notes jsonb default '[]') returns bigint language sql as $$ select public.suggest_translation_edit(p,v,base,reason,body,notes) from ids $$;
create function pg_temp.settle(s bigint,choice text,named bigint default null) returns bigint language sql as $$ select public.settle_translation_suggestion(p,s,choice,named) from ids $$;
create function pg_temp.text_now() returns text language sql as $$ select t.body from public.project_verse_translations t,ids where t.project_id=p and t.verse_id=v and t.is_edited $$;
create function pg_temp.save(body text,was text,notes jsonb default '[]',old_notes jsonb default '[]') returns void language sql as $$
 select public.studio_save_translation_checked(p,book,chapter,v,body,notes,'standard',(select updated_at from public.project_verse_translations t where t.project_id=p and t.verse_id=v),old_notes) from ids $$;

-- Off by default.
update private.project_tool_controls set enabled=false;update private.named_translation_controls set enabled=false;
set local role authenticated;
do $$ begin perform pg_temp.act(3);
 if pg_temp.look() is not null then raise exception 'on by default';end if;
 begin perform pg_temp.suggest('x',pg_temp.base());raise exception 'suggested while off';exception when insufficient_privilege then null;end;
 begin perform pg_temp.settle(1,'withdraw');raise exception 'settled while off';exception when insufficient_privilege then null;end;
end $$;
reset role;update private.project_tool_controls set enabled=true;
set local role authenticated;

do $$ declare s bigint;s2 bigint;w jsonb;begin
 -- Readers, outsiders and people who can edit directly cannot suggest.
 perform pg_temp.act(4);begin perform pg_temp.suggest('x',pg_temp.base());raise exception 'reader suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(5);if pg_temp.look() is not null then raise exception 'outsider reads suggestions';end if;
 begin perform pg_temp.suggest('x',pg_temp.base());raise exception 'outsider suggested';exception when insufficient_privilege then null;end;
 perform pg_temp.act(2);begin perform pg_temp.suggest('x',pg_temp.base());raise exception 'editor suggested';exception when insufficient_privilege then null;end;
 -- Bad shapes and a stale copy.
 perform pg_temp.act(3);
 begin perform pg_temp.suggest('x',pg_temp.base('not what is there'));raise exception 'stale copy accepted';exception when serialization_failure then null;end;
 begin perform pg_temp.suggest('x',null);raise exception 'missing base accepted';exception when serialization_failure then null;end;
 begin perform pg_temp.suggest(' ',pg_temp.base());raise exception 'empty text accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',pg_temp.base(),repeat('r',1001));raise exception 'long reason accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',pg_temp.base(),null,'[{"sort_order":1,"body":"a"},{"sort_order":1,"body":"b"}]');raise exception 'repeated footnote accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.suggest('x',pg_temp.base(),null,'{}');raise exception 'footnotes of the wrong shape accepted';exception when invalid_parameter_value then null;end;
 if pg_temp.look()<>'[]'::jsonb then raise exception 'a refused suggestion was kept';end if;
 -- One waiting suggestion each; a second replaces it under a new number. The verse does not move.
 s:=pg_temp.suggest('First try',pg_temp.base());s2:=pg_temp.suggest('When God began{{fn:2}}',pg_temp.base(),'Closer to בְּרֵאשִׁית','[{"sort_order":2,"body":" A note "}]');
 w:=pg_temp.look();if s=s2 or jsonb_array_length(w)<>1 or (w->0->>'id')::bigint<>s2 or w->0->>'reason'<>'Closer to בְּרֵאשִׁית' or w->0->'notes'<>'[{"sort_order":2,"body":"A note"}]' then raise exception 'own suggestion wrong: %',w;end if;
 if pg_temp.text_now() is not null then raise exception 'the translation changed by itself';end if;
 begin perform pg_temp.settle(s2,'accept');raise exception 'suggester accepted it';exception when insufficient_privilege then null;end;
 -- Others: readers and fellow repliers see none of it, editors do.
 perform pg_temp.act(4);if pg_temp.look()<>'[]'::jsonb then raise exception 'reader sees the wording';end if;
 perform pg_temp.act(6);if pg_temp.look()<>'[]'::jsonb then raise exception 'another member sees the wording';end if;
 begin perform pg_temp.settle(s2,'withdraw');raise exception 'withdrew another suggestion';exception when object_not_in_prerequisite_state then null;end;
 perform pg_temp.act(2);if jsonb_array_length(pg_temp.look())<>1 then raise exception 'editor cannot see it';end if;
 begin perform pg_temp.settle(s2,'withdraw');raise exception 'editor withdrew it';exception when object_not_in_prerequisite_state then null;end;
 begin perform pg_temp.settle(s,'accept');raise exception 'accepted the replaced suggestion';exception when object_not_in_prerequisite_state then null;end;
 begin perform pg_temp.settle(s2,'maybe');raise exception 'unknown choice accepted';exception when invalid_parameter_value then null;end;
 begin perform public.settle_translation_suggestion((select p+1 from ids),s2,'accept');raise exception 'settled through another project';exception when insufficient_privilege then null;end;
 -- The first edit of a verse: accepting applies exactly the wording and its footnotes, once.
 perform pg_temp.settle(s2,'accept');
 if pg_temp.text_now()<>'When God began{{fn:2}}' or (select array_agg(n.sort_order||n.body) from public.project_verse_translation_footnotes n,ids where n.project_id=p and n.verse_id=v) is distinct from array['2A note'] then raise exception 'not applied';end if;
 if pg_temp.look()<>'[]'::jsonb then raise exception 'not settled';end if;
 begin perform pg_temp.settle(s2,'decline');raise exception 'decided twice';exception when object_not_in_prerequisite_state then null;end;
 -- An unchanged copy is refused. The translation changing in between blocks accepting, and the suggestion survives.
 perform pg_temp.act(3);
 begin perform pg_temp.suggest('When God began{{fn:2}}',pg_temp.base('When God began{{fn:2}}','[{"sort_order":2,"body":"A note"}]'),null,'[{"sort_order":2,"body":"A note"}]');raise exception 'unchanged wording accepted';exception when invalid_parameter_value then null;end;
 s:=pg_temp.suggest('Mine',pg_temp.base('When God began{{fn:2}}','[{"sort_order":2,"body":"A note"}]'));
 perform pg_temp.act(2);perform pg_temp.save('A newer edit','','[]','[{"sort_order":2,"body":"A note"}]');
 begin perform pg_temp.settle(s,'accept');raise exception 'overwrote a newer edit';exception when serialization_failure then null;end;
 if pg_temp.text_now()<>'A newer edit' or jsonb_array_length(pg_temp.look())<>1 then raise exception 'a refused accept changed something';end if;
 -- Declining and withdrawing leave the translation alone.
 perform pg_temp.settle(s,'decline');
 perform pg_temp.act(3);s:=pg_temp.suggest('One more',pg_temp.base('A newer edit'));perform pg_temp.settle(s,'withdraw');
 if pg_temp.look()<>'[]'::jsonb or pg_temp.text_now()<>'A newer edit' then raise exception 'decline or withdraw changed something';end if;
 s:=pg_temp.suggest('Accepted over an edit',pg_temp.base('A newer edit'));
 perform pg_temp.act(2);perform pg_temp.settle(s,'accept');if pg_temp.text_now()<>'Accepted over an edit' then raise exception 'second accept failed';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.project_revisions r,ids where r.project_id=p and r.kind='translation' and r.entity_id=v and r.content->>'body'='A newer edit') then raise exception 'the replaced wording was not kept';end if;
end $$;

-- With named translations on, accepting needs the translation's own name to be settled first, and nothing is lost when it is not.
update private.named_translation_controls set enabled=true;
set local role authenticated;
do $$ declare s bigint;named bigint;begin
 perform pg_temp.act(3);s:=pg_temp.suggest('Named wording',pg_temp.base('Accepted over an edit'));
 perform pg_temp.act(2);
 begin perform pg_temp.settle(s,'accept');raise exception 'accepted into an unnamed translation';exception when invalid_parameter_value then null;end;
 if jsonb_array_length(pg_temp.look())<>1 or pg_temp.text_now()<>'Accepted over an edit' then raise exception 'a refused accept lost the suggestion';end if;
 select public.studio_save_named_translation_checked(p,work,null,'Our translation',book,chapter,v,'Accepted over an edit','[]','standard',(select updated_at from public.project_verse_translations t where t.project_id=p and t.verse_id=v),'[]') into named from ids;
 begin perform pg_temp.settle(s,'accept',named+1);raise exception 'accepted into another translation';exception when serialization_failure then null;end;
 perform pg_temp.settle(s,'accept',named);if pg_temp.text_now()<>'Named wording' then raise exception 'named accept failed';end if;
end $$;
reset role;
do $$ begin
 if exists(select 1 from private.translation_suggestions) then raise exception 'settled wording kept';end if;
 if not (select relrowsecurity from pg_class where oid='private.translation_suggestions'::regclass) then raise exception 'private suggestion RLS disabled';end if;
 if has_table_privilege('authenticated','private.translation_suggestions','select') or has_function_privilege('anon','public.translation_suggestions(bigint,bigint)','execute')
  or has_function_privilege('service_role','public.settle_translation_suggestion(bigint,bigint,text,bigint)','execute') or has_function_privilege('authenticated','private.translation_wording(bigint,bigint)','execute') then raise exception 'privileges too wide';end if;
end $$;
rollback;
