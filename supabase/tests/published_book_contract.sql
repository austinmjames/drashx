-- AUS-284: local-only fixture; rollback restores data, permissions and switches.
begin;
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('28400000-0000-4000-8000-000000000001','published-fixture-owner@example.invalid',now()),
 ('28400000-0000-4000-8000-000000000002','published-fixture-admin@example.invalid',now()),
 ('28400000-0000-4000-8000-000000000003','published-fixture-outsider@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join
 (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id::text like '28400000-%';
insert into private.site_admins(user_id) values('28400000-0000-4000-8000-000000000002');
insert into public.projects(slug,title,description,owner_id,created_at)
 select 'book-contract-fixture-'||i,'Book fixture '||i,'Fixture only','28400000-0000-4000-8000-000000000001','2026-12-15T12:00:00Z'::timestamptz from generate_series(1,6)i;
select set_config('drashx.book.p'||i,(select id::text from public.projects where slug='book-contract-fixture-'||i),true) from generate_series(1,6)i;
insert into public.project_members(project_id,user_id,role,access_level) values
 (current_setting('drashx.book.p1')::bigint,'28400000-0000-4000-8000-000000000002','viewer','admin');
insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at)
 select id,true,1,title,description,owner_id,now() from public.projects where slug like 'book-contract-fixture-%' and slug<>'book-contract-fixture-6';
select set_config('drashx.book.id'||i,(select public_id::text from private.project_publications where project_id=current_setting('drashx.book.p'||i)::bigint),true) from generate_series(1,5)i;
update private.project_publication_controls set enabled=true;
do $$begin
 if exists(select 1 from private.published_book_controls where project_links_enabled or showcase_enabled)
 or exists(select 1 from private.published_book_listings)
 or not private.valid_published_book_url('https://www.amazon.com/dp/B0ABC12345')
 or private.valid_published_book_url('https://www.amazon.com/dp/B0ABC12345?tag=evil-20')
 or private.valid_published_book_url('https://www.amazon.com/dp/B0ABC12345'||chr(10))
 or private.valid_published_book_url('http://www.amazon.com/dp/B0ABC12345')
 or private.valid_published_book_work_key('wrong key'||chr(10))
 or has_table_privilege('anon','private.published_book_listings','SELECT')
 or has_table_privilege('authenticated','private.published_book_listings','SELECT')
 or has_table_privilege('authenticated','private.published_book_listings','UPDATE')
 or has_table_privilege('service_role','private.published_book_listings','SELECT')
 or has_table_privilege('anon','private.visible_published_books','SELECT')
 or has_table_privilege('authenticated','private.published_book_controls','UPDATE')
 or has_function_privilege('anon','public.my_published_book(bigint)','EXECUTE')
 or has_function_privilege('anon','public.set_my_published_book(bigint,bigint,boolean,text,text,text,text,boolean)','EXECUTE')
 or has_function_privilege('authenticated','private.review_published_book(bigint,bigint,text,text,jsonb,text,uuid)','EXECUTE')
 or has_function_privilege('service_role','private.review_published_book(bigint,bigint,text,text,jsonb,text,uuid)','EXECUTE')
 then raise exception 'default state/canonical SQL URL/ACL';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','28400000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.book.p1')::bigint;begin
 if public.my_published_book(p)->>'enabled'<>'false' or public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345','Book','Author','',true) then raise exception 'default guard';end if;
end $$;
reset role;
update private.published_book_controls set project_links_enabled=true,showcase_enabled=true;
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.book.p1')::bigint;begin
 if public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345?tag=evil-20','Book','Author','',true)
 or public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345',' ','Author','',true)
 or public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345','Book','Author',repeat('x',601),true)
 or public.set_my_published_book(current_setting('drashx.book.p6')::bigint,0,true,'https://www.amazon.com/dp/B0ABC12345','Book','Author','',true)
 then raise exception 'uncanonical, invalid title, overlong or private project accepted';end if;
 if not public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12345','Book 1','Author','First book',true) then raise exception 'owner save failed';end if;
 if public.my_published_book(p)->>'reviewed' is distinct from 'false' or public.my_published_book(p)->>'revision' is distinct from '1'
 then raise exception 'owner version after save %', public.my_published_book(p);end if;
 if public.set_my_published_book(p,0,true,'https://www.amazon.com/dp/B0ABC12346','Stale','Author','',true) then raise exception 'stale owner save';end if;
end $$;
select set_config('request.jwt.claim.sub','28400000-0000-4000-8000-000000000002',true);
do $$declare p bigint:=current_setting('drashx.book.p1')::bigint;begin
 if public.my_published_book(p) is not null or public.set_my_published_book(p,1,false,null,null,null,null,false) then raise exception 'admin cannot consent as owner';end if;
end $$;
select set_config('request.jwt.claim.sub','28400000-0000-4000-8000-000000000003',true);
do $$declare p bigint:=current_setting('drashx.book.p1')::bigint;begin
 if public.my_published_book(p) is not null or public.set_my_published_book(p,1,false,null,null,null,null,false) then raise exception 'outsider cannot see private listing';end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if public.read_public_project_book(current_setting('drashx.book.id1')::uuid) is not null or public.list_public_published_books() is not null then raise exception 'unreviewed link exposure';end if;
end $$;
reset role;
do $$declare p bigint:=current_setting('drashx.book.p1')::bigint;begin
 if private.review_published_book(p,2,'approve','work-one','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002') or not private.review_published_book(p,1,'approve','work-one','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002') then raise exception 'review exact revision';end if;
end $$;
set local role anon;
do $$declare pid uuid:=current_setting('drashx.book.id1')::uuid;card jsonb;begin
 card:=public.read_public_project_book(pid);
 if card is distinct from jsonb_build_object('public_id',pid,'url','https://www.amazon.com/dp/B0ABC12345','title','Book 1','author_name','Author','blurb','First book')
 or public.read_public_project_book(gen_random_uuid()) is not null or public.list_public_published_books() is not null
 or public.read_published_project(pid) ? 'url' then raise exception 'public card allowlist or one-book gate';end if;
end $$;
reset role;
-- Book 2 is a second format of Book 1; book 3 repeats Book 1's product URL.
set local role authenticated;
select set_config('request.jwt.claim.sub','28400000-0000-4000-8000-000000000001',true);
do $$begin
 if not public.set_my_published_book(current_setting('drashx.book.p2')::bigint,0,true,'https://www.amazon.com/dp/B0ABC12346','Book 1 ebook','Author','',true)
 or not public.set_my_published_book(current_setting('drashx.book.p3')::bigint,0,true,'https://www.amazon.com/dp/B0ABC12345','Book 1 duplicate','Author','',true)
 or not public.set_my_published_book(current_setting('drashx.book.p4')::bigint,0,true,'https://www.amazon.com/dp/B0ABC12347','Book 2','Author','',true)
 or not public.set_my_published_book(current_setting('drashx.book.p5')::bigint,0,true,'https://www.amazon.com/dp/B0ABC12348','Book 3','Author','',false)
 then raise exception 'fixture listings';end if;
end $$;
reset role;
do $$begin
 if not private.review_published_book(current_setting('drashx.book.p2')::bigint,1,'approve','work-one','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002')
 or not private.review_published_book(current_setting('drashx.book.p3')::bigint,1,'approve','work-one','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002')
 or not private.review_published_book(current_setting('drashx.book.p4')::bigint,1,'approve','work-two','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002')
 or not private.review_published_book(current_setting('drashx.book.p5')::bigint,1,'approve','work-three','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002')
 then raise exception 'fixture reviews';end if;
 if public.list_public_published_books() is not null then raise exception 'duplicate editions/URL and non-opted showcase counted';end if;
end $$;
set local role authenticated;
do $$declare p bigint:=current_setting('drashx.book.p5')::bigint;begin
 if not public.set_my_published_book(p,2,true,'https://www.amazon.com/dp/B0ABC12348','Book 3','Author','',true) then raise exception 'new opt-in save';end if;
 if public.my_published_book(p)->>'reviewed' is distinct from 'false'
 or public.read_public_project_book(current_setting('drashx.book.id5')::uuid) is not null then raise exception 'edited consent invalidates proof';end if;
end $$;
reset role;
do $$begin
 if not private.review_published_book(current_setting('drashx.book.p5')::bigint,3,'approve','work-three','{"product":true,"title_author":true,"owner_authority":true,"project_match":true,"same_work":true,"note":"Synthetic fixture evidence only."}'::jsonb,null,'28400000-0000-4000-8000-000000000002') then raise exception 'updated review';end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 if jsonb_array_length(public.list_public_published_books()) is distinct from 3
 or exists(select 1 from jsonb_array_elements(public.list_public_published_books())x where x ? 'work_key' or x ? 'revision' or x ? 'project_id')
 then raise exception 'three distinct reviewed works or public shape';end if;
end $$;
reset role;
update private.published_book_controls set showcase_enabled=false;
do $$begin
 if public.list_public_published_books() is not null or public.read_public_project_book(current_setting('drashx.book.id5')::uuid) is null then raise exception 'independent showcase control';end if;
end $$;
update private.published_book_controls set project_links_enabled=false,showcase_enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','28400000-0000-4000-8000-000000000001',true);
do $$declare p bigint:=current_setting('drashx.book.p5')::bigint;begin
 if public.list_public_published_books() is not null or public.read_public_project_book(current_setting('drashx.book.id5')::uuid) is not null
 or public.set_my_published_book(p,4,true,'https://www.amazon.com/dp/B0ABC12348','Book 3','Author','',true)
 then raise exception 'paused control';end if;
 if not public.set_my_published_book(p,4,false,null,null,null,null,false) then raise exception 'paused withdrawal';end if;
 if public.my_published_book(p)->>'revision' is distinct from '5' or public.my_published_book(p)->>'url' is not null then raise exception 'withdrawal version/payload';end if;
end $$;
reset role;
update private.published_book_controls set project_links_enabled=true;
do $$declare p bigint:=current_setting('drashx.book.p4')::bigint;begin
 if public.list_public_published_books() is not null then raise exception 'withdrawn third book resurrected';end if;
 -- Simulate publication withdrawal then fresh project publication.
 update private.project_publications set published=false,consented_by=null,consented_at=null where project_id=p;
 update private.project_publications set published=true,consented_by='28400000-0000-4000-8000-000000000001',consented_at=now() where project_id=p;
 if public.read_public_project_book(current_setting('drashx.book.id4')::uuid) is not null or exists(select 1 from private.published_book_listings where project_id=p and url is not null)
 then raise exception 'project republish resurrects old consent';end if;
 -- A stale owner binding must be suppressed even if legacy state were present.
 update private.published_book_listings set configured_owner='28400000-0000-4000-8000-000000000002' where project_id=current_setting('drashx.book.p1')::bigint;
 if public.read_public_project_book(current_setting('drashx.book.id1')::uuid) is not null then raise exception 'stale owner leak';end if;
 -- Delete an actual publication snapshot while a reviewed listing exists.
 delete from private.project_publications where project_id=current_setting('drashx.book.p2')::bigint;
 if public.read_public_project_book(current_setting('drashx.book.id2')::uuid) is not null
  or exists(select 1 from private.published_book_listings where project_id=current_setting('drashx.book.p2')::bigint and url is not null)
 then raise exception 'deleted snapshot leaves retained listing';end if;
end $$;
update private.project_publication_controls set enabled=false;
do $$begin
 if public.read_public_project_book(current_setting('drashx.book.id3')::uuid) is not null or public.list_public_published_books() is not null then raise exception 'global publication gate';end if;
end $$;
rollback;
