-- AUS-363: related works show only visible snapshots from projects that list them. Synthetic, rolled back.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) select ('36300000-0000-4000-8000-00000000000'||n)::uuid,'related-'||n||'@example.invalid',now() from generate_series(1,3) n;
insert into public.projects(slug,title,owner_id) select 'related-'||n,'Related '||n,('36300000-0000-4000-8000-00000000000'||least(n,3))::uuid from generate_series(1,4) n;
update private.project_publication_controls set enabled=true;update private.work_publication_controls set enabled=true;
-- Each project is public under its owner. Project 4 doesn't list its works.
insert into private.project_publications(project_id,published,consented_by,consented_at,title,show_public_works)
 select id,true,owner_id,now(),title,slug<>'related-4' from public.projects where slug like 'related-_';
create temp table made(label text primary key,id uuid) on commit drop;
grant select on made to anon;
create function pg_temp.work(p_label text,p_project int,p_author int,p_byline text,p_book text,p_chapter int,p_at timestamptz,p_status text default 'published') returns void language plpgsql as $$
declare a bigint;pid bigint;who uuid:=('36300000-0000-4000-8000-00000000000'||p_author)::uuid;own uuid;t uuid;begin
 select id,owner_id into pid,own from public.projects where slug='related-'||p_project;
 insert into public.chapter_intro_articles(project_id,scope,title,body,position,credit_author_id) values(pid,'project',p_label,'Draft only',0,who) returning id into a;
 insert into private.work_publications(project_id,article_id,author_id,requested_owner,approved_owner,status,source_hash,title,body,reference,book_slug,chapter_number,byline,published_at)
  values(pid,a,who,own,case when p_status='published' then own end,p_status,repeat('a',64),p_label,'Body of '||p_label,'Reference',p_book,p_chapter,p_byline,case when p_status='published' then p_at end) returning id into t;
 insert into made values(p_label,t);
end $$;
select pg_temp.work('here',1,1,'Same name','genesis',1,'2026-01-09');
select pg_temp.work('sibling',1,1,'Same name','genesis',1,'2026-01-09');
select pg_temp.work('elsewhere new',3,3,null,'exodus',1,'2026-01-08');
select pg_temp.work('book',2,2,null,'genesis',2,'2026-01-02');
select pg_temp.work('chapter',2,2,null,'genesis',1,'2026-01-01');
select pg_temp.work('author',2,1,'Same name','exodus',9,'2025-01-01');
-- Same public byline, distinct private account. Ranking uses only the displayed name, not account identity.
select pg_temp.work('also same name',2,2,'Same name','exodus',9,'2026-01-07');
select pg_temp.work('unsigned',2,1,null,'exodus',9,'2025-01-01');
select pg_temp.work('other name',2,1,'Pen name','exodus',9,'2025-01-01');
select pg_temp.work('unlisted',4,3,null,'genesis',1,'2026-01-09');
select pg_temp.work('pending',2,2,null,'genesis',1,'2026-01-09','pending');
select pg_temp.work('withdrawn',2,2,null,'genesis',1,'2026-01-09','withdrawn');
-- Invisible snapshots must never displace the visible recommendations.
select pg_temp.work('hidden-'||g,2,1,'Same name','genesis',1,'2026-01-10') from generate_series(1,65) g;
update public.chapter_intro_articles set credit_author_id='36300000-0000-4000-8000-000000000002' where title like 'hidden-%';
create function pg_temp.titles(p_label text) returns text language sql as $$
 select string_agg(x->>'title','|' order by o) from jsonb_array_elements(public.list_related_public_works((select id from made where label=p_label))) with ordinality e(x,o) $$;
set local role anon;
do $$ declare r text:=pg_temp.titles('here');j jsonb:=public.list_related_public_works((select id from made where label='here'));begin
 -- Only public byline and passage can affect the order; stale snapshots cannot crowd it out.
 if r is distinct from 'also same name|author|chapter|book|elsewhere new' then raise exception 'wrong order: %',r;end if;
 if j::text ~ 'Body of|Draft only|author_id|project_id|project_public_id|place|hidden-' then raise exception 'private fields: %',j;end if;
 -- From an unsigned work, the signed ones by the same author are not placed first.
 if pg_temp.titles('unsigned') not like 'elsewhere new|%' then raise exception 'unsigned author linked: %',pg_temp.titles('unsigned');end if;
 if public.list_related_public_works((select id from made where label='pending'))<>'[]' or public.list_related_public_works(gen_random_uuid())<>'[]' then raise exception 'hidden work used as a start';end if;
end $$;
reset role;
update private.project_publications set published=false where project_id=(select id from public.projects where slug='related-3');
do $$ begin if pg_temp.titles('here') like '%elsewhere%' then raise exception 'hidden project listed';end if;end $$;
update private.work_publication_controls set enabled=false;
do $$ begin if pg_temp.titles('here') is not null then raise exception 'switch ignored';end if;end $$;
rollback;
