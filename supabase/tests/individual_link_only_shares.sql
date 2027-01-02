-- Synthetic data only. All writes roll back.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','link-owner@example.invalid',now()),
 ('72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','link-author@example.invalid',now()),
 ('72cccccc-cccc-4ccc-cccc-cccccccccccc','link-outsider@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version)
select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d
 where u.id in ('72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','72cccccc-cccc-4ccc-cccc-cccccccccccc');
insert into public.projects(slug,title,owner_id) values ('link-share-private-fixture','Private project identity','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
select set_config('drashx.share.project',id::text,true) from public.projects where slug='link-share-private-fixture';
insert into public.project_members(project_id,user_id,role,access_level)
values(current_setting('drashx.share.project')::bigint,'72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','editor','full_editor');
insert into public.commentaries(project_id,verse_id,author_id,sort_order,title,body)
select current_setting('drashx.share.project')::bigint,id,'72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'::uuid,0,null,'Only this note' from public.verses where osis_id='Gen.1.1';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,title,body)
select current_setting('drashx.share.project')::bigint,id,'72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'::uuid,1,'Sibling secret','Never share this sibling' from public.verses where osis_id='Gen.1.1';
select set_config('drashx.share.note',id::text,true) from public.commentaries where project_id=current_setting('drashx.share.project')::bigint and body='Only this note';
insert into public.chapter_intro_articles(project_id,scope,title,body,position,credit_author_id)
values(current_setting('drashx.share.project')::bigint,'project','Shared article','Only this article',0,'72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');
select set_config('drashx.share.article',id::text,true) from public.chapter_intro_articles where project_id=current_setting('drashx.share.project')::bigint and body='Only this article';
set local role authenticated;
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare
 p bigint:=current_setting('drashx.share.project')::bigint;
 n bigint:=current_setting('drashx.share.note')::bigint;
 h text:=public.my_link_share(p,'commentary',n)->>'source_hash';
begin
 if h is null then raise exception 'author review unavailable'; end if;
 if public.link_share_available() or public.submit_link_share(p,'commentary',n,0,h,null,null,null,true) is not null then raise exception 'default closed gate failed';end if;
end $$;
reset role;
do $$ begin
 if has_table_privilege('anon','private.work_link_shares','SELECT') or has_table_privilege('authenticated','private.work_link_shares','SELECT') then raise exception 'snapshot tables directly available';end if;
end $$;
update private.link_share_controls set enabled=true;
-- Even with the independent indexed-publication controls on, an unlisted share must not enter them.
update private.project_publication_controls set enabled=true;
update private.work_publication_controls set enabled=true;

set local role authenticated;
select set_config('request.jwt.claim.sub','72cccccc-cccc-4ccc-cccc-cccccccccccc',true);
do $$ begin
 if jsonb_array_length(public.project_link_shares(current_setting('drashx.share.project')::bigint))<>0 then raise exception 'foreign inventory disclosure';end if;
 if public.my_link_share(current_setting('drashx.share.project')::bigint,'commentary',current_setting('drashx.share.note')::bigint) is not null then raise exception 'outsider source disclosure'; end if;
end $$;
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;
 h text:=public.my_link_share(p,'commentary',n)->>'source_hash'; t uuid;
begin
 if public.submit_link_share(p,'commentary',n,0,h,null,null,null,false) is not null
 or public.submit_link_share(p,'commentary',n,1,h,null,null,null,true) is not null
 or public.submit_link_share(p,'commentary',n,0,'wrong',null,null,null,true) is not null
 or public.submit_link_share(p,'commentary',n,0,h,null,'bad tag',null,true) is not null then raise exception 'invalid submission accepted';end if;
 t:=public.submit_link_share(p,'commentary',n,0,h,'Approved author','ChosenProject','Judaism',true);
 if t is null or public.read_link_share(t) is not null or public.approve_link_share(t,1,true) then raise exception 'author bypassed owner approval';end if;
 perform set_config('drashx.share.id',t::text,true);
end $$;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare t uuid:=current_setting('drashx.share.id')::uuid;begin
 if jsonb_array_length(public.project_link_shares(current_setting('drashx.share.project')::bigint))<>1 then raise exception 'owner inventory missing pending item';end if;
 if public.approve_link_share(t,1,false) or public.approve_link_share(t,2,true) or not public.approve_link_share(t,1,true) then raise exception 'owner consent/revision failed';end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare t uuid:=current_setting('drashx.share.id')::uuid; r jsonb:=public.read_link_share(t);
begin
 if r is null or r->>'body'<>'Only this note' or r->>'title'<>'Commentary on Genesis 1:1' or r->>'project_tag'<>'ChosenProject' or r->>'religion_tag'<>'Judaism' or r->>'reference'<>'Genesis 1:1' then raise exception 'wrong snapshot: %',r;end if;
 if r ?| array['project_id','author_id','commentary_id','article_id'] or r::text like '%Private project identity%' or r::text like '%Sibling secret%' or public.read_published_work(t) is not null then raise exception 'private content leaked';end if;
 if public.read_link_share(gen_random_uuid()) is not null then raise exception 'unknown link resolved';end if;
 if public.public_work_sitemap(1)::text like '%'||t::text||'%' or public.list_public_chapter_works('genesis',1)::text like '%'||t::text||'%' or public.list_public_project_works(t)::text like '%'||t::text||'%' then raise exception 'link-only ID entered indexed listing';end if;
end $$;
reset role;
update public.commentaries set body='Edited private draft' where id=current_setting('drashx.share.note')::bigint;
set local role authenticated;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint; a bigint:=current_setting('drashx.share.article')::bigint; t uuid;
begin
 if public.read_link_share(current_setting('drashx.share.id')::uuid)->>'body'<>'Only this note' then raise exception 'live edit exposed';end if;
 t:=public.submit_link_share(p,'article',a,0,public.my_link_share(p,'article',a)->>'source_hash',null,null,null,true);
 if t is null or public.read_link_share(t)->>'body'<>'Only this article' or public.read_link_share(t)->>'title'<>'Shared article' then raise exception 'owner article share failed';end if;
 perform set_config('drashx.share.article_link',t::text,true);
end $$;
reset role;
delete from public.project_members where project_id=current_setting('drashx.share.project')::bigint and user_id='72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
set local role authenticated;
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare t uuid:=current_setting('drashx.share.id')::uuid;begin
 if jsonb_array_length(public.my_link_shares())<>1 then raise exception 'former author link inventory failed: %',public.my_link_shares();end if;
 if not public.withdraw_link_share(t,2) then raise exception 'former author withdrawal failed';end if;
 if public.read_link_share(t) is not null then raise exception 'withdrawn link still visible';end if;
end $$;
reset role;
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.share.project')::bigint,'72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','editor','full_editor');
set local role authenticated;
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;t uuid;begin
 t:=public.submit_link_share(p,'commentary',n,3,public.my_link_share(p,'commentary',n)->>'source_hash',null,null,null,true);
 if t is null or t=current_setting('drashx.share.id')::uuid or public.read_link_share(t) is not null then raise exception 'new snapshot did not rotate opaque link';end if;
end $$;
reset role;
-- The project's name: only for an author who agreed to it, and only while the project is public.
set local role authenticated;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;a bigint:=current_setting('drashx.share.article')::bigint;s jsonb:=public.my_link_share(p,'article',a);t uuid;begin
 if public.submit_link_share_with_project(p,'article',a,(s->>'revision')::bigint,s->>'source_hash',null,null,null,false) is not null
 or public.submit_link_share_with_project(p,'article',a,(s->>'revision')::bigint+1,s->>'source_hash',null,null,null,true) is not null then raise exception 'named submission skipped a check';end if;
 t:=public.submit_link_share_with_project(p,'article',a,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if t is null or public.read_link_share(t) is null or public.read_link_share(t) ? 'project' then raise exception 'private project named';end if;
 perform set_config('drashx.share.article_link',t::text,true);
end $$;
reset role;
insert into private.project_publications(project_id,published,consented_by,consented_at,title)
values(current_setting('drashx.share.project')::bigint,true,'72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',now(),'Public name')
on conflict(project_id) do update set published=true,consented_by=excluded.consented_by,consented_at=now(),title=excluded.title;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare r jsonb:=public.read_link_share(current_setting('drashx.share.article_link')::uuid);begin
 if r->'project'->>'title' is distinct from 'Public name' or public.read_published_project((r->'project'->>'public_id')::uuid) is null or (select count(*) from jsonb_object_keys(r->'project'))<>2 or r::text like '%Private project identity%' then raise exception 'wrong project: %',r;end if;
end $$;
reset role;
-- A share whose author agreed to the older wording is never named.
update private.work_link_shares set project_named_for=gen_random_uuid() where id=current_setting('drashx.share.article_link')::uuid;
do $$ begin if public.read_link_share(current_setting('drashx.share.article_link')::uuid) ? 'project' then raise exception 'older consent named the project';end if;end $$;
update private.work_link_shares set project_named_for=null where id=current_setting('drashx.share.article_link')::uuid;
do $$ begin if public.read_link_share(current_setting('drashx.share.article_link')::uuid) ? 'project' then raise exception 'missing consent named the project';end if;end $$;
update private.work_link_shares set project_named_for=id where id=current_setting('drashx.share.article_link')::uuid;
-- A missing or older owner marker must also hide the public name.
update private.work_link_shares set project_name_approved_for=gen_random_uuid() where id=current_setting('drashx.share.article_link')::uuid;
do $$ begin if public.read_link_share(current_setting('drashx.share.article_link')::uuid) ? 'project' then raise exception 'older owner consent named project';end if;end $$;
update private.work_link_shares set project_name_approved_for=null where id=current_setting('drashx.share.article_link')::uuid;
do $$ begin if public.read_link_share(current_setting('drashx.share.article_link')::uuid) ? 'project' then raise exception 'missing owner consent named project';end if;end $$;
update private.work_link_shares set project_name_approved_for=id where id=current_setting('drashx.share.article_link')::uuid;
-- Same transaction: legacy replacement rotates the opaque ID, therefore both markers are stale even when timestamps match.
set local role authenticated;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;a bigint:=current_setting('drashx.share.article')::bigint;s jsonb:=public.my_link_share(p,'article',a);t uuid;old_id uuid;begin
 old_id:=(s->>'id')::uuid;
 t:=public.submit_link_share(p,'article',a,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if t is null or t=old_id or public.read_link_share(old_id) is not null or public.read_link_share(t) is null or public.read_link_share(t) ? 'project' then raise exception 'legacy replacement inherited naming consent';end if;
 s:=public.my_link_share(p,'article',a);t:=public.submit_link_share_with_project(p,'article',a,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if public.read_link_share(t)->'project'->>'title' is distinct from 'Public name' then raise exception 'fresh owner/author naming consent not honored';end if;
 perform set_config('drashx.share.article_link',t::text,true);
end $$;
-- New author consent + old owner approval: no name. Old author + new owner likewise cannot name it.
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);t uuid;begin
 t:=public.submit_link_share_with_project(p,'commentary',n,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if t is null or public.read_link_share(t) is not null or public.approve_link_share_with_project(t,(s->>'revision')::bigint+1,true) then raise exception 'pending named submission skipped owner';end if;
 perform set_config('drashx.share.pending_name_id',t::text,true);
end $$;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare t uuid:=current_setting('drashx.share.pending_name_id')::uuid;p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);begin
 if not public.approve_link_share(t,(s->>'revision')::bigint,true) then raise exception 'old owner approval failed';end if;
 if public.read_link_share(t) is null or public.read_link_share(t) ? 'project' then raise exception 'old owner approval named project: %',public.read_link_share(t);end if;
end $$;
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);t uuid;begin
 t:=public.submit_link_share(p,'commentary',n,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if t is null then raise exception 'legacy author request absent';end if;perform set_config('drashx.share.pending_name_id',t::text,true);
end $$;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare t uuid:=current_setting('drashx.share.pending_name_id')::uuid;p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);begin
 if not public.approve_link_share_with_project(t,(s->>'revision')::bigint,true) then raise exception 'new owner approval failed';end if;
 if public.read_link_share(t) is null or public.read_link_share(t) ? 'project' then raise exception 'new owner retroactively named old author share';end if;
end $$;
-- Both parties accept the new copy: name only now, and refusal on invalid revision, missing consent or outsider.
select set_config('request.jwt.claim.sub','72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);t uuid;begin
 t:=public.submit_link_share_with_project(p,'commentary',n,(s->>'revision')::bigint,s->>'source_hash',null,null,null,true);
 if t is null or public.read_link_share(t) is not null then raise exception 'new author request missing';end if;perform set_config('drashx.share.pending_name_id',t::text,true);
end $$;
select set_config('request.jwt.claim.sub','72cccccc-cccc-4ccc-cccc-cccccccccccc',true);
do $$ begin if public.approve_link_share_with_project(current_setting('drashx.share.pending_name_id')::uuid,8,true) then raise exception 'outsider approval';end if;end $$;
select set_config('request.jwt.claim.sub','72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
do $$ declare t uuid:=current_setting('drashx.share.pending_name_id')::uuid;p bigint:=current_setting('drashx.share.project')::bigint;n bigint:=current_setting('drashx.share.note')::bigint;s jsonb:=public.my_link_share(p,'commentary',n);r bigint:=(s->>'revision')::bigint;begin
 if public.approve_link_share_with_project(t,r,false) or public.approve_link_share_with_project(t,r+1,true) or not public.approve_link_share_with_project(t,r,true) then raise exception 'new owner consent/revision check failed';end if;
 if public.read_link_share(t)->'project'->>'title' is distinct from 'Public name' then raise exception 'two-party fresh consent missing project name';end if;
end $$;
reset role;
update private.project_publications set published=false where project_id=current_setting('drashx.share.project')::bigint;
do $$ begin if public.read_link_share(current_setting('drashx.share.article_link')::uuid) ? 'project' then raise exception 'hidden project still named';end if;end $$;
do $$ begin if has_function_privilege('anon','public.submit_link_share_with_project(bigint,text,bigint,bigint,text,text,text,text,boolean)','execute') or has_function_privilege('anon','public.approve_link_share_with_project(uuid,bigint,boolean)','execute') or has_function_privilege('service_role','public.approve_link_share_with_project(uuid,bigint,boolean)','execute') then raise exception 'unintended naming privilege';end if;end $$;
-- A later account suspension table, when present, must disable the link.
create table if not exists private.account_suspensions(user_id uuid primary key,actor_id uuid,reason text);
insert into private.account_suspensions(user_id,actor_id,reason) values('72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','72cccccc-cccc-4ccc-cccc-cccccccccccc','Synthetic suspension');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if public.read_link_share(current_setting('drashx.share.article_link')::uuid) is not null then raise exception 'suspended author share remains visible';end if;
end $$;
reset role;
delete from private.account_suspensions where user_id='72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
update private.link_share_controls set enabled=false;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if public.read_link_share(current_setting('drashx.share.article_link')::uuid) is not null then raise exception 'kill switch leaked article';end if;
end $$;
rollback;
