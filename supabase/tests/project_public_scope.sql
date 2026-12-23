begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values ('41773500-0000-4000-8000-000000000001','scope-owner@example.invalid',now()),('41773500-0000-4000-8000-000000000002','scope-admin@example.invalid',now()),('41773500-0000-4000-8000-000000000003','scope-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '41773500-%';
insert into public.projects(slug,title,description,owner_id,created_at) values('scope-fixture','Scope fixture','Reviewed scope','41773500-0000-4000-8000-000000000001','2026-12-15T00:00:00Z'),('scope-foreign','Foreign','Private','41773500-0000-4000-8000-000000000003','2026-12-15T00:00:00Z');
select set_config('drashx.scope.project',(select id::text from public.projects where slug='scope-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.scope.project')::bigint,'41773500-0000-4000-8000-000000000002','viewer','admin');
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code in ('Exod','Matt') on conflict do nothing;
insert into public.verses(chapter_id,number,suffix,osis_id,original_text) select c.id,n,'',b.osis_code||'.1.'||n,'fixture' from public.books b join public.chapters c on c.book_id=b.id and c.number=1 cross join lateral generate_series(1,case when b.osis_code='Matt' then 4 else 2 end)n where b.osis_code in ('Exod','Matt') on conflict do nothing;
insert into public.commentaries(project_id,verse_id,end_verse_id,author_id,sort_order,body) select p.id,a.id,z.id,p.owner_id,0,'Private span' from public.projects p join public.verses a on a.osis_id='Gen.1.1' join public.verses z on z.osis_id='Gen.1.2' where p.slug='scope-fixture';
insert into public.project_verse_translations(project_id,verse_id,body,updated_by,is_edited) select p.id,v.id,'Private translation',p.owner_id,true from public.projects p join public.verses v on v.osis_id in('Gen.1.1','Matt.1.1') where p.slug='scope-fixture';
insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) select p.id,w.id,case w.slug when 'tanakh' then 'Fixture Hebrew' else 'Fixture Greek' end,'standard' from public.projects p cross join public.works w where p.slug='scope-fixture' and w.slug in ('tanakh','nt');
update private.named_translation_controls set enabled=true;
update private.project_publication_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','41773500-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;begin if public.my_project_scope_catalog(p) is not null then raise exception 'default-off catalog';end if;end $$;
reset role;
update private.project_public_scope_controls set enabled=true;
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;reviewed jsonb;gen text;begin
 select 'book:'||id into gen from public.books where osis_code='Gen';
 reviewed:=private.project_scope_snapshot(p,array['torah','new-testament'],true,true,true);
 if reviewed->'total' is distinct from '{"covered":3,"total":8}'::jsonb then raise exception 'weighted distinct counts %',reviewed;end if;
 if reviewed->'items'->0->>'translation'<>'Fixture Hebrew' or reviewed->'items'->1->>'translation'<>'Fixture Greek' then raise exception 'scope related translation names %',reviewed;end if;
 if private.project_scope_snapshot(p,array['tanakh',gen],true,true,false) is not null or private.project_scope_snapshot(p,array['torah','torah'],true,true,false) is not null or private.project_scope_snapshot(p,array['unknown'],true,true,false) is not null or private.project_scope_snapshot(p,array[]::text[],true,true,false) is not null then raise exception 'overlap or unknown scope';end if;
 if private.project_scope_snapshot(p,array['new-testament'],false,true,false)->'items'<>'[]'::jsonb or private.project_scope_snapshot(p,array['new-testament'],true,false,false)->'total'<>'null'::jsonb then raise exception 'independent visibility';end if;
 perform set_config('drashx.scope.reviewed',reviewed::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','41773500-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;begin
 if public.my_project_scope_catalog(p) is not null or public.set_my_project_publication_scoped(p,0,'Scope fixture','Reviewed scope',null,'2026-12-15',1,null,false,array['torah','new-testament'],true,true,true,current_setting('drashx.scope.reviewed')::jsonb) then raise exception 'admin denied owner consent';end if;
end $$;
select set_config('request.jwt.claim.sub','41773500-0000-4000-8000-000000000003',true);
do $$ begin if public.my_project_scope_catalog(current_setting('drashx.scope.project')::bigint) is not null then raise exception 'foreign denied';end if;end $$;
select set_config('request.jwt.claim.sub','41773500-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;reviewed jsonb:=current_setting('drashx.scope.reviewed')::jsonb;id uuid;begin
 if public.my_project_scope_catalog(p) is null or public.set_my_project_publication_scoped(p,0,'Scope fixture','Reviewed scope',null,'2026-12-15',1,null,false,array['torah','new-testament'],true,true,true,'{}') then raise exception 'review exactness';end if;
 if not public.set_my_project_publication_scoped(p,0,'Scope fixture','Reviewed scope',null,'2026-12-15',1,null,false,array['torah','new-testament'],true,true,true,reviewed) then raise exception 'explicit scoped publication';end if;
 id:=(public.my_project_publication(p)->>'public_id')::uuid;perform set_config('drashx.scope.public',id::text,true);
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare id uuid:=current_setting('drashx.scope.public')::uuid;r jsonb;begin
 r:=public.read_published_project(id);
 if r->'scope_summary' is distinct from current_setting('drashx.scope.reviewed')::jsonb or r::text like '%Private translation%' or r::text like '%Private span%' or r::text like '%scope_keys%' or has_function_privilege('anon','public.my_project_scope_catalog(bigint)','EXECUTE') then raise exception 'projection leak or mismatch %',r;end if;
end $$;
reset role;
-- Later edits are private until explicit owner review again.
update private.project_named_translation_editions set display_name='Unreviewed new label' where project_id=current_setting('drashx.scope.project')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','41773500-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;id uuid:=current_setting('drashx.scope.public')::uuid;begin
 if public.read_published_project(id)->'scope_summary' is distinct from current_setting('drashx.scope.reviewed')::jsonb then raise exception 'snapshot changed automatically';end if;
 if public.set_my_project_publication_scoped(p,1,'Scope fixture','Reviewed scope',null,'2026-12-15',1,null,false,array['torah','new-testament'],true,true,true,current_setting('drashx.scope.reviewed')::jsonb) then raise exception 'stale scope review accepted';end if;
 if not public.set_my_project_publication_details(p,1,'Scope fixture','Reviewed scope',null,'2026-12-15',1,null,false) then raise exception 'legacy updates';end if;
 if public.read_published_project(id)->'scope_summary'<>'null'::jsonb then raise exception 'legacy update retained stale scope';end if;
 if not public.set_my_project_publication(p,false,2,'','',null) then raise exception 'withdraw';end if;
 if public.read_published_project(id) is not null then raise exception 'hidden scope leak';end if;
end $$;
reset role;
-- Optional family migration is independently default-off and later ordered.
do $$ declare p bigint:=current_setting('drashx.scope.project')::bigint;f bigint;readback jsonb;begin
 if to_regclass('private.project_translation_families') is not null then
  execute 'update private.project_translation_family_controls set enabled=true';
  execute 'insert into private.project_translation_families(project_id,display_name) values($1,$2) returning id' into f using p,'Approved combined family';
  execute 'insert into private.project_translation_family_members(project_id,edition_id,family_id) select project_id,id,$2 from private.project_named_translation_editions where project_id=$1' using p,f;
  readback:=private.project_scope_snapshot(p,array['torah','new-testament'],true,true,true);
  if readback->'items'->0->>'translation'<>'Approved combined family' or readback->'items'->1->>'translation'<>'Approved combined family' then raise exception 'family label mismatch %',readback;end if;
  execute 'update private.project_translation_family_controls set enabled=false';
  readback:=private.project_scope_snapshot(p,array['torah','new-testament'],true,true,true);
  if readback->'items'->0->>'translation'='Approved combined family' then raise exception 'dormant family label exposed';end if;
 end if;
end $$;
rollback;
