begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('41770900-0000-4000-8000-000000000001','support-owner@example.invalid',now()),
 ('41770900-0000-4000-8000-000000000002','support-admin@example.invalid',now()),
 ('41770900-0000-4000-8000-000000000003','support-viewer@example.invalid',now()),
 ('41770900-0000-4000-8000-000000000004','support-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '41770900-%';
insert into public.projects(slug,title,description,owner_id,created_at) values ('support-link-fixture','Support fixture','About fixture','41770900-0000-4000-8000-000000000001','2026-12-15T12:00:00Z');
select set_config('drashx.support.project',(select id::text from public.projects where slug='support-link-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level) values
(current_setting('drashx.support.project')::bigint,'41770900-0000-4000-8000-000000000002','viewer','admin'),
(current_setting('drashx.support.project')::bigint,'41770900-0000-4000-8000-000000000003','viewer','read_only');
update private.project_publication_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;begin
 if public.my_project_support(p) is not null or public.set_project_support(p,0,'https://example.org/') then raise exception 'default off';end if;
end $$;
reset role;
update private.project_support_controls set enabled=true;
do $$ begin
 if private.valid_project_support_url('https://example.org:99999999999999999999999999/') or private.valid_project_support_url('https://user@example.org/') or private.valid_project_support_url('http://127.0.0.1/') or private.valid_project_support_url('https://host.local/')
 or has_table_privilege('authenticated','private.project_support_links','SELECT') or has_function_privilege('anon','public.set_project_support(bigint,bigint,text)','EXECUTE') or has_function_privilege('service_role','public.my_project_support(bigint)','EXECUTE') then raise exception 'URL validation or direct grant';end if;
end $$;
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;id uuid;begin
 if public.my_project_support(p)->>'url'<>'' or not public.set_project_support(p,0,'https://example.org/support') or public.set_project_support(p,0,'https://example.org/stale') or public.set_project_support(p,1,'javascript:alert(1)') then raise exception 'owner/CAS/validation';end if;
 if (public.my_project_support(p)->>'published')::boolean then raise exception 'silently published';end if;
 if not public.set_my_project_publication_details(p,0,'Support fixture','About fixture',null,'2026-12-15',2,null,false) then raise exception 'publish fixture';end if;
 id:=(public.my_project_publication(p)->>'public_id')::uuid;perform set_config('drashx.support.id',id::text,true);
end $$;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;begin
 if public.my_project_support(p)->>'url'<>'https://example.org/support' or not public.set_project_support(p,1,'https://example.org/admin') then raise exception 'admin update';end if;
end $$;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000003',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;begin
 if public.my_project_support(p) is not null or public.set_project_support(p,2,'https://example.org/viewer') then raise exception 'viewer isolation';end if;
end $$;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000004',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;begin
 if public.my_project_support(p) is not null or public.set_project_support(p,2,'https://example.org/foreign') then raise exception 'foreign isolation';end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare id uuid:=current_setting('drashx.support.id')::uuid;begin
 if public.read_published_project(id)->>'support_url'<>'https://example.org/admin' or public.read_published_project(gen_random_uuid()) is not null then raise exception 'public projection';end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;id uuid:=current_setting('drashx.support.id')::uuid;begin
 if not public.set_project_support(p,2,'') then raise exception 'clear update';end if;
 if public.read_published_project(id)->>'support_url' is not null then raise exception 'clear projection';end if;
 if not public.set_project_support(p,3,'https://example.org/again') then raise exception 'reconfigure';end if;
 if not public.set_my_project_publication(p,false,1,'','',null) then raise exception 'withdraw';end if;
 if public.read_published_project(id) is not null then raise exception 'withdraw projection';end if;
end $$;
reset role;
-- Simulate a stale owner-bound support record without bypassing the core
-- immutable owner_id trigger. A future owner transfer must invalidate it.
update private.project_support_links set configured_owner='41770900-0000-4000-8000-000000000002' where project_id=current_setting('drashx.support.project')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','41770900-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;id uuid:=current_setting('drashx.support.id')::uuid;begin
 if public.my_project_support(p)->>'url'<>'' then raise exception 'stale owner URL shown in settings';end if;
 if not public.set_my_project_publication_details(p,2,'Support fixture','About fixture',null,'2026-12-15',2,null,false) then raise exception 'republish';end if;
 if public.read_published_project(id) is null or public.read_published_project(id)->>'support_url' is not null then raise exception 'stale owner URL shown publicly';end if;
end $$;
reset role;
update private.project_support_controls set enabled=false;
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.support.project')::bigint;begin
 if public.my_project_support(p) is not null or public.set_project_support(p,4,'https://example.org/no') then raise exception 'gate disabled writes';end if;
end $$;
reset role;
rollback;
