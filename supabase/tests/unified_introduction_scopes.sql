begin;
insert into auth.users(id) values ('85aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('85bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb');
insert into public.projects(slug,title,owner_id) values ('unified-intro-fixture','Scope fixture','85aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
insert into public.project_members(project_id,user_id,role)
select id,'85bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer' from public.projects where slug='unified-intro-fixture';
set local role authenticated;
select set_config('request.jwt.claim.sub','85aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
declare p bigint; book bigint; a bigint; b bigint; c bigint;
begin
 select id into p from public.projects where slug='unified-intro-fixture';
 select id into book from public.books where osis_code='Gen';
 insert into public.chapter_intro_articles(project_id,scope,title,body,position) values(p,'project','First','Text one',0) returning id into a;
 insert into public.chapter_intro_articles(project_id,scope,title,body,position) values(p,'project','Second','Text two',1) returning id into b;
 insert into public.chapter_intro_articles(project_id,scope,title,body,position) values(p,'project','Third','Text three',2) returning id into c;
 insert into public.chapter_intro_articles(project_id,scope,book_id,title,body) values(p,'book',book,'Book article','Book text');
 perform public.move_intro_article(a,null,c);
 if (select array_agg(title order by position,id) from public.chapter_intro_articles where project_id=p and scope='project')<>array['Second','Third','First'] then raise exception 'Drag order failed'; end if;
 perform public.move_intro_article(a,-1,null);
 if (select array_agg(title order by position,id) from public.chapter_intro_articles where project_id=p and scope='project')<>array['Second','First','Third'] then raise exception 'Move up failed'; end if;
 if (select count(*) from public.chapter_intro_articles where project_id=p and scope='book' and position=0)<>1 then raise exception 'Unexpected book scope order'; end if;
end $$;
select set_config('request.jwt.claim.sub','85bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare a bigint;
begin
 select id into strict a from public.chapter_intro_articles where title='First';
 begin
  perform public.move_intro_article(a,-1,null);
  raise exception 'Viewer moved an introduction';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
