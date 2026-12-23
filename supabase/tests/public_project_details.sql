-- Disposable native SQL regression; no hosted activation.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('41741700-0000-4000-8000-000000000001','project-owner@example.invalid',now()),
 ('41741700-0000-4000-8000-000000000002','project-member@example.invalid',now()),
 ('41741700-0000-4000-8000-000000000003','project-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d
 where u.id in ('41741700-0000-4000-8000-000000000001','41741700-0000-4000-8000-000000000002','41741700-0000-4000-8000-000000000003');
insert into public.projects(slug,title,description,owner_id,created_at) values
 ('project-details-private-fixture','Fixture title','Reviewed About','41741700-0000-4000-8000-000000000001','2026-12-15T12:00:00Z');
select set_config('drashx.public.details.project',(select id::text from public.projects where slug='project-details-private-fixture'),true);
insert into public.project_members(project_id,user_id,role) values(current_setting('drashx.public.details.project')::bigint,'41741700-0000-4000-8000-000000000002','viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub','41741700-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.public.details.project')::bigint;begin
 if public.my_project_public_page_path(p) is distinct from '/published-projects/private' or
 public.set_my_project_publication_details(p,0,'Fixture title','Reviewed About',null,'2026-12-15',1,null,false) then raise exception 'default-off gate failed';end if;
end $$;
reset role;
update private.project_publication_controls set enabled=true;
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.public.details.project')::bigint; id uuid;begin
 if public.set_my_project_publication(p,true,0,'Fixture title','Reviewed About',null)
 or public.set_my_project_publication_details(p,0,'Fixture title','Reviewed About',null,'2026-12-15',99,null,false)
 or not public.set_my_project_publication_details(p,0,'Fixture title','Reviewed About',null,'2026-12-15',1,null,false) then raise exception 'reviewed publish gate failed';end if;
 id:=(public.my_project_publication(p)->>'public_id')::uuid;perform set_config('drashx.public.details.id',id::text,true);
end $$;
select set_config('request.jwt.claim.sub','41741700-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.public.details.project')::bigint;id text:=current_setting('drashx.public.details.id');begin
 if public.my_project_public_page_path(p) is distinct from '/published-projects/'||id or public.my_project_publication(p) is not null then raise exception 'member projection boundary failed';end if;
end $$;
select set_config('request.jwt.claim.sub','41741700-0000-4000-8000-000000000003',true);
do $$ begin if public.my_project_public_page_path(current_setting('drashx.public.details.project')::bigint) is not null then raise exception 'foreign path disclosure';end if;end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare id uuid:=current_setting('drashx.public.details.id')::uuid; r jsonb:=public.read_published_project(id);begin
 if r is null or r->>'title'<>'Fixture title' or r->>'start_date'<>'2026-12-15' or (r->>'collaborator_count')::int<>1 or
 r->'progress'<>'null'::jsonb or (r->>'show_public_works')::boolean or r ?| array['project_id','owner_id','slug','member_ids'] or
 public.read_published_project(gen_random_uuid()) is not null then raise exception 'public allowlist failed';end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','41741700-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.public.details.project')::bigint; id uuid:=current_setting('drashx.public.details.id')::uuid;begin
 if not public.set_my_project_publication(p,false,1,'','',null) then raise exception 'withdrawal failed';end if;
 if public.read_published_project(id) is not null or public.my_project_public_page_path(p) is distinct from '/published-projects/'||id::text then raise exception 'stable opaque path failed';end if;
end $$;
reset role;
rollback;
