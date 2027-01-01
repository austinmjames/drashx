-- Replacing your own edits from a reviewed file, and past imports (#444). Made-up people and words; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}';
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('44419100-0000-4000-8000-00000000000'||n)::uuid $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'import-replace-'||n||'@example.invalid',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-import-replace','Mine',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(2),'editor' from public.projects where slug='qa-import-replace';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-import-replace','QA','QA','QaImportReplace',9994 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-import-replace';
insert into public.verses(chapter_id,number,osis_id,original_text) select id,1,'QaImportReplace.1.1','Synthetic' from public.chapters where book_id=(select id from public.books where slug='qa-import-replace');
update private.project_import_controls set preview_enabled=true,commit_enabled=true;
update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' where id in (pg_temp.u(1),pg_temp.u(2),pg_temp.u(3));
create temporary table f as select (select id from public.projects where slug='qa-import-replace') p,(select id from public.verses where osis_id='QaImportReplace.1.1') v;
create temporary table made(name text,id uuid);grant select on f to authenticated;grant select,insert on made to authenticated;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.import(p_body text,p_replaces timestamptz) returns jsonb language sql as $$ select public.project_import_commit(f.p,gen_random_uuid(),repeat('b',64),'translation','hebrew',
 jsonb_build_array(jsonb_build_object('verse_id',f.v,'source_id','row-1','body',p_body)||case when p_replaces is null then '{}'::jsonb else jsonb_build_object('replaces',p_replaces::text) end)) from f $$;
create function pg_temp.refused(p_body text,p_replaces timestamptz,why text) returns void language plpgsql as $$ begin
 begin perform pg_temp.import(p_body,p_replaces);exception when serialization_failure then return;end;raise exception 'accepted: %',why;
end $$;
create function pg_temp.wording() returns text language sql as $$ select body from public.project_verse_translations t,f where t.project_id=f.p and t.verse_id=f.v $$;
create function pg_temp.saved() returns timestamptz language sql as $$ select updated_at from public.project_verse_translations t,f where t.project_id=f.p and t.verse_id=f.v $$;
set local role authenticated;select pg_temp.act(2);
insert into made select 'first',(pg_temp.import('First',null)->>'batchId')::uuid;
select pg_temp.refused('Second',null,'replaced without being asked');
select pg_temp.refused('Second','2020-01-01','a version nobody reviewed');
select pg_temp.act(1);select pg_temp.refused('Second',pg_temp.saved(),'a colleague''s edit');
select pg_temp.act(2);
do $$ declare r jsonb;begin
 r:=pg_temp.import('Second',pg_temp.saved());
 if (r->>'replaced')::int is distinct from 1 or pg_temp.wording() is distinct from 'Second' then raise exception 'own edit not replaced: %',r;end if;
 insert into made values('second',(r->>'batchId')::uuid);
 if jsonb_array_length(public.project_import_history((select p from f))) is distinct from 2 then raise exception 'history';end if;
 begin perform public.project_import_undo((select p from f),(select id from made where name='first'));raise exception 'undid what a later import replaced';exception when serialization_failure then null;end;
 perform public.project_import_undo((select p from f),(select id from made where name='second'));
 if pg_temp.wording() is distinct from 'First' then raise exception 'wording not put back: %',pg_temp.wording();end if;
 perform public.project_import_undo((select p from f),(select id from made where name='first'));
 if pg_temp.wording() is not null then raise exception 'first import still there';end if;
end $$;
select pg_temp.act(1);do $$ begin if public.project_import_history((select p from f)) is distinct from '[]'::jsonb then raise exception 'saw a colleague''s imports';end if;end $$;
select pg_temp.act(3);do $$ begin if public.project_import_history((select p from f)) is distinct from '[]'::jsonb then raise exception 'not a member';end if;end $$;
reset role;set local role anon;
do $$ begin begin perform public.project_import_history(1);exception when insufficient_privilege then return;end;raise exception 'anon can ask';end $$;
rollback;
