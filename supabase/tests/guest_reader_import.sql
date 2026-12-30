-- AUS-292: isolated rollback fixture. No guest auth records, no hosted writes.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
create function pg_temp.guest_actor(n int) returns uuid language sql immutable as $$select ('29200000-0000-4000-8000-00000000000'||n)::uuid$$;
create function pg_temp.guest_act(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.guest_actor(n)::text,true)$$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.guest_actor(n),'guest-import-'||n||'@example.invalid',case when n<3 then now() else null end from generate_series(1,3)n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.guest_actor(n),d.slug,d.version from generate_series(1,3)n cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values('guest-import-fixture','Guest import fixture',pg_temp.guest_actor(1)),('guest-import-other','Other owned project',pg_temp.guest_actor(1)),('guest-import-unconfirmed','Unconfirmed project',pg_temp.guest_actor(3));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.guest_actor(2),'editor' from public.projects where slug='guest-import-fixture';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='genesis' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'Gen.1.'||n,'א' from generate_series(1,3)n cross join public.chapters c join public.books b on b.id=c.book_id where b.slug='genesis' and c.number=1 on conflict do nothing;
select set_config('drashx.guest_import_project',id::text,true) from public.projects where slug='guest-import-fixture';
select set_config('drashx.guest_import_other',id::text,true) from public.projects where slug='guest-import-other';
select set_config('drashx.guest_import_unconfirmed',id::text,true) from public.projects where slug='guest-import-unconfirmed';
do $$declare r text; f text;begin
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'private.guest_reader_import_receipts','select,insert,update,delete') or has_table_privilege(r,'private.guest_reader_import_controls','select,insert,update,delete') then raise exception 'Direct guest import table grant';end if;
 end loop;
 foreach f in array array['public.guest_reader_import_available(bigint)','public.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text)','private.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text)'] loop
  if has_function_privilege('anon',f,'execute') or has_function_privilege('service_role',f,'execute') or not has_function_privilege('authenticated',f,'execute') then raise exception 'Wrong guest import function grant';end if;
 end loop;
end $$;
set local role authenticated; select pg_temp.guest_act(1);
do $$declare p bigint:=current_setting('drashx.guest_import_project')::bigint;begin
 if public.guest_reader_import_available(p) then raise exception 'Default-on import';end if;
 begin perform public.import_guest_reader_draft(p,'29200000-0000-4000-8000-000000000101',1,'commentary','genesis',1,1,3,'','Disabled');raise exception 'Default-off import allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
update private.guest_reader_import_controls set enabled=true where singleton;
set local role authenticated;select pg_temp.guest_act(1);
do $$declare p bigint:=current_setting('drashx.guest_import_project')::bigint; other bigint:=current_setting('drashx.guest_import_other')::bigint;
 cid uuid:='29200000-0000-4000-8000-000000000101'; nid uuid:='29200000-0000-4000-8000-000000000102'; bad uuid:='29200000-0000-4000-8000-000000000103'; r jsonb; draft_body text:=E'בְּרֵאשִׁית <script>\nἘν ἀρχῇ';
begin
 if not public.guest_reader_import_available(p) then raise exception 'Owner blocked';end if;
 r:=public.import_guest_reader_draft(p,cid,2,'commentary','genesis',1,1,3,'Test',draft_body);
 if r<>jsonb_build_object('id',cid,'revision',2,'accountId',auth.uid(),'projectId',p,'kind','commentary','status','committed') then raise exception 'Bad receipt';end if;
 if public.import_guest_reader_draft(p,cid,2,'commentary','genesis',1,1,3,'Test',draft_body)<>r then raise exception 'Retry receipt differs';end if;
 if (select count(*) from public.commentaries where project_id=p and author_id=auth.uid() and title='Test' and commentaries.body=draft_body)<>1 then raise exception 'Retry duplicated or changed text';end if;
 if not exists(select 1 from public.commentaries n join public.verses a on a.id=n.verse_id join public.verses e on e.id=n.end_verse_id where n.project_id=p and a.osis_id='Gen.1.1' and e.osis_id='Gen.1.3' and n.body_doc->'content'->0->'content'->0->>'text'='בְּרֵאשִׁית <script>') then raise exception 'Canonical span/plain text not preserved';end if;
 begin perform public.import_guest_reader_draft(p,cid,3,'commentary','genesis',1,1,3,'Test','Changed');raise exception 'Altered retry accepted';exception when serialization_failure then null;end;
 begin perform public.import_guest_reader_draft(other,cid,2,'commentary','genesis',1,1,3,'Test',draft_body);raise exception 'Cross-project duplicate accepted';exception when serialization_failure then null;end;
 begin perform public.import_guest_reader_draft(p,bad,1,'commentary','genesis',1,1,9999,'Bad','Missing');raise exception 'Missing range accepted';exception when invalid_parameter_value then null;end;
 begin perform public.import_guest_reader_draft(p,bad,1,'commentary','genesis',1,1,1,'Bad','{{fn:1}}');raise exception 'Unresolved footnote accepted';exception when invalid_parameter_value then null;end;
 r:=public.import_guest_reader_draft(p,nid,1,'note','genesis',1,2,2,'Private research','Private body');
 if public.import_guest_reader_draft(p,nid,1,'note','genesis',1,2,2,'Private research','Private body')<>r or public.my_research_notebook_note(nid)->>'body'<>'Private body' then raise exception 'Private note retry failed';end if;
 if exists(select 1 from public.commentaries where project_id=p and title='Private research') then raise exception 'Private note leaked to manuscript';end if;
end $$;
select pg_temp.guest_act(2);
do $$declare p bigint:=current_setting('drashx.guest_import_project')::bigint;begin
 if public.guest_reader_import_available(p) or public.my_research_notebook_note('29200000-0000-4000-8000-000000000102') is not null then raise exception 'Collaborator allowed or private notebook exposed';end if;
 begin perform public.import_guest_reader_draft(p,'29200000-0000-4000-8000-000000000101',2,'commentary','genesis',1,1,3,'Test','Stolen');raise exception 'Collaborator import allowed';exception when insufficient_privilege then null;end;
end $$;
select pg_temp.guest_act(3);
do $$begin if public.guest_reader_import_available(current_setting('drashx.guest_import_unconfirmed')::bigint) then raise exception 'Unconfirmed owner allowed';end if;end $$;
select pg_temp.guest_act(1);select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin if public.guest_reader_import_available(current_setting('drashx.guest_import_project')::bigint) then raise exception 'Anonymous auth owner allowed';end if;end $$;
reset role;select set_config('request.jwt.claims','{}',true);
insert into private.project_publications(project_id,published,title,consented_by,consented_at) values(current_setting('drashx.guest_import_project')::bigint,true,'Fixture',pg_temp.guest_actor(1),now());
set local role authenticated;
do $$begin if public.guest_reader_import_available(current_setting('drashx.guest_import_project')::bigint) then raise exception 'Published destination allowed';end if;end $$;
reset role;
do $$begin
 if (select count(*) from private.guest_reader_import_receipts where actor_id=pg_temp.guest_actor(1))<>2 then raise exception 'Receipt count wrong';end if;
 if (select count(*) from private.research_notebook_notes where user_id=pg_temp.guest_actor(1))<>1 then raise exception 'Notebook duplicate';end if;
end $$;
rollback;
