-- AUS-284: local-only fixture; rollback restores data, permissions and switches.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('28410000-0000-4000-8000-000000000001','book-review-owner@example.invalid',now()),
 ('28410000-0000-4000-8000-000000000002','book-review-admin@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '28410000-%';
insert into private.site_admins(user_id) values('28410000-0000-4000-8000-000000000002');
insert into public.projects(slug,title,description,owner_id) values('book-review-fixture','Review fixture','Fixture only','28410000-0000-4000-8000-000000000001');
select set_config('drashx.review.p',(select id::text from public.projects where slug='book-review-fixture'),true);
insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at)
 select id,true,1,title,description,owner_id,now() from public.projects where slug='book-review-fixture';
update private.project_publication_controls set enabled=true;
update private.published_book_controls set project_links_enabled=true;
do $$begin
 if has_function_privilege('anon','public.admin_published_books(text,bigint)','EXECUTE') or has_function_privilege('service_role','public.admin_published_books(text,bigint)','EXECUTE')
 or has_function_privilege('anon','public.admin_review_published_book(bigint,bigint,text,text,jsonb,text)','EXECUTE') or has_function_privilege('service_role','public.admin_review_published_book(bigint,bigint,text,text,jsonb,text)','EXECUTE')
 then raise exception 'review grants';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','28410000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;refused integer:=0;begin
 if not public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345','Book','Author','Text',true) then raise exception 'owner save';end if;
 -- The owner is not an administrator, so can neither read the queue nor approve their own book.
 begin perform public.admin_published_books('pending',0);exception when insufficient_privilege then refused:=refused+1;end;
 begin perform public.admin_review_published_book(p,1,'approve','book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null);exception when insufficient_privilege then refused:=refused+1;end;
 if refused<>2 or public.my_published_book(p)->>'reviewed'<>'false' then raise exception 'owner reviewed a listing';end if;
end $$;
-- Even a site administrator must not independently review their own project.
reset role;
insert into private.site_admins(user_id) values('28410000-0000-4000-8000-000000000001');
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;begin
 if public.admin_review_published_book(p,1,'approve','self-book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic self review."}',null)
 or public.admin_review_published_book(p,1,'decline',null,null,'Self decline.') then raise exception 'site admin owner independently reviewed';end if;
end $$;
reset role;
delete from private.site_admins where user_id='28410000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','28410000-0000-4000-8000-000000000002',true);
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;row jsonb;begin
 row:=public.admin_published_books('pending',0)->0;
 if (row->>'project_id')::bigint<>p or row->>'revision'<>'1' or row->>'title'<>'Book' or row->>'reviewed'<>'false' or row->>'showcase_requested'<>'true'
  or (select count(*) from jsonb_object_keys(row))<>12 or row ?| array['configured_owner','consented_at','email','review_actor'] then raise exception 'queue shape %',row;end if;
 if jsonb_array_length(public.admin_published_books('approved',0))<>0 or jsonb_array_length(public.admin_published_books('pending',p))<>0 then raise exception 'queue filter or cursor';end if;
 if public.admin_review_published_book(p,2,'approve','book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null) or public.admin_review_published_book(p,1,'approve','Not A Key','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null) or public.admin_review_published_book(p,1,null,'book',null,null)
  then raise exception 'stale or invalid review accepted';end if;
 if public.admin_review_published_book(p,1,'approve','book',null,null) or public.admin_review_published_book(p,1,'approve','book','{"product":true}'::jsonb,null) then raise exception 'missing evidence accepted';end if;
 if not public.admin_review_published_book(p,1,'approve','book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null) then raise exception 'exact review refused';end if;
 if public.admin_review_published_book(p,1,'approve','book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null) then raise exception 'repeated review accepted';end if;
 row:=public.admin_published_books('approved',0)->0;
 if row->>'revision'<>'2' or row->>'work_key'<>'book' or row->'review_evidence'->>'note'<>'Synthetic fixture evidence only.' or jsonb_array_length(public.admin_published_books('pending',0))<>0 then raise exception 'reviewed row %',row;end if;
end $$;
reset role;
do $$declare id uuid:=(select public_id from private.project_publications where project_id=current_setting('drashx.review.p')::bigint);begin
 if public.read_public_project_book(id) is null or public.read_public_project_book(id) ?| array['review_evidence','declined_reason','review_actor'] then raise exception 'approved book is not public';end if;
end $$;
-- Private reviewer evidence is present in the storage but never in the owner/public projections.
do $$begin if not exists(select 1 from private.published_book_listings where project_id=current_setting('drashx.review.p')::bigint and review_actor='28410000-0000-4000-8000-000000000002' and review_evidence->>'note'='Synthetic fixture evidence only.') then raise exception 'review evidence not saved';end if;end $$;
-- Approval can be taken back while everything is paused.
update private.published_book_controls set project_links_enabled=false;
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;begin
 if not public.admin_review_published_book(p,2,'reopen',null,null,null) then raise exception 'paused take-down refused';end if;
 if public.admin_review_published_book(p,3,'approve','book','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null) then raise exception 'approval while paused';end if;
end $$;
reset role;
do $$begin if exists(select 1 from private.published_book_listings where project_id=current_setting('drashx.review.p')::bigint and (review_actor is not null or review_evidence is not null)) then raise exception 'reopened review retained evidence';end if;end $$;
-- A decline stores only a bounded owner-visible reason; no public visibility.
update private.published_book_controls set project_links_enabled=true;
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;row jsonb;begin
 if public.admin_review_published_book(p,3,'decline',null,null,'') or public.admin_review_published_book(p,3,'decline',null,null,repeat('x',301)) then raise exception 'invalid decline';end if;
 if not public.admin_review_published_book(p,3,'decline',null,null,'Check author attribution.') then raise exception 'decline refused';end if;
 row:=public.admin_published_books('declined',0)->0;
 if row->>'declined_reason'<>'Check author attribution.' or row->>'revision'<>'4' or row->'review_evidence'<>'null'::jsonb then raise exception 'decline state %',row;end if;
 if jsonb_array_length(public.admin_published_books('pending',0))<>0 then raise exception 'declined still pending';end if;
end $$;
select set_config('request.jwt.claim.sub','28410000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.review.p')::bigint;row jsonb;begin
 row:=public.my_published_book(p);
 if row->>'declined_reason'<>'Check author attribution.' or row ?| array['review_evidence','review_actor'] then raise exception 'owner decline projection %',row;end if;
 if not public.set_my_published_book(p,4,true,'https://www.amazon.com/dp/B0ABC12345','Book','Author','Text',true) then raise exception 'unchanged resubmission refused';end if;
 row:=public.my_published_book(p);
 if row->>'revision'<>'5' or row->'declined_reason'<>'null'::jsonb or row->>'reviewed'<>'false' then raise exception 'decline not cleared on resubmit %',row;end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','28410000-0000-4000-8000-000000000002',true);
-- A project that is no longer public leaves the queue.
update private.project_publications set published=false,consented_by=null,consented_at=null where project_id=current_setting('drashx.review.p')::bigint;
set local role authenticated;
do $$begin if jsonb_array_length(public.admin_published_books('pending',0))<>0 then raise exception 'private project still queued';end if;end $$;
rollback;
