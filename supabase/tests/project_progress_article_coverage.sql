-- Run after rls_smoke.sql. Article-only books do not alter verse totals.
begin;
insert into public.projects (slug,title,owner_id)
values ('coverage-article-fixture','Coverage article fixture','11111111-1111-4111-8111-111111111111'),
       ('coverage-project-only','Project-only fixture','22222222-2222-4222-8222-222222222222');
insert into public.project_members (project_id,user_id,role)
select id,'44444444-4444-4444-8444-444444444444','viewer' from public.projects where slug='coverage-article-fixture';
select set_config('drashx.coverage_id',id::text,true) from public.projects where slug='coverage-article-fixture';
select set_config('drashx.project_only_id',id::text,true) from public.projects where slug='coverage-project-only';

insert into public.chapters (book_id,number)
select id,1 from public.books where osis_code in ('Exod','Lev','Num','Deut','Matt','Luke','John')
on conflict do nothing;
insert into public.verses (chapter_id,number,osis_id,original_text)
select ch.id,1,b.osis_code||'.1.1','fixture' from public.chapters ch
join public.books b on b.id=ch.book_id
where ch.number=1 and b.osis_code in ('Exod','Lev','Num','Deut','Matt','Luke','John')
on conflict do nothing;

-- Three article scopes map to distinct books. Joshua has no verses loaded.
insert into public.chapter_intro_articles(project_id,scope,book_id,title,body)
select current_setting('drashx.coverage_id')::bigint,'book',id,'Fixture book article','Body'
from public.books where osis_code in ('Exod','Josh');
insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body)
select current_setting('drashx.coverage_id')::bigint,'chapter',ch.id,'Fixture chapter article','Body'
from public.chapters ch join public.books b on b.id=ch.book_id where b.osis_code='Lev' and ch.number=1;
insert into public.chapter_intro_articles(project_id,scope,section_id,title,body)
select current_setting('drashx.coverage_id')::bigint,'parashah',s.id,'Fixture portion article','Body'
from public.sections s where s.kind='parashah' and s.slug='bamidbar';
insert into public.chapter_intro_articles(project_id,scope,title,body)
values (current_setting('drashx.project_only_id')::bigint,'project','Only a project article','Body');
-- A legacy duplicate resembles a deleted article: the live unified row is absent.
insert into public.book_introductions(project_id,book_id,title,body,updated_by)
select current_setting('drashx.coverage_id')::bigint,id,'Old singleton','Not an active article','11111111-1111-4111-8111-111111111111'
from public.books where osis_code='Deut';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,body)
select current_setting('drashx.coverage_id')::bigint,id,'11111111-1111-4111-8111-111111111111',0,'Commentary only'
from public.verses where osis_id='Luke.1.1';
insert into public.project_verse_translations(project_id,verse_id,body,updated_by,is_edited)
select current_setting('drashx.coverage_id')::bigint,id,'Project text','11111111-1111-4111-8111-111111111111',osis_id='Matt.1.1'
from public.verses where osis_id in ('Matt.1.1','John.1.1');

set local role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$
declare
  stats jsonb := public.project_progress(current_setting('drashx.coverage_id')::bigint);
  active text[];
  article_only text[];
  no_scripture jsonb;
begin
  select array_agg(b->>'slug' order by b->>'slug') into active
  from jsonb_array_elements(stats->'books') b
  where (b->>'hasArticles')::boolean or (b->>'covered')::int>0 or (b->>'translated')::int>0;
  if active is distinct from array['exodus','joshua','leviticus','luke','matthew','numbers']::text[]
  then raise exception 'Wrong active books: %', active; end if;
  select array_agg(b->>'slug' order by b->>'slug') into article_only
  from jsonb_array_elements(stats->'books') b where (b->>'hasArticles')::boolean
     and (b->>'covered')::int=0 and (b->>'translated')::int=0;
  if article_only is distinct from array['exodus','joshua','leviticus','numbers']::text[]
  then raise exception 'Wrong article-only books: %', article_only; end if;
  select b into no_scripture from jsonb_array_elements(stats->'books') b where b->>'slug'='joshua';
  if no_scripture->'total' is distinct from '0'::jsonb then raise exception 'Article should not add verses'; end if;
  if public.project_progress(current_setting('drashx.project_only_id')::bigint) is not null
  then raise exception 'Viewer can see another project'; end if;
end $$;

select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare stats jsonb := public.project_progress(current_setting('drashx.project_only_id')::bigint);
begin
  if exists (select 1 from jsonb_array_elements(stats->'books') b where (b->>'hasArticles')::boolean)
  then raise exception 'Project-level article should not activate any book'; end if;
end $$;
set local role anon;
do $$
begin
  if has_function_privilege(current_user,'public.project_progress(bigint)','execute') then
    raise exception 'Anonymous role can call project progress';
  end if;
end $$;
rollback;
