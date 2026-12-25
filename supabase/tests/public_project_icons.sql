-- #332: the public copy of a new project icon follows the owner's saves and approvals, and nothing else on the page moves.
-- Authenticated identity edits synchronize only the intentionally saved
-- public field. No bulk backfill, no unrelated draft disclosure.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('54164200-0000-4000-8000-000000000001','sync-owner@example.invalid',now()),
 ('54164200-0000-4000-8000-000000000002','sync-editor@example.invalid',now()),
 ('54164200-0000-4000-8000-000000000003','sync-viewer@example.invalid',now()),
 ('54164200-0000-4000-8000-000000000004','sync-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '54164200-%';
insert into public.projects(slug,title,description,owner_id,created_at) values
 ('icon-sync-public','Approved name','Approved About','54164200-0000-4000-8000-000000000001','2026-12-15T12:00:00Z'),
 ('icon-sync-private','Private name','Private About','54164200-0000-4000-8000-000000000001','2026-12-15T12:00:00Z');
select set_config('drashx.sync.public',(select id::text from public.projects where slug='icon-sync-public'),true);
select set_config('drashx.sync.private',(select id::text from public.projects where slug='icon-sync-private'),true);
insert into public.project_members(project_id,user_id,role,access_level) values
 (current_setting('drashx.sync.public')::bigint,'54164200-0000-4000-8000-000000000002','editor','full_editor'),
 (current_setting('drashx.sync.public')::bigint,'54164200-0000-4000-8000-000000000003','viewer','read_only');
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,suffix,osis_id,original_text)
select c.id,1,'','Gen.1.1','fixture' from public.books b join public.chapters c on c.book_id=b.id and c.number=1 where b.osis_code='Gen' on conflict do nothing;
update private.project_publication_controls set enabled=true;
update private.project_public_scope_controls set enabled=true;
select set_config('drashx.sync.scope',private.project_scope_snapshot(current_setting('drashx.sync.public')::bigint,array['torah'],true,true,false)::text,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; st jsonb;begin
 st:=public.my_project_publication(p);
 if st->'identity_auto_sync' is distinct from 'true'::jsonb then raise exception 'capability absent';end if;
 if not public.set_my_project_publication_scoped(p,0,'Approved name','Approved About',null,'2026-12-15',2,st->'current_progress',true,array['torah'],true,true,false,current_setting('drashx.sync.scope')::jsonb) then raise exception 'initial consent failed';end if;
 perform set_config('drashx.sync.id',public.my_project_publication(p)->>'public_id',true);
end $$;
reset role;
select set_config('drashx.sync.snapshot',(select to_jsonb(s)::text from private.project_publications s where project_id=current_setting('drashx.sync.public')::bigint),true);
-- Privileged fixture simulates historical unpublished edits from before migration; no sync.
update public.projects set title='Historical draft title',description='Historical draft About' where id=current_setting('drashx.sync.public')::bigint;
insert into public.project_icons(project_id,shape,fill,symbol,letter) values(current_setting('drashx.sync.public')::bigint,'scroll','solid','letter','H');
select set_config('drashx.sync.icon',private.project_public_icon(current_setting('drashx.sync.public')::bigint)::text,true);
insert into public.commentaries(project_id,verse_id,author_id,sort_order,body)
select p.id,v.id,p.owner_id,0,'Private writing' from public.projects p join public.verses v on v.osis_id='Gen.1.1' where p.id=current_setting('drashx.sync.public')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000001',true);
-- Explicit same icon Save reconciles icon alone; title/About remain historic approved.
update public.project_icons set letter='H' where project_id=current_setting('drashx.sync.public')::bigint;
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; r jsonb:=public.read_published_project(current_setting('drashx.sync.id')::uuid);begin
 if r->'icon' is distinct from current_setting('drashx.sync.icon')::jsonb or r->>'title'<>'Approved name' or r->>'about'<>'Approved About' or (public.my_project_publication(p)->>'revision')::int<>2 then raise exception 'same icon Save changed wrong fields %',r;end if;
end $$;
-- Viewer/foreign denied by RLS and RPC. Authorized editor title save syncs title only.
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000003',true);
update public.projects set title='Viewer edit' where id=current_setting('drashx.sync.public')::bigint;
do $$ begin if public.sync_my_saved_project_identity(current_setting('drashx.sync.public')::bigint,'description','"Historical draft About"') then raise exception 'viewer sync';end if;end $$;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000004',true);
update public.projects set title='Foreign edit' where id=current_setting('drashx.sync.public')::bigint;
do $$ begin if public.sync_my_saved_project_identity(current_setting('drashx.sync.public')::bigint,'title','"Historical draft title"') then raise exception 'foreign sync';end if;end $$;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000002',true);
update public.projects set title='New public title' where id=current_setting('drashx.sync.public')::bigint and title='Historical draft title';
-- A stale field CAS updates nothing.
update public.projects set title='Stale title' where id=current_setting('drashx.sync.public')::bigint and title='Historical draft title';
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; r jsonb:=public.read_published_project(current_setting('drashx.sync.id')::uuid);begin
 if r->>'title'<>'New public title' or r->>'about'<>'Approved About' or r->'icon' is distinct from current_setting('drashx.sync.icon')::jsonb then raise exception 'title leaked unrelated fields';end if;
 if public.set_my_project_public_icon(p,3,current_setting('drashx.sync.icon')::jsonb,null)
  or public.set_my_project_publication_options(p,3,null,false,null,null,null,null,null) then raise exception 'editor owner-only action';end if;
end $$;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000001',true);
-- Public option settings never leak historical About and stay revision-checked.
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; r jsonb;begin
 if public.set_my_project_publication_options(p,2,null,true,null,null,null,null,null)
  or public.set_my_project_publication_options(p,3,'{"verses":99,"commentary":0,"articles":0}',true,null,null,null,null,null) then raise exception 'stale or forged option review';end if;
 if not public.set_my_project_publication_options(p,3,null,true,null,null,null,null,null) then raise exception 'option review failed';end if;
 r:=public.read_published_project(current_setting('drashx.sync.id')::uuid);
 if r->>'about'<>'Approved About' or r->'scope_summary' is distinct from current_setting('drashx.sync.scope')::jsonb then raise exception 'option review leaked draft or removed scope';end if;
 if public.sync_my_saved_project_identity(p,'description','"Stale"') then raise exception 'stale same-value sync';end if;
 if not public.sync_my_saved_project_identity(p,'description','"Historical draft About"') then raise exception 'explicit same-value About Save rejected';end if;
end $$;
-- About update too long aborts instead of hiding/truncating on an active public project.
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint;begin
 begin update public.projects set description=repeat('x',2001) where id=p; raise exception 'oversize public About accepted';
 exception when sqlstate '22023' then null;end;
 if (select description from public.projects where id=p)<>'Historical draft About' then raise exception 'oversize private value saved';end if;
end $$;
-- Explicit reset, including already-automatic no-row reset.
delete from public.project_icons where project_id=current_setting('drashx.sync.public')::bigint;
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint;begin
 if public.read_published_project(current_setting('drashx.sync.id')::uuid)->'icon' is distinct from 'null'::jsonb then raise exception 'reset not reflected';end if;
end $$;
reset role;
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; old jsonb:=current_setting('drashx.sync.snapshot')::jsonb; nowrow jsonb;begin
 select to_jsonb(s) into nowrow from private.project_publications s where project_id=p;
 -- Progress intentionally hidden by settings; every other approved nonidentity
 -- field (including consent attribution/time, scope, works) remains exact.
 if nowrow-'icon'-'title'-'about'-'revision'-'progress' is distinct from old-'icon'-'title'-'about'-'revision'-'progress' then raise exception 'unrelated projection changed';end if;
 if nowrow->'revision' is distinct from '6'::jsonb then raise exception 'unexpected revision count %',nowrow->'revision';end if;
 if has_function_privilege('anon','public.sync_my_saved_project_identity(bigint,text,jsonb)','EXECUTE')
  or has_function_privilege('service_role','public.sync_my_saved_project_identity(bigint,text,jsonb)','EXECUTE')
  or has_function_privilege('anon','public.set_my_project_publication_options(bigint,bigint,jsonb,boolean,text[],boolean,boolean,boolean,jsonb)','EXECUTE') then raise exception 'excess grant';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164200-0000-4000-8000-000000000001',true);
-- Private and withdrawn remain private, and their normal edit rules stay intact.
update public.projects set title='Private new name',description=repeat('x',2500) where id=current_setting('drashx.sync.private')::bigint;
do $$ declare p bigint:=current_setting('drashx.sync.public')::bigint; q bigint:=current_setting('drashx.sync.private')::bigint;begin
 if (public.my_project_publication(q)->>'published')::boolean or (public.my_project_publication(q)->>'revision')::int<>0 then raise exception 'private project auto published';end if;
 if not public.set_my_project_publication(p,false,6,'','',null) then raise exception 'withdraw failed';end if;
end $$;
update public.projects set description='After withdrawal' where id=current_setting('drashx.sync.public')::bigint;
do $$ begin if public.read_published_project(current_setting('drashx.sync.id')::uuid) is not null then raise exception 'withdrawal undone';end if;end $$;
reset role;
rollback;
-- #541 disposable native regression: exact icon-only consent, no changes to
-- other snapshot data even when the current private project has diverged.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('54164100-0000-4000-8000-000000000001','icon-owner@example.invalid',now()),
 ('54164100-0000-4000-8000-000000000002','icon-admin@example.invalid',now()),
 ('54164100-0000-4000-8000-000000000003','icon-foreign@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
 where u.id::text like '54164100-%';
insert into public.projects(slug,title,description,owner_id,created_at) values
 ('public-icon-fixture','Approved name','Approved About','54164100-0000-4000-8000-000000000001','2026-12-15T12:00:00Z');
select set_config('drashx.icon.project',(select id::text from public.projects where slug='public-icon-fixture'),true);
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.icon.project')::bigint,'54164100-0000-4000-8000-000000000002','viewer','admin');
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,suffix,osis_id,original_text)
select c.id,1,'','Gen.1.1','fixture' from public.books b join public.chapters c on c.book_id=b.id and c.number=1 where b.osis_code='Gen' on conflict do nothing;
update private.project_publication_controls set enabled=true;
update private.project_public_scope_controls set enabled=true;
select set_config('drashx.icon.scope',private.project_scope_snapshot(current_setting('drashx.icon.project')::bigint,array['torah'],true,true,false)::text,true);
-- Test real scope approval and separately enabled public work.
set local role authenticated;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; state jsonb;begin
 if public.set_my_project_public_icon(p,0,null,null) then raise exception 'private project accepted';end if;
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
insert into public.project_icons(project_id,shape,fill,symbol,letter)
values(current_setting('drashx.icon.project')::bigint,'scroll','solid','letter','N');
select set_config('drashx.icon.badge',private.project_public_icon(current_setting('drashx.icon.project')::bigint)::text,true);
do $$ begin
 if has_function_privilege('anon','public.set_my_project_public_icon(bigint,bigint,jsonb,jsonb)','EXECUTE')
 or has_function_privilege('service_role','public.set_my_project_public_icon(bigint,bigint,jsonb,jsonb)','EXECUTE') then raise exception 'excess grant';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_public_icon(p,1,null,b) then raise exception 'admin accepted';end if;
end $$;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000003',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_public_icon(p,1,null,b) then raise exception 'foreign accepted';end if;
end $$;
reset role;
update private.project_publication_controls set enabled=false;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_public_icon(p,1,null,b) then raise exception 'disabled publication accepted';end if;
end $$;
reset role;
update private.project_publication_controls set enabled=true;
delete from public.legal_acceptances where user_id='54164100-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_public_icon(p,1,null,b) then raise exception 'missing legal acceptance allowed';end if;
end $$;
reset role;
insert into public.legal_acceptances(user_id,slug,version)
select '54164100-0000-4000-8000-000000000001',d.slug,d.version from
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if public.set_my_project_public_icon(p,0,null,b) or public.set_my_project_public_icon(p,1,b,b)
  or public.set_my_project_public_icon(p,1,null,null) or public.set_my_project_public_icon(p,1,null,'{}'::jsonb) then raise exception 'stale or forged review accepted';end if;
 if not public.set_my_project_public_icon(p,1,null,b) then raise exception 'valid icon-only review rejected';end if;
 if public.set_my_project_public_icon(p,2,b,b) or public.set_my_project_public_icon(p,1,null,b) then raise exception 'noop/replay accepted';end if;
end $$;
reset role;
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb; prior jsonb:=current_setting('drashx.icon.prior')::jsonb; actual jsonb;begin
 select to_jsonb(s) into actual from private.project_publications s where project_id=p;
 if actual-'icon'-'revision' is distinct from prior-'icon'-'revision' or actual->'icon' is distinct from b or actual->'revision' is distinct from '2'::jsonb then raise exception 'non-icon snapshot changed';end if;
 if prior->'scope_snapshot' = 'null'::jsonb then raise exception 'scope fixture missing';end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare r jsonb:=public.read_published_project(current_setting('drashx.icon.public')::uuid); prior jsonb:=current_setting('drashx.icon.prior')::jsonb;begin
 if r->>'title'<>'Approved name' or r->>'about'<>'Approved About' or r->'icon' is distinct from current_setting('drashx.icon.badge')::jsonb
  or r->'progress' is distinct from prior->'progress' or r->'scope_summary' is distinct from prior->'scope_snapshot' or r::text like '%Still private%' then raise exception 'public projection wrong';end if;
end $$;
reset role;
-- Removal of a custom icon is also separately reviewed, with null rendering
-- the last approved title's automatic badge, not the unreviewed private title.
delete from public.project_icons where project_id=current_setting('drashx.icon.project')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','54164100-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; b jsonb:=current_setting('drashx.icon.badge')::jsonb;begin
 if not public.set_my_project_public_icon(p,2,b,null) then raise exception 'reset review rejected';end if;
 if not public.set_my_project_publication(p,false,3,'','',null) or public.set_my_project_public_icon(p,4,null,b) then raise exception 'withdrawal broken';end if;
end $$;
-- Publishing takes the icon the owner has at that moment. Hiding the page removes the copy.
insert into public.project_icons(project_id,shape,symbol) values(current_setting('drashx.icon.project')::bigint,'circle','dove');
do $$ declare p bigint:=current_setting('drashx.icon.project')::bigint; st jsonb:=public.my_project_publication(p);begin
 if st->'published_icon' is distinct from 'null'::jsonb or st->'current_icon'->>'symbol' is distinct from 'dove' then raise exception 'state wrong %',st;end if;
 if not public.set_my_project_publication_details(p,4,st->>'current_title',st->>'current_about',st->'current_badge','2026-12-15',1,null,false) then
  if not public.set_my_project_publication_details(p,4,st->>'current_title',st->>'current_about',null,'2026-12-15',1,null,false) then raise exception 'republish failed';end if;end if;
 if public.read_published_project(current_setting('drashx.icon.public')::uuid)->'icon'->>'symbol' is distinct from 'dove' then raise exception 'published without its icon';end if;
 if not public.set_my_project_publication(p,false,5,'','',null) then raise exception 'hide failed';end if;
end $$;
reset role;
do $$ begin if (select icon from private.project_publications where project_id=current_setting('drashx.icon.project')::bigint) is not null then raise exception 'hidden page kept its icon';end if;end $$;
rollback;
