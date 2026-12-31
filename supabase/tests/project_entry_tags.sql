-- #262: who can read, change and find project tags, and what deleting does to them.
-- rls_smoke.sql seeds a canonical Gen.1.1 verse before this suite.
begin;
insert into auth.users(id) values
 ('262aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('262bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('262ccccc-cccc-4ccc-accc-cccccccccccc'),('262ddddd-dddd-4ddd-addd-dddddddddddd');
insert into public.projects(slug,title,owner_id) values
 ('tags-own','Tags fixture','262aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('tags-other','Other fixture','262ccccc-cccc-4ccc-accc-cccccccccccc');
insert into public.project_members(project_id,user_id,role)
 select id,'262bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer' from public.projects where slug='tags-own';
insert into public.commentaries(project_id,verse_id,author_id,title,body,sort_order)
 select p.id,v.id,p.owner_id,'Light',p.slug||' text',0 from public.projects p cross join public.verses v
 where p.slug in ('tags-own','tags-other') and v.osis_id='Gen.1.1';
insert into public.chapter_intro_articles(project_id,scope,title,body,position)
 select id,'project','On creation','Article text',0 from public.projects where slug='tags-own';
create temp table t262 as select
 (select id from public.projects where slug='tags-own') as project,
 (select id from public.commentaries where body='tags-own text') as note,
 (select id from public.commentaries where body='tags-other text') as other_note,
 (select a.id from public.chapter_intro_articles a join public.projects p on p.id=a.project_id where p.slug='tags-own') as article;
grant select on t262 to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','262aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
select public.set_project_entry_tags('commentary',note,array[' Creation ','creation','אור','',null,'50%_off']) from t262;
select public.set_project_entry_tags('article',article,array['Creation story']) from t262;
do $$ declare t record; begin
 select * into t from t262;
 if (select array_agg(tag order by tag collate "C") from public.project_entry_tags where commentary_id=t.note) is distinct from array['50%_off','Creation','אור'] then raise exception 'Tags were not trimmed and de-duplicated';end if;
 if (select array_agg(kind||':'||tag) from public.search_project_tags('tags-own','CREATION')) is distinct from array['commentary:Creation','article:Creation story'] then raise exception 'Tag search missed an entry or its order';end if;
 if not exists(select from public.search_project_tags('tags-own','אור') where entry_id=t.note and book='genesis' and chapter=1 and verse=1 and label='Light') then raise exception 'Hebrew tag missing';end if;
 if (select count(*) from public.search_project_tags('tags-own','%_'))<>1 or exists(select from public.search_project_tags('tags-own','__')) then raise exception 'A wildcard was not literal';end if;
 if exists(select from public.search_project_writing('tags-own','Creation story')) then raise exception 'A tag reached the text search';end if;
 -- Replacing keeps only the new set. An empty set clears it.
 perform public.set_project_entry_tags('commentary',t.note,array['Creation']);
 if (select count(*) from public.project_entry_tags where commentary_id=t.note)<>1 then raise exception 'Replacing left an old tag';end if;
 begin perform public.set_project_entry_tags('commentary',t.other_note,array['x']);raise exception 'Tagged another project';exception when insufficient_privilege then null;end;
 begin perform public.set_project_entry_tags('commentary',t.note,array(select 'n'||g from generate_series(1,21) g));raise exception 'Accepted 21 tags';exception when invalid_parameter_value then null;end;
 begin perform public.set_project_entry_tags('commentary',t.note,array[repeat('a',41)]);raise exception 'Accepted a long tag';exception when check_violation then null;end;
 begin insert into public.project_entry_tags(project_id,commentary_id,tag) values(t.project,t.note,'direct');raise exception 'Direct write allowed';exception when insufficient_privilege then null;end;
end $$;

select set_config('request.jwt.claim.sub','262bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare t record; begin
 select * into t from t262;
 if (select count(*) from public.project_entry_tags)<>2 or (select count(*) from public.search_project_tags('tags-own','creation'))<>2 then raise exception 'A project reader could not find tags';end if;
 begin perform public.set_project_entry_tags('commentary',t.note,'{}');raise exception 'Viewer changed commentary tags';exception when insufficient_privilege then null;end;
 begin perform public.set_project_entry_tags('article',t.article,'{}');raise exception 'Viewer changed article tags';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','262ddddd-dddd-4ddd-addd-dddddddddddd',true);
do $$ begin
 if exists(select from public.project_entry_tags) or exists(select from public.search_project_tags('tags-own','creation')) then raise exception 'A nonmember saw tags';end if;
end $$;

-- Deleting the entry deletes its tags and nothing else.
select set_config('request.jwt.claim.sub','262aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
delete from public.commentaries where id=(select note from t262);
do $$ begin
 if (select count(*) from public.project_entry_tags)<>1 then raise exception 'Deleting an entry left its tags or removed others';end if;
end $$;
reset role;
do $$ begin
 if has_table_privilege('anon','public.project_entry_tags','select') or has_function_privilege('anon','public.search_project_tags(text,text)','execute')
  or has_function_privilege('anon','public.set_project_entry_tags(text,bigint,text[])','execute') then raise exception 'Anonymous access to tags';end if;
 if (select prosecdef from pg_proc where oid='public.search_project_tags(text,text)'::regprocedure) then raise exception 'Search bypasses row security';end if;
end $$;
rollback;
