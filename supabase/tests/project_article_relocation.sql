begin;
insert into auth.users(id) values
 ('86aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('86bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('86cccccc-cccc-4ccc-cccc-cccccccccccc');
insert into public.projects(slug,title,owner_id) values
 ('article-move-fixture','Article move','86aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('article-move-foreign','Foreign article','86cccccc-cccc-4ccc-cccc-cccccccccccc');
insert into public.project_members(project_id,user_id,role,access_level)
select id,'86bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer','reply_only' from public.projects where slug='article-move-fixture';
insert into public.chapter_intro_articles(project_id,scope,title,body,position)
select id,'project','Relocation fixture','Keep original body',0 from public.projects where slug='article-move-fixture';
insert into public.chapter_intro_articles(project_id,scope,title,body,position)
select id,'project','Foreign relocation fixture','Do not touch',0 from public.projects where slug='article-move-foreign';
select set_config('drashx.test.article_id',(select id::text from public.chapter_intro_articles where title='Relocation fixture'),true);
select set_config('drashx.test.foreign_id',(select id::text from public.chapter_intro_articles where title='Foreign relocation fixture'),true);
select set_config('drashx.test.project_id',(select id::text from public.projects where slug='article-move-fixture'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','86bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare a bigint:=current_setting('drashx.test.article_id')::bigint;
p bigint:=current_setting('drashx.test.project_id')::bigint;
begin
 insert into public.chapter_intro_notes(article_id,quote,body) values(a,'Keep','Preserve this private note');
 begin perform public.relocate_intro_article(p,a,'project',null,null,null);raise exception 'Viewer move unexpectedly succeeded';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','86aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
declare a bigint:=current_setting('drashx.test.article_id')::bigint;
p bigint:=current_setting('drashx.test.project_id')::bigint;
f bigint:=current_setting('drashx.test.foreign_id')::bigint;
book bigint; chap bigint; portion bigint; note bigint;
begin
 select id into strict book from public.books where osis_code='Gen';
 select id into strict chap from public.chapters where book_id=book order by number limit 1;
 select id into strict portion from public.sections where kind='parashah' order by id limit 1;
 select id into strict note from public.chapter_intro_notes where article_id=a;
 insert into public.chapter_intro_articles(project_id,scope,book_id,title,body,position) values(p,'book',book,'Existing scoped article','Keep',4);
 begin perform public.relocate_intro_article(p,f,'book',book,null,null);raise exception 'Foreign move unexpectedly succeeded';
 exception when insufficient_privilege then null;end;
 begin perform public.relocate_intro_article(p,a,'chapter',book,chap,null);raise exception 'Invalid combined location succeeded';
 exception when invalid_parameter_value then null;end;
 begin update public.chapter_intro_articles set scope='book' where id=a;raise exception 'Direct scope update succeeded';
 exception when insufficient_privilege then null;end;
 perform public.relocate_intro_article(p,a,'book',book,null,null);
 if not exists(select from public.chapter_intro_articles where id=a and scope='book' and book_id=book and position=5 and body='Keep original body') then raise exception 'Book move failed';end if;
 perform public.relocate_intro_article(p,a,'chapter',null,chap,null);
 perform public.relocate_intro_article(p,a,'parashah',null,null,portion);
 if not exists(select from public.chapter_intro_articles where id=a and scope='parashah' and section_id=portion and body='Keep original body') then raise exception 'Portion move failed';end if;
 perform public.relocate_intro_article(p,a,'project',null,null,null);
 if not exists(select from public.chapter_intro_articles where id=a and scope='project' and body='Keep original body') or not exists(select from public.chapter_intro_notes where article_id=a and id=note and body='Preserve this private note') then raise exception 'Article identity or private note lost';end if;
end $$;
rollback;
