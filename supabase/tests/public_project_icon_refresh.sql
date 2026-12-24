-- #541 disposable native regression: exact icon-only consent, no changes to
-- other snapshot data even when the current private project has diverged.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('54154100-0000-4000-8000-000000000001','icon-owner@example.invalid',now()),
 ('54154100-0000-4000-8000-000000000002','icon-admin@example.invalid',now()),
 ('54154100-0000-4000-8000-000000000003','icon-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
 where u.id::text like '54154100-%';
insert into public.projects(slug,title,description,owner_id,created_at) values
 ('icon-only-fixture','Approved name','Approved About','54154100-0000-4000-8000-000000000001','2026-12-15T12:00:00Z');
select set_config('drashx.icon.project',(select id::text from public.projects where slug='icon-only-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.icon.project')::bigint,'54154100-0000-4000-8000-000000000002','viewer','admin');
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,suffix,osis_id,original_text)
select c.id,1,'','Gen.1.1','fixture' from public.books b join public.chapters c on c.book_id=b.id and c.number=1 where b.osis_code='Gen' on conflict do nothing;
update private.project_publication_controls set enabled=true;
update private.project_public_scope_controls set enabled=true;
select set_config('drashx.icon.scope',private.project_scope_snapshot(current_setting('drashx.icon.project')::bigint,array['torah'],true,true,false)::text,true);
-- Test real scope approval and separately enabled public work.
set local role authenticated;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; state jsonb;begin
 if public.set_my_project_publication_icon(p,0,null,null) then raise exception 'private project accepted';end if;
 state:=public.my_project_publication(p);
 if state->'icon_refresh_ready' is distinct from 'true'::jsonb then raise exception 'capability missing';end if;
 if not public.set_my_project_publication_scoped(p,0,'Approved name','Approved About',null,'2026-12-15',1,state->'current_progress',true,array['torah'],true,true,false,current_setting('drashx.icon.scope')::jsonb) then raise exception 'fixture publication';end if;
 perform set_config('drashx.icon.public',(public.my_project_publication(p)->>'public_id'),true);
end $$;
reset role;
select set_config('drashx.icon.prior',(select to_jsonb(s)::text from private.project_publications s where project_id=current_setting('drashx.icon.project')::bigint),true);
update public.projects set title='Still private title',description='Still private About' where id=current_setting('drashx.icon.project')::bigint;
insert into public.commentaries(project_id,verse_id,author_id,sort_order,body)
select p.id,v.id,p.owner_id,0,'Still private commentary' from public.projects p join public.verses v on v.osis_id='Gen.1.1' where p.id=current_setting('drashx.icon.project')::bigint;
insert into public.project_badges(project_id,shape,fill,symbol,ink,letter)
values(current_setting('drashx.icon.project')::bigint,'folder','teal','letter','forest','N');
select set_config('drashx.icon.badge',private.project_public_badge(current_setting('drashx.icon.project')::bigint)::text,true);
do $$ begin
 if has_function_privilege('anon','public.set_my_project_publication_icon(bigint,bigint,jsonb,jsonb)','EXECUTE')
 or has_function_privilege('service_role','public.set_my_project_publication_icon(bigint,bigint,jsonb,jsonb)','EXECUTE') then raise exception 'excess grant';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_publication_icon(p,1,null,b) then raise exception 'admin accepted';end if;
end $$;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000003',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_publication_icon(p,1,null,b) then raise exception 'foreign accepted';end if;
end $$;
reset role;
update private.project_publication_controls set enabled=false;
set local role authenticated;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_publication_icon(p,1,null,b) then raise exception 'disabled publication accepted';end if;
end $$;
reset role;
update private.project_publication_controls set enabled=true;
delete from public.legal_acceptances where user_id='54154100-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_publication_icon(p,1,null,b) then raise exception 'missing legal acceptance allowed';end if;
end $$;
reset role;
insert into public.legal_acceptances(user_id,slug,version)
select '54154100-0000-4000-8000-000000000001',d.slug,d.version from
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
set local role authenticated;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_publication_icon(p,0,null,b) or public.set_my_project_publication_icon(p,1,b,b)
  or public.set_my_project_publication_icon(p,1,null,null) or public.set_my_project_publication_icon(p,1,null,'{}'::jsonb) then raise exception 'stale or forged review accepted';end if;
 if not public.set_my_project_publication_icon(p,1,null,b) then raise exception 'valid icon-only review rejected';end if;
 if public.set_my_project_publication_icon(p,2,b,b) or public.set_my_project_publication_icon(p,1,null,b) then raise exception 'noop/replay accepted';end if;
end $$;
reset role;
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb; prior jsonb:=current_setting('drashx.icon.prior')::jsonb; actual jsonb;begin
 select to_jsonb(s) into actual from private.project_publications s where project_id=p;
 if actual-'badge'-'revision' is distinct from prior-'badge'-'revision' or actual->'badge' is distinct from b or actual->'revision' is distinct from '2'::jsonb then raise exception 'non-icon snapshot changed';end if;
 if prior->'scope_snapshot' = 'null'::jsonb then raise exception 'scope fixture missing';end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare r jsonb:=public.read_published_project(current_setting('drashx.icon.public')::uuid); prior jsonb:=current_setting('drashx.icon.prior')::jsonb;begin
 if r->>'title'<>'Approved name' or r->>'about'<>'Approved About' or r->'badge' is distinct from current_setting('drashx.icon.badge')::jsonb
  or r->'progress' is distinct from prior->'progress' or r->'scope_summary' is distinct from prior->'scope_snapshot' or r::text like '%Still private%' then raise exception 'public projection wrong';end if;
end $$;
reset role;
-- Removal of a custom icon is also separately reviewed, with null rendering
-- the last approved title's automatic badge, not the unreviewed private title.
delete from public.project_badges where project_id=current_setting('drashx.icon.project')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','54154100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if not public.set_my_project_publication_icon(p,2,b,null) then raise exception 'reset review rejected';end if;
 if not public.set_my_project_publication(p,false,3,'','',null) or public.set_my_project_publication_icon(p,4,null,b) then raise exception 'withdrawal broken';end if;
end $$;
reset role;
rollback;
