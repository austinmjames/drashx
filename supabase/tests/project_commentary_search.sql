-- Independent Unicode and authorization regression for project commentary search.
-- rls_smoke.sql seeds a canonical Gen.1.1 verse before this suite.
begin;
insert into auth.users(id) values
 ('169aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('169bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('169ccccc-cccc-4ccc-accc-cccccccccccc');
insert into public.projects(slug,title,owner_id) values
 ('commentary-search-own','Search fixture','169aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('commentary-search-other','Other fixture','169ccccc-cccc-4ccc-accc-cccccccccccc');
insert into public.project_members(project_id,user_id,role)
 select id,'169bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer' from public.projects where slug='commentary-search-own';
insert into public.commentaries(project_id,verse_id,author_id,title,body,sort_order)
 select p.id,v.id,p.owner_id,'בְּרֵאשִׁית λόγος','Fixture private text %_ appears here',0
 from public.projects p cross join public.verses v
 where p.slug in ('commentary-search-own','commentary-search-other') and v.osis_id='Gen.1.1';
set local role authenticated;
select set_config('request.jwt.claim.sub','169aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ begin
 if (select count(*) from public.search_project_writing('commentary-search-own','בְּרֵאשִׁית','commentary'))<>1 then raise exception 'Owner Hebrew match missing';end if;
 if (select count(*) from public.search_project_writing('commentary-search-own','λόγος','commentary'))<>1 then raise exception 'Owner Greek match missing';end if;
 if not exists(select from public.search_project_writing('commentary-search-own','Fixture private text','commentary') where kind='commentary' and book='genesis' and chapter=1 and verse=1 and label='בְּרֵאשִׁית λόγος') then raise exception 'Body result lost exact Unicode title or anchor';end if;
 if (select count(*) from public.search_project_writing('commentary-search-own','%_','commentary'))<>1 then raise exception 'Literal wildcard text missing';end if;
 if exists(select from public.search_project_writing('commentary-search-own','_000','commentary')) then raise exception 'Wildcard escaped literal comparison';end if;
 if exists(select from public.search_project_writing('commentary-search-own','λόγος','article')) then raise exception 'Wrong type returned';end if;
 if exists(select from public.search_project_writing('commentary-search-other','λόγος','commentary')) then raise exception 'Owner saw another private project';end if;
end $$;
select set_config('request.jwt.claim.sub','169bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ begin
 if (select count(*) from public.search_project_writing('commentary-search-own','λόγος','commentary'))<>1 then raise exception 'Viewer authorized search denied';end if;
 if exists(select from public.search_project_writing('commentary-search-other','λόγος','commentary')) then raise exception 'Viewer tenant leak';end if;
end $$;
select set_config('request.jwt.claim.sub','169ccccc-cccc-4ccc-accc-cccccccccccc',true);
do $$ begin
 if exists(select from public.search_project_writing('commentary-search-own','λόγος','commentary')) then raise exception 'Nonmember search leak';end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.search_project_writing(text,text,text)','execute') then raise exception 'Anonymous project search allowed';end if;
 if (select prosecdef from pg_proc where oid='public.search_project_writing(text,text,text)'::regprocedure) then raise exception 'Search bypasses invoker RLS';end if;
end $$;
rollback;
