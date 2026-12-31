-- #161: account-only notebook, including project admin and site admin denial.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('16100000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true)$$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'notebooks-'||n||'@example.invalid',case when n<3 then now() else null end from generate_series(1,3)n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3)n cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into private.site_admins(user_id) values(pg_temp.u(2));
insert into public.projects(slug,title,owner_id) values('notebook-project-fixture','Notebook project fixture',pg_temp.u(2));
insert into public.project_members(project_id,user_id,role,access_level) select id,pg_temp.u(1),'viewer','admin' from public.projects where slug='notebook-project-fixture';
do $$declare role_name text;function_name text;begin
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,'private.research_notebook_notes','select') or has_table_privilege(role_name,'private.research_notebook_notes','insert') or has_table_privilege(role_name,'private.research_notebook_notes','update') or has_table_privilege(role_name,'private.research_notebook_notes','delete') or has_table_privilege(role_name,'private.research_notebooks','select') or has_table_privilege(role_name,'private.research_notebooks','insert') or has_table_privilege(role_name,'private.research_notebooks','update') or has_table_privilege(role_name,'private.research_notebooks','delete') then raise exception 'direct notebook table grant: %',role_name;end if;
 end loop;
 foreach function_name in array array['public.my_research_notebooks()','public.save_my_research_notebook(uuid,text,text)','public.delete_my_research_notebook(uuid)','public.my_research_notes(text,integer,uuid,boolean)','public.save_my_research_note(uuid,bigint,uuid,text,text,text,text)','public.my_research_notebook_notes(text,integer)','public.my_research_notebook_note(uuid)','public.save_my_research_notebook_note(uuid,bigint,text,text,text,text)','public.delete_my_research_notebook_note(uuid,bigint)'] loop
  if has_function_privilege('anon',function_name,'execute') or has_function_privilege('service_role',function_name,'execute') or not has_function_privilege('authenticated',function_name,'execute') then raise exception 'invalid function grant: %',function_name;end if;
 end loop;
end $$;
set local role authenticated;select pg_temp.act(1);
do $$declare nid uuid:='16100000-0000-4000-8000-000000000101'; r jsonb;begin
 if public.my_research_notebook_notes('',0)<>'[]'::jsonb then raise exception 'expected empty notes';end if;
 r:=public.save_my_research_notebook_note(nid,0,'Job','First note','Job 1:1','בְּרֵאשִׁית Ἐν ἀρχῇ PRIVATE%');
 if r is null or (r->>'revision')::int<>1 or r?'body' or r?'user_id' then raise exception 'save result incorrect';end if;
 if public.my_research_notebook_note(nid)->>'body'<>'בְּרֵאשִׁית Ἐν ἀρχῇ PRIVATE%' then raise exception 'unicode body changed';end if;
 if jsonb_array_length(public.my_research_notebook_notes('%',0))<>1 or public.my_research_notebook_notes('no matches',0)<>'[]'::jsonb then raise exception 'search failed';end if;
 if (public.my_research_notebook_notes('',0)->0)?'body' then raise exception 'body exposed in summary';end if;
 if (public.save_my_research_notebook_note(nid,0,'Job','First note','Job 1:1','בְּרֵאשִׁית Ἐν ἀρχῇ PRIVATE%')->>'revision')::int<>1 then raise exception 'safe retry failed';end if;
 if public.save_my_research_notebook_note(nid,0,'Job','Duplicate','','different') is not null then raise exception 'revision zero overwrote note';end if;
 if public.save_my_research_notebook_note(nid,1,'Job','Changed','Job 1:1','saved') is null then raise exception 'update failed';end if;
 if public.save_my_research_notebook_note(nid,1,'Job','Stale','','stale tab') is not null or public.delete_my_research_notebook_note(nid,1) then raise exception 'stale revision accepted';end if;
 if public.save_my_research_notebook_note(nid,2,'Job',' ','','bad') is not null or public.save_my_research_notebook_note(nid,2,'Job','ok','',repeat('a',20001)) is not null then raise exception 'invalid contents accepted';end if;
 if public.my_research_notebook_notes(repeat('x',101),0) is not null or public.my_research_notebook_notes('',-1) is not null then raise exception 'bad list accepted';end if;
