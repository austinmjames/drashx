begin;
insert into public.projects(slug,title,owner_id)
values ('title-visibility-fixture','Title visibility','11111111-1111-4111-8111-111111111111');
select set_config('drashx.fixture_project_id',(select id::text from public.projects where slug='title-visibility-fixture'),true);
insert into public.project_members(project_id,user_id,role)
values(current_setting('drashx.fixture_project_id')::bigint,'44444444-4444-4444-8444-444444444444','viewer');

set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint := current_setting('drashx.fixture_project_id')::bigint;
        article bigint;
begin
  begin
    insert into public.chapter_intro_articles(project_id,scope,body) values(p,'project','Missing title');
    raise exception 'Accepted missing title';
  exception when not_null_violation then null; end;
  begin
    insert into public.chapter_intro_articles(project_id,scope,title,body) values(p,'project',E' \t\n','Blank title');
    raise exception 'Accepted whitespace title';
  exception when check_violation then null; end;
  insert into public.chapter_intro_articles(project_id,scope,title,body)
  values(p,'project','Searchable article','Article body') returning id into article;
  if (select hide_title from public.chapter_intro_articles where id=article) is distinct from false then
    raise exception 'Article was hidden by default';
  end if;
  update public.chapter_intro_articles set hide_title=true where id=article;
  if not exists(select 1 from public.chapter_intro_articles
      where id=article and hide_title and title='Searchable article' and body='Article body') then
    raise exception 'Hiding title changed the internal article';
  end if;
  perform set_config('drashx.fixture_article',article::text,true);
end $$;

select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$
declare a bigint := current_setting('drashx.fixture_article')::bigint;
begin
  update public.chapter_intro_articles set hide_title=false where id=a;
  if found then raise exception 'Viewer changed the title visibility'; end if;
end $$;
rollback;
