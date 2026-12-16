begin;

insert into auth.users(id) values
 ('84aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('84bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('84cccccc-cccc-4ccc-cccc-cccccccccccc');
insert into public.projects(slug,title,owner_id) values
 ('chapter-article-fixture','Article fixture','84aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
insert into public.project_members(project_id,user_id,role,access_level)
select id,'84bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,'viewer','reply_only' from public.projects where slug='chapter-article-fixture';
insert into public.chapter_intro_articles(project_id,chapter_id,title,body)
select p.id,c.id,'First','First pinned article' from public.projects p cross join lateral (select id from public.chapters order by id limit 1) c
where p.slug='chapter-article-fixture';

set local role authenticated;
select set_config('request.jwt.claim.sub','84aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$
declare item record;
begin
 select id,project_id,chapter_id into strict item from public.chapter_intro_articles where body='First pinned article';
 insert into public.chapter_intro_articles(project_id,chapter_id,title,body) values(item.project_id,item.chapter_id,'Second','Second pinned article');
 update public.chapter_intro_articles set body='First pinned article edited' where id=item.id;
 if not found then raise exception 'Editor failed to update introduction'; end if;
end $$;

select set_config('request.jwt.claim.sub','84bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
declare article bigint; thread bigint;
begin
 select id into strict article from public.chapter_intro_articles where body='First pinned article edited';
 update public.chapter_intro_articles set body='Viewer edit' where id=article;
 if found then raise exception 'Viewer must not change article text'; end if;
 insert into public.chapter_intro_notes(article_id,quote,body) values(article,'First pinned','A private review note') returning id into thread;
 insert into public.chapter_intro_notes(article_id,parent_id,body) values(article,thread,'A private review reply');
 if (select count(*) from public.chapter_intro_notes where article_id=article) <> 2 then raise exception 'Member notes not visible'; end if;
end $$;

select set_config('request.jwt.claim.sub','84cccccc-cccc-4ccc-cccc-cccccccccccc',true);
do $$ begin
 if exists(select 1 from public.chapter_intro_articles where body='First pinned article edited') then raise exception 'Non-member article visibility'; end if;
 if exists(select 1 from public.chapter_intro_notes where body='A private review note') then raise exception 'Non-member note visibility'; end if;
end $$;
rollback;