end $$;
select pg_temp.act(2);
do $$declare nid uuid:='16100000-0000-4000-8000-000000000101';begin
 if public.my_research_notebook_notes('',0)<>'[]'::jsonb or public.my_research_notebook_note(nid) is not null or public.delete_my_research_notebook_note(nid,2) or public.save_my_research_notebook_note(nid,2,'Job','Override','','stolen') is not null then raise exception 'project/site admin cross-account leak';end if;
end $$;
select pg_temp.act(3);
do $$begin
 if public.my_research_notebook_notes('',0) is not null or public.save_my_research_notebook_note('16100000-0000-4000-8000-000000000102',0,'Job','Blocked','','') is not null then raise exception 'unconfirmed user admitted';end if;
end $$;
select pg_temp.act(1);
do $$declare nid uuid:='16100000-0000-4000-8000-000000000101';begin
 if public.my_research_notebook_note(nid)->>'body'<>'saved' then raise exception 'stale preservation failed';end if;
 if not public.delete_my_research_notebook_note(nid,2) then raise exception 'owner delete failed';end if;
 if public.my_research_notebook_notes('',0)<>'[]'::jsonb then raise exception 'deleted note retained';end if;
end $$;
-- AUS-300: notebooks hold notes; passages and sources stay on the note.
reset role;
do $$begin
 if exists(select 1 from information_schema.columns where table_schema='private' and table_name='research_notebooks' and column_name not in('user_id','id','title','description','created_at','updated_at')) then raise exception 'a notebook holds more than its name';end if;
end $$;
set local role authenticated;
do $$declare a uuid:='16100000-0000-4000-8000-00000000000a';b uuid:='16100000-0000-4000-8000-00000000000b';nid uuid:='16100000-0000-4000-8000-000000000103';old uuid:='16100000-0000-4000-8000-000000000104';r jsonb;begin
 -- 'Job' was made by the older function above and outlived its note.
 r:=public.my_research_notebooks();if r->>'unfiled'<>'0' or r#>>'{notebooks,0,title}'<>'Job' or r#>>'{notebooks,0,notes}'<>'0' then raise exception 'older notebook name lost: %',r;end if;
 if public.save_my_research_notebook(a,' Sources ','What I read')->>'title'<>'Sources' or public.save_my_research_notebook(b,'Ideas','') is null then raise exception 'notebook not made';end if;
 if public.save_my_research_notebook(a,'Sources','What I read')->>'id'<>a::text then raise exception 'unsafe retry';end if;
 if public.save_my_research_notebook(b,'Sources','')->>'problem'<>'taken' or public.save_my_research_notebook(b,'My notes','')->>'problem'<>'taken' or public.save_my_research_notebook(b,' ','') is not null then raise exception 'notebook name accepted twice';end if;
 r:=public.save_my_research_note(nid,0,a,'Kept','Job 1:1','Graetz, volume 6','Body');
 if r->>'notebook'<>'Sources' or r->>'notebook_id'<>a::text or r->>'source'<>'Graetz, volume 6' or r?'body' or r?'user_id' then raise exception 'note not in its notebook: %',r;end if;
 if public.save_my_research_note(nid,0,a,'Kept','Job 1:1','Graetz, volume 6','Body') is null then raise exception 'note retry failed';end if;
 if public.save_my_research_note(old,0,gen_random_uuid(),'Lost','','','') is not null then raise exception 'unknown notebook accepted';end if;
 if jsonb_array_length(public.my_research_notes('graetz',0,a,false))<>1 or public.my_research_notes('',0,b,false)<>'[]'::jsonb or public.my_research_notes('',0,null,true)<>'[]'::jsonb then raise exception 'notebook scope wrong';end if;
 -- A screen from before this change keeps the source it does not know.
 if public.save_my_research_notebook_note(nid,1,'Ideas','Moved','Job 1:1','Body')->>'notebook_id'<>b::text then raise exception 'older save missed the notebook';end if;
 if public.my_research_notebook_note(nid)->>'source'<>'Graetz, volume 6' then raise exception 'older save lost the source';end if;
 if public.save_my_research_note(nid,2,null,'Moved','Job 1:1','Graetz, volume 6','Body')->>'notebook'<>'My notes' then raise exception 'move to My notes failed';end if;
 if jsonb_array_length(public.my_research_notes('',0,null,true))<>1 then raise exception 'My notes does not list it';end if;
 if public.save_my_research_note(nid,3,b,'Moved','Job 1:1','Graetz, volume 6','Body') is null then raise exception 'move back failed';end if;
