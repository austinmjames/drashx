-- Project languages (#192). Made-up people and words; everything rolls back.
begin;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('19200000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.p() returns bigint language sql stable as $$ select current_setting('drashx.lang.project')::bigint $$;
create function pg_temp.as(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
insert into auth.users(id) select pg_temp.u(n) from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '19200000-%';
insert into public.projects(slug,title,owner_id) values('qa-languages','Q',pg_temp.u(1));
select set_config('drashx.lang.project',(select id::text from public.projects where slug='qa-languages'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions) values(pg_temp.p(),pg_temp.u(2),'viewer',default,default),(pg_temp.p(),pg_temp.u(3),'viewer','custom',array['edit_translation']);
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-lang','QA','QA','QaLang',9993 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select b.id,n from public.books b,generate_series(1,2) n where b.slug='qa-lang';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'QaLang.'||c.number||'.1','x' from public.chapters c join public.books b on b.id=c.book_id where b.slug='qa-lang';
create temporary table f as select b.id book,(select id from public.verses where osis_id='QaLang.1.1') v1,(select id from public.verses where osis_id='QaLang.2.1') v2 from public.books b where b.slug='qa-lang';
grant select on f to authenticated,anon;

-- Off until the owner of the database turns project tools on.
update private.project_tool_controls set enabled=false;
set local role authenticated;select pg_temp.as(1);
do $$ begin
 if public.list_project_languages(pg_temp.p()) is not null then raise exception 'readable while off';end if;
 begin perform public.add_project_language(pg_temp.p(),'es');exception when insufficient_privilege then return;end;raise exception 'writable while off';
end $$;
reset role;update private.project_tool_controls set enabled=true;set local role authenticated;

do $$ declare p bigint:=pg_temp.p();b bigint:=(select book from f);v1 bigint:=(select v1 from f);v2 bigint:=(select v2 from f);r jsonb;t text;begin
 perform public.add_project_language(p,'es');perform public.add_project_language(p,'es');perform public.add_project_language(p,'ar');
 foreach t in array array['en','en-GB','Spanish','es_MX','../x',''] loop
  begin perform public.add_project_language(p,t);exception when check_violation then continue;end;raise exception 'accepted language %',t;
 end loop;
 -- A person who may only translate can write, but cannot add or remove a language.
 perform pg_temp.as(3);
 r:=public.save_language_verse(p,'es',v1,0,'Uno');if r<>'{"body":"Uno","revision":1}' then raise exception 'save %',r;end if;
 r:=public.save_language_verse(p,'es',v1,0,'Otro');if r<>'{"changed":true,"body":"Uno","revision":1}' then raise exception 'overwrote %',r;end if;
 r:=public.save_language_verse(p,'es',v1,1,'Dos');if r->>'revision'<>'2' then raise exception 'update %',r;end if;
 perform public.save_language_verse(p,'es',v2,0,'Tres');perform public.save_language_verse(p,'ar',v1,0,U&'\0648\0627\062D\062F');
 begin perform public.add_project_language(p,'fr');raise exception 'translator added a language';exception when insufficient_privilege then null;end;
 begin perform public.remove_project_language(p,'es',2);raise exception 'translator removed a language';exception when insufficient_privilege then null;end;
 begin perform public.save_language_verse(p,'fr',v1,0,'x');raise exception 'wrote to a missing language';exception when no_data_found then null;end;
 if jsonb_array_length(public.read_language_verses(p,'es',b))<>2 or public.read_language_verses(p,'es',b,1)->0->>'body'<>'Dos' or public.read_language_verses(p,'fr',b) is not null then raise exception 'read';end if;
 r:=public.save_language_verse(p,'es',v2,1,'  ');if r<>'{"body":"","revision":0}' or jsonb_array_length(public.read_language_verses(p,'es',b))<>1 then raise exception 'clear %',r;end if;
 -- Viewers read only.
 perform pg_temp.as(2);r:=public.list_project_languages(p);
 if r->>'canManage'<>'false' or r->>'canTranslate'<>'false' or r->'languages'<>'[{"tag":"ar","verses":1},{"tag":"es","verses":1}]' then raise exception 'viewer list %',r;end if;
 begin perform public.save_language_verse(p,'es',v1,2,'x');raise exception 'viewer wrote';exception when insufficient_privilege then null;end;
 -- People outside the project see nothing.
 perform pg_temp.as(4);if public.list_project_languages(p) is not null or public.read_language_verses(p,'es',b) is not null then raise exception 'outsider read';end if;
 begin perform public.save_language_verse(p,'es',v1,2,'x');raise exception 'outsider wrote';exception when insufficient_privilege then null;end;
 -- Removing deletes only what the person was shown.
 perform pg_temp.as(1);
 if public.remove_project_language(p,'es',0) or public.read_language_verses(p,'es',b) is null then raise exception 'removed unseen work';end if;
 if not public.remove_project_language(p,'es',1) then raise exception 'not removed';end if;
 if public.read_language_verses(p,'es',b) is not null or public.read_language_verses(p,'ar',b) is null then raise exception 'remove';end if;
 begin perform 1 from private.project_language_verses;raise exception 'table is readable';exception when insufficient_privilege then null;end;
end $$;
reset role;set local role anon;
do $$ begin begin perform public.list_project_languages(1);exception when insufficient_privilege then return;end;raise exception 'anon can call';end $$;
rollback;
