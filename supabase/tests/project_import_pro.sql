-- Importing into a project needs Pro (#167, #191). Made-up people and words; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}';
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('19119100-0000-4000-8000-00000000000'||n)::uuid $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'import-pro-'||n||'@example.invalid',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-import-pro','Mine',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(2),'editor' from public.projects where slug='qa-import-pro';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-import-pro','QA','QA','QaImportPro',9995 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-import-pro';
insert into public.verses(chapter_id,number,osis_id,original_text) select id,1,'QaImportPro.1.1','Synthetic' from public.chapters where book_id=(select id from public.books where slug='qa-import-pro');
update private.project_import_controls set preview_enabled=true,commit_enabled=true;
create temporary table f as select (select id from public.projects where slug='qa-import-pro') p,(select id from public.verses where osis_id='QaImportPro.1.1') v;
grant select on f to authenticated;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.import() returns jsonb language sql as $$ select public.project_import_commit(f.p,gen_random_uuid(),repeat('a',64),'commentary','hebrew',
 jsonb_build_array(jsonb_build_object('verse_id',f.v,'source_id',null,'body','Imported words '||gen_random_uuid(),'title','','style','note','end_id',null,'sort_order',null))) from f $$;
create function pg_temp.refused(why text) returns void language plpgsql as $$ begin
 if public.project_import_pro((select p from f)) then raise exception 'must not be Pro: %',why;end if;
 begin perform pg_temp.import();exception when insufficient_privilege then
  if sqlerrm<>'Importing needs Pro' then raise exception 'refused for another reason: % (%)',sqlerrm,why;end if;return;end;
 raise exception 'imported without Pro: %',why;
end $$;
set local role authenticated;
select pg_temp.act(1);select pg_temp.refused('free owner');
select pg_temp.act(2);select pg_temp.refused('free editor');
reset role;update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2020-01-01T00:00:00Z"}' where id=pg_temp.u(1);
update auth.users set raw_app_meta_data='{"drashx_pro_for_owned_projects":true}' where id=pg_temp.u(2);
update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' where id=pg_temp.u(3);set local role authenticated;
select pg_temp.act(1);select pg_temp.refused('lapsed owner');
select pg_temp.act(2);select pg_temp.refused('complimentary grant on someone else''s project');
select pg_temp.act(3);
do $$ begin if public.project_import_pro((select p from f)) then raise exception 'not a member';end if;end $$;
reset role;
do $$ begin if exists(select 1 from public.commentaries where project_id=(select p from f)) then raise exception 'a refused import wrote something';end if;end $$;
update auth.users set raw_app_meta_data='{"drashx_pro_for_owned_projects":true}' where id=pg_temp.u(1);
update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' where id=pg_temp.u(2);set local role authenticated;
create temporary table done(id uuid);
do $$ declare r jsonb;begin
 perform pg_temp.act(1);if not public.project_import_pro((select p from f)) or (pg_temp.import()->>'count')::int<>1 then raise exception 'complimentary owner';end if;
 perform pg_temp.act(2);r:=pg_temp.import();if (r->>'count')::int<>1 then raise exception 'paid editor';end if;
 insert into done values((r->>'batchId')::uuid);
end $$;
reset role;update auth.users set raw_app_meta_data='{}' where id=pg_temp.u(2);set local role authenticated;
-- Pro ended: no new import, but the earlier one can still be undone.
select pg_temp.act(2);select pg_temp.refused('ended');
do $$ begin if not (public.project_import_undo((select p from f),(select id from done))->>'undone')::boolean then raise exception 'undo';end if;end $$;
reset role;set local role anon;
do $$ begin begin perform public.project_import_pro(1);exception when insufficient_privilege then return;end;raise exception 'anon can ask';end $$;
rollback;