end $$;
select pg_temp.act(2);
do $$declare b uuid:='16100000-0000-4000-8000-00000000000b';begin
 if public.my_research_notebooks()#>>'{notebooks,0}' is not null or public.delete_my_research_notebook(b) or public.my_research_notes('',0,b,false)<>'[]'::jsonb
  or public.save_my_research_note('16100000-0000-4000-8000-000000000105',0,b,'In','','','') is not null then raise exception 'another account reached a notebook';end if;
end $$;
select pg_temp.act(3);
do $$begin if public.my_research_notebooks() is not null or public.save_my_research_notebook('16100000-0000-4000-8000-00000000000c','No','') is not null then raise exception 'unconfirmed user admitted to notebooks';end if;end $$;
select pg_temp.act(1);
do $$declare b uuid:='16100000-0000-4000-8000-00000000000b';r jsonb;begin
 if not public.delete_my_research_notebook(b) or public.delete_my_research_notebook(b) then raise exception 'notebook delete failed';end if;
 r:=public.my_research_notebook_note('16100000-0000-4000-8000-000000000103');
 if r->>'body'<>'Body' or r->>'notebook'<>'My notes' or r->>'notebook_id' is not null or r->>'revision'<>'5' or r->>'source'<>'Graetz, volume 6' then raise exception 'deleting a notebook lost its note: %',r;end if;
 if public.save_my_research_notebook_note('16100000-0000-4000-8000-000000000103',4,'Ideas','Stale','Job 1:1','Body') is not null
  or public.delete_my_research_notebook_note('16100000-0000-4000-8000-000000000103',4) then raise exception 'stale pre-delete editor accepted';end if;
 if exists(select 1 from jsonb_array_elements(public.my_research_notebooks()->'notebooks') n where n->>'title'='Ideas') then raise exception 'stale save recreated a deleted notebook';end if;
end $$;
do $$declare a uuid:='16100000-0000-4000-8000-00000000000a';n uuid:='16100000-0000-4000-8000-000000000107';r jsonb;begin
 if public.save_my_research_note(n,0,a,'Keep','Job 1:1','Original source','Original body') is null then raise exception 'rename fixture failed';end if;
 if public.save_my_research_notebook(a,'Renamed','New description') is null then raise exception 'rename failed';end if;
 r:=public.my_research_notebook_note(n);
 if r->>'revision'<>'2' or r->>'notebook'<>'Renamed' or r->>'body'<>'Original body' or r->>'source'<>'Original source' then raise exception 'rename changed note content or failed to fence';end if;
 if public.save_my_research_notebook_note(n,1,'Sources','Stale','Job 1:1','Old body') is not null then raise exception 'stale pre-rename editor accepted';end if;
 if exists(select 1 from jsonb_array_elements(public.my_research_notebooks()->'notebooks') item where item->>'title'='Sources') then raise exception 'stale save recreated a renamed notebook';end if;
 if public.save_my_research_notebook(a,'Renamed','Description only') is null or public.my_research_notebook_note(n)->>'revision'<>'2' then raise exception 'description-only change invalidated note';end if;
 if public.save_my_research_note(n,2,a,'Keep','Job 1:1','Original source','Fresh body') is null then raise exception 'new revision could not save';end if;
end $$;
reset role;
-- An account and everything in its notebooks go together.
select set_config('request.jwt.claim.sub',pg_temp.u(2)::text,true);
select public.save_my_research_notebook('16100000-0000-4000-8000-00000000000d','Gone',''),public.save_my_research_note('16100000-0000-4000-8000-000000000106',0,'16100000-0000-4000-8000-00000000000d','Gone','','','');
delete from public.projects where slug='notebook-project-fixture';
delete from auth.users where id=pg_temp.u(2);
do $$begin if exists(select 1 from private.research_notebooks where user_id=pg_temp.u(2)) then raise exception 'notebook outlived its account';end if;end $$;
rollback;
