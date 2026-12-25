-- Back-translations (#190). Made-up people and words; everything rolls back.
begin;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('19000000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.p() returns bigint language sql stable as $$ select current_setting('drashx.back.project')::bigint $$;
create function pg_temp.as(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
insert into auth.users(id) select pg_temp.u(n) from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '19000000-%';
insert into public.projects(slug,title,owner_id) values('qa-backuages','Q',pg_temp.u(1));
select set_config('drashx.back.project',(select id::text from public.projects where slug='qa-backuages'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values(pg_temp.p(),pg_temp.u(2),'viewer',default,default),(pg_temp.p(),pg_temp.u(3),'viewer','custom',array['edit_translation']);
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-back','QA','QA','QaBack',9992 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select b.id,n from public.books b,generate_series(1,2) n where b.slug='qa-back';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'QaBack.'||c.number||'.1','x' from public.chapters c join public.books b on b.id=c.book_id where b.slug='qa-back';
create temporary table f as select b.id book,(select id from public.verses where osis_id='QaBack.1.1') v1,(select id from public.verses where osis_id='QaBack.2.1') v2 from public.books b where b.slug='qa-back';
grant select on f to authenticated,anon;

update private.project_tool_controls set enabled=true;set local role authenticated;
do $$ declare p bigint:=pg_temp.p();b bigint:=(select book from f);v1 bigint:=(select v1 from f);v2 bigint:=(select v2 from f);r jsonb;begin
 perform pg_temp.as(1);perform public.add_project_language(p,'es');
 perform pg_temp.as(3);perform public.save_language_verse(p,'es',v1,0,'Uno');
 r:=public.save_back_translation(p,'es',v1,0,'One','Uno');if r<>'{"body":"One","revision":1,"source":"Uno"}' then raise exception 'save %',r;end if;
 r:=public.save_back_translation(p,'es',v1,0,'Other','Uno');if r<>'{"changed":true,"body":"One","revision":1,"source":"Uno"}' then raise exception 'overwrote %',r;end if;
 begin perform public.save_back_translation(p,'es',v2,0,'Two','Dos');raise exception 'untranslated verse';exception when invalid_parameter_value then null;end;
 begin perform public.save_back_translation(p,'fr',v1,0,'One','Un');raise exception 'missing language';exception when no_data_found then null;end;
 -- Changing or clearing the translation keeps the back-translation and the wording it was written from.
 perform public.save_language_verse(p,'es',v1,1,'Un');r:=public.read_back_translations(p,'es',b,1);
 if r->0->>'source'<>'Uno' or r->0->>'body'<>'One' or public.read_back_translations(p,'es',b,2)<>'[]' then raise exception 'read %',r;end if;
 perform pg_temp.as(2);if jsonb_array_length(public.read_back_translations(p,'es',b,1))<>1 then raise exception 'viewer read';end if;
 begin perform public.save_back_translation(p,'es',v1,1,'x','Un');raise exception 'viewer wrote';exception when insufficient_privilege then null;end;
 perform pg_temp.as(4);if public.read_back_translations(p,'es',b,1) is not null then raise exception 'outsider read';end if;
 begin perform public.save_back_translation(p,'es',v1,1,'x','Un');raise exception 'outsider wrote';exception when insufficient_privilege then null;end;
 perform pg_temp.as(3);r:=public.save_back_translation(p,'es',v1,1,' ','Un');if r->>'revision'<>'0' or public.read_back_translations(p,'es',b,1)<>'[]' then raise exception 'clear %',r;end if;
end $$;
rollback;
