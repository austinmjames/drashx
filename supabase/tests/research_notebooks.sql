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
  if has_table_privilege(role_name,'private.research_notebook_notes','select') or has_table_privilege(role_name,'private.research_notebook_notes','insert') or has_table_privilege(role_name,'private.research_notebook_notes','update') or has_table_privilege(role_name,'private.research_notebook_notes','delete') then raise exception 'direct notebook table grant: %',role_name;end if;
 end loop;
 foreach function_name in array array['public.my_research_notebook_notes(text,integer)','public.my_research_notebook_note(uuid)','public.save_my_research_notebook_note(uuid,bigint,text,text,text,text)','public.delete_my_research_notebook_note(uuid,bigint)'] loop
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
reset role;
rollback;
