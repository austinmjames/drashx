begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values('57757700-0000-4000-8000-000000000001','preview-owner@example.invalid',now()),('57757700-0000-4000-8000-000000000002','preview-editor@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d where u.id::text like '57757700-%';
insert into public.projects(slug,title,owner_id) values('qa-previews','Synthetic previews','57757700-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role) select id,'57757700-0000-4000-8000-000000000002','editor' from public.projects where slug='qa-previews';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-previews','QA','QA','QaPrev',9998 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-previews';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'QaPrev.1.1','Synthetic text' from public.chapters c join public.books b on b.id=c.book_id where b.slug='qa-previews';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,body) select p.id,v.id,p.owner_id,n,'Synthetic '||n from public.projects p,public.verses v,generate_series(1,10) n where p.slug='qa-previews' and v.osis_id='QaPrev.1.1';
update private.project_publication_controls set enabled=true;update private.work_publication_controls set enabled=true;
insert into private.project_publications(project_id,published,title,consented_by,consented_at,show_public_works) select id,true,'Synthetic',owner_id,now(),true from public.projects where slug='qa-previews'
 on conflict(project_id) do update set published=true,title='Synthetic',consented_by=excluded.consented_by,consented_at=now(),show_public_works=true;
insert into private.work_publications(id,project_id,commentary_id,author_id,requested_owner,approved_owner,status,source_hash,title,body,reference,published_at)
 select ('57757700-0000-4000-9000-'||lpad(c.sort_order::text,12,'0'))::uuid,c.project_id,c.id,c.author_id,c.author_id,case when c.sort_order<10 then c.author_id end,case when c.sort_order<10 then 'published' else 'pending' end,repeat('a',64),'Piece '||c.sort_order,case when c.sort_order=1 then repeat('long ',400) else 'Short' end,'QA 1:1',case when c.sort_order<10 then now() end
 from public.commentaries c join public.projects p on p.id=c.project_id where p.slug='qa-previews';
create temporary table f as select p.id project,s.public_id from public.projects p join private.project_publications s on s.project_id=p.id where p.slug='qa-previews';
grant select on f to anon,authenticated;
create function pg_temp.w(n int) returns uuid language sql as $$ select ('57757700-0000-4000-9000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin execute command;raise exception 'allowed: %',command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % for %',sqlerrm,command;end if;end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','57757700-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=(select project from f);begin
 if jsonb_array_length(public.my_project_previews(p)->'works')<>9 then raise exception 'only published pieces are eligible';end if;
 if public.save_project_previews(p,0,array[pg_temp.w(2),pg_temp.w(1)])<>1 then raise exception 'save';end if;
 perform pg_temp.fails(format('select public.save_project_previews(%s,0,array[pg_temp.w(3)])',p),'40001');
 perform pg_temp.fails(format('select public.save_project_previews(%s,1,array[pg_temp.w(10)])',p),'22023');
 perform pg_temp.fails(format('select public.save_project_previews(%s,1,array[pg_temp.w(3),pg_temp.w(3)])',p),'22023');
 perform pg_temp.fails(format('select public.save_project_previews(%s,1,array[pg_temp.w(1),null])',p),'22023');
 perform pg_temp.fails(format('select public.save_project_previews(%s,1,(select array_agg(pg_temp.w(n)) from generate_series(1,9) n))',p),'22023');
end $$;
select set_config('request.jwt.claim.sub','57757700-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=(select project from f);begin
 perform pg_temp.fails(format('select public.my_project_previews(%s)',p),'42501');
 perform pg_temp.fails(format('select public.save_project_previews(%s,1,''{}'')',p),'42501');
end $$;
reset role;
set local role anon;
do $$ declare r jsonb:=public.list_project_previews((select public_id from f));begin
 if jsonb_array_length(r)<>2 or r->0->>'title'<>'Piece 2' or (r->1->>'long')::boolean is not true or char_length(r->1->>'opening')<>1200 or r->0 ? 'body' then raise exception 'public cards %',r;end if;
 perform pg_temp.fails('select public.my_project_previews(1)','42501');
end $$;
reset role;
update private.work_publications set status='withdrawn',approved_owner=null,published_at=null where id=pg_temp.w(2);
do $$ begin if jsonb_array_length(public.list_project_previews((select public_id from f)))<>1 then raise exception 'withdrawn piece still shown';end if;end $$;
update private.project_publications set show_public_works=false where project_id=(select project from f);
do $$ begin if public.list_project_previews((select public_id from f))<>'[]'::jsonb then raise exception 'hidden works still shown';end if;end $$;
update private.project_publications set show_public_works=true,published=false where project_id=(select project from f);
do $$ begin if public.list_project_previews((select public_id from f))<>'[]'::jsonb then raise exception 'private project still shown';end if;end $$;
rollback;
