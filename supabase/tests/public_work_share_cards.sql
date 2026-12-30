-- Public card routes read only these approved snapshots, not project data.
-- Synthetic fixture only, always rolled back by final ROLLBACK.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('27300000-0000-4000-8000-000000000001','card-owner@example.invalid',now()),
 ('27300000-0000-4000-8000-000000000002','card-author@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version
from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
where u.id in ('27300000-0000-4000-8000-000000000001','27300000-0000-4000-8000-000000000002');
insert into public.projects(slug,title,description,owner_id,created_at) values ('card-share-fixture','Card fixture','Reviewed about','27300000-0000-4000-8000-000000000001','2026-12-29T00:00:00Z');
select set_config('drashx.card.project',id::text,true) from public.projects where slug='card-share-fixture';
insert into public.project_members(project_id,user_id,role,access_level) values(current_setting('drashx.card.project')::bigint,'27300000-0000-4000-8000-000000000002','editor','full_editor');
insert into public.commentaries(project_id,verse_id,author_id,sort_order,title,body)
 select current_setting('drashx.card.project')::bigint,id,'27300000-0000-4000-8000-000000000002',0,'Approved commentary','Reviewed commentary text' from public.verses where osis_id='Gen.1.1';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,title,body)
 select current_setting('drashx.card.project')::bigint,id,'27300000-0000-4000-8000-000000000002',1,'Held sibling','Never disclose this sibling' from public.verses where osis_id='Gen.1.1';
insert into public.chapter_intro_articles(project_id,scope,title,body,position,credit_author_id) values(current_setting('drashx.card.project')::bigint,'project','Approved article','Reviewed article text',0,'27300000-0000-4000-8000-000000000001');
select set_config('drashx.card.note',id::text,true) from public.commentaries where project_id=current_setting('drashx.card.project')::bigint and title='Approved commentary';
select set_config('drashx.card.article',id::text,true) from public.chapter_intro_articles where project_id=current_setting('drashx.card.project')::bigint and title='Approved article';
update private.project_publication_controls set enabled=true;
update private.work_publication_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','27300000-0000-4000-8000-000000000001',true);
do $$ declare p bigint:=current_setting('drashx.card.project')::bigint;a bigint:=current_setting('drashx.card.article')::bigint;t uuid;begin
 if not public.set_my_project_publication_details(p,0,'Card fixture','Reviewed about',null,'2026-12-29',1,null,true) then raise exception 'publication setup failed';end if;
 t:=public.submit_work_publication(p,'article',a,0,public.my_work_publication(p,'article',a)->>'source_hash',null);
 if t is null then raise exception 'article publication failed';end if;
 perform set_config('drashx.card.article_public',t::text,true);
end $$;
select set_config('request.jwt.claim.sub','27300000-0000-4000-8000-000000000002',true);
do $$ declare p bigint:=current_setting('drashx.card.project')::bigint;n bigint:=current_setting('drashx.card.note')::bigint;t uuid;begin
 t:=public.submit_work_publication(p,'commentary',n,0,public.my_work_publication(p,'commentary',n)->>'source_hash',null);
 if t is null or public.read_published_work(t) is not null or public.approve_work_publication(t,1) then raise exception 'author bypass of owner review';end if;
 perform set_config('drashx.card.note_public',t::text,true);
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if public.read_published_work(current_setting('drashx.card.note_public')::uuid) is not null then raise exception 'pending note exposed';end if;
 if public.read_published_work(current_setting('drashx.card.article_public')::uuid)->>'body' is distinct from 'Reviewed article text' then raise exception 'article snapshot missing';end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','27300000-0000-4000-8000-000000000001',true);
do $$ begin
 if not public.approve_work_publication(current_setting('drashx.card.note_public')::uuid,1) then raise exception 'owner approval failed';end if;
end $$;
reset role;
update public.commentaries set body='Unapproved new draft' where id=current_setting('drashx.card.note')::bigint;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare n uuid:=current_setting('drashx.card.note_public')::uuid;r jsonb;begin
 r:=public.read_published_work(n);
 if r->>'body' is distinct from 'Reviewed commentary text' or r::text like '%Never disclose%' or r ?| array['project_id','author_id','commentary_id','article_id'] then raise exception 'wrong snapshot or private leakage';end if;
 if public.read_link_share(n) is not null or public.read_published_work(gen_random_uuid()) is not null then raise exception 'cross-lane or unknown disclosure';end if;
end $$;
reset role;
update private.work_publication_controls set enabled=false;
set local role anon;
do $$ begin
 if public.read_published_work(current_setting('drashx.card.note_public')::uuid) is not null then raise exception 'disabled card exposed';end if;
end $$;
reset role;
update private.work_publication_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','27300000-0000-4000-8000-000000000001',true);
do $$ begin
 if not public.set_my_project_publication(current_setting('drashx.card.project')::bigint,false,1,'','',null) then raise exception 'project withdrawal failed';end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if public.read_published_work(current_setting('drashx.card.note_public')::uuid) is not null or public.read_published_work(current_setting('drashx.card.article_public')::uuid) is not null then raise exception 'private project card exposed';end if;
end $$;
rollback;
