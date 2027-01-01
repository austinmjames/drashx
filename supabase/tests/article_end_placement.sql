-- #220: articles at the beginning or the end, ordered within each, and carried by the backup column list.
begin;
insert into auth.users(id) values('87aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('87bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),('87cccccc-cccc-4ccc-cccc-cccccccccccc');
insert into public.projects(slug,title,owner_id) values('article-end-fixture','Article end','87aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
insert into public.project_members(project_id,user_id,role,access_level)
select id,'87bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer','reply_only' from public.projects where slug='article-end-fixture';
insert into public.chapter_intro_articles(project_id,scope,title,body,position)
select p.id,'project',v.title,'Text',v.n from public.projects p,(values('A',0),('B',1),('C',2),('D',3)) v(title,n) where p.slug='article-end-fixture';
-- A backup made before the column existed restores an empty value: the beginning.
update public.chapter_intro_articles set at_end=null where title='D' and project_id=(select id from public.projects where slug='article-end-fixture');
create function pg_temp.a(t text) returns bigint language sql security definer as $$ select a.id from public.chapter_intro_articles a join public.projects p on p.id=a.project_id where p.slug='article-end-fixture' and a.title=t $$;
create function pg_temp.shown(e boolean) returns text language sql security definer as $$ select string_agg(a.title,'' order by a.position,a.id) from public.chapter_intro_articles a join public.projects p on p.id=a.project_id where p.slug='article-end-fixture' and coalesce(a.at_end,false)=e $$;
set local role authenticated;
-- People who may only reply, and people outside the project, cannot place articles.
select set_config('request.jwt.claim.sub','87bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ begin
 if public.place_intro_article(pg_temp.a('A'),true) is distinct from false then raise exception 'Reply-only member placed an article';end if;
 update public.chapter_intro_articles set at_end=true where id=pg_temp.a('A');
 if found then raise exception 'Reply-only member directly placed an article';end if;
end $$;
select set_config('request.jwt.claim.sub','87cccccc-cccc-4ccc-cccc-cccccccccccc',true);
do $$ begin
 if public.place_intro_article(pg_temp.a('A'),true) is distinct from false then raise exception 'Outsider placed an article';end if;
 update public.chapter_intro_articles set at_end=true where id=pg_temp.a('A');
 if found then raise exception 'Outsider directly placed an article';end if;
end $$;
select set_config('request.jwt.claim.sub','87aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ begin
 if pg_temp.shown(false) is distinct from 'ABCD' or pg_temp.shown(true) is not null then raise exception 'Saved articles did not stay at the beginning';end if;
 if public.place_intro_article(pg_temp.a('A'),null) is distinct from false then raise exception 'An empty place was accepted';end if;
 if not public.place_intro_article(pg_temp.a('C'),true) or not public.place_intro_article(pg_temp.a('A'),true) then raise exception 'Owner could not place articles';end if;
 if pg_temp.shown(false) is distinct from 'BD' or pg_temp.shown(true) is distinct from 'CA' then raise exception 'Wrong order after placing: % %',pg_temp.shown(false),pg_temp.shown(true);end if;
 -- Repeating it changes nothing.
 if not public.place_intro_article(pg_temp.a('C'),true) or pg_temp.shown(true) is distinct from 'CA' then raise exception 'Repeat changed the order';end if;
 perform public.move_intro_article(pg_temp.a('A'),-1,null);
 if pg_temp.shown(true) is distinct from 'AC' or pg_temp.shown(false) is distinct from 'BD' then raise exception 'Move up at the end failed';end if;
 -- Moves stop at the edge of the group.
 perform public.move_intro_article(pg_temp.a('A'),-1,null);perform public.move_intro_article(pg_temp.a('D'),1,null);
 if pg_temp.shown(true) is distinct from 'AC' or pg_temp.shown(false) is distinct from 'BD' then raise exception 'A move crossed groups';end if;
 perform public.move_intro_article(pg_temp.a('D'),-1,null);
 if not public.place_intro_article(pg_temp.a('A'),false) or pg_temp.shown(false) is distinct from 'DBA' or pg_temp.shown(true) is distinct from 'C' then raise exception 'Return to the beginning failed';end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.place_intro_article(bigint,boolean)','execute') then raise exception 'Visitors may place articles';end if;
 if (select count(*) from private.project_backup_spec() where relation_name='chapter_intro_articles' and fields like '%,at_end,%')<>1 then raise exception 'Backup leaves out placement';end if;
 if has_function_privilege('authenticated','private.project_backup_spec()','execute') then raise exception 'Backup list became callable';end if;
end $$;
rollback;
