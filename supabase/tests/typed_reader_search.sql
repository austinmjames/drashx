begin;
insert into auth.users(id) values
 ('55aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),
 ('55cccccc-cccc-4ccc-accc-cccccccccccc'),('55dddddd-dddd-4ddd-addd-dddddddddddd');
insert into public.legal_acceptances(user_id,slug,version) values
 ('55aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','privacy','2026-12-15.1'),
 ('55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','privacy','2026-12-15.1'),
 ('55cccccc-cccc-4ccc-accc-cccccccccccc','privacy','2026-12-15.1');
set local role authenticated;
select set_config('request.jwt.claim.sub','55aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version,search_discoverable,religion)
values('55aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','find-public','Find Public',true,now(),'2026-12-15.1',true,'Private tradition');
select set_config('request.jwt.claim.sub','55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version,search_discoverable,religion)
values('55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','find-linkonly','Find Link Only',true,now(),'2026-12-15.1',false,'Other');
select set_config('request.jwt.claim.sub','55cccccc-cccc-4ccc-accc-cccccccccccc',true);
insert into public.public_profile_drafts(user_id,handle,public_name,published,religion)
values('55cccccc-cccc-4ccc-accc-cccccccccccc','find-private','Find Private',false,'Other');
select set_config('request.jwt.claim.sub','55dddddd-dddd-4ddd-addd-dddddddddddd',true);
do $$begin
 begin
  insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version,search_discoverable,religion)
  values('55dddddd-dddd-4ddd-addd-dddddddddddd','find-noconsent','Find Not Consented',true,now(),'2026-12-15.1',true,'Other');
  raise exception 'Unconsented directory profile was published';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;
insert into public.projects(slug,title,owner_id) values
 ('search-fixture','Allowed project','55aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),
 ('hidden-fixture','Hidden project','55cccccc-cccc-4ccc-accc-cccccccccccc');
insert into public.project_members(project_id,user_id,role)
select id,'55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','viewer' from public.projects where slug='search-fixture';
insert into public.chapter_intro_articles (project_id,scope,chapter_id,title,body)
select p.id,'chapter',c.id,'One search article','Find the article body'
from public.projects p cross join public.chapters c join public.books b on b.id=c.book_id
where p.slug in ('search-fixture','hidden-fixture') and b.osis_code='Gen' and c.number=1;
insert into public.commentaries (project_id,verse_id,author_id,body,title,sort_order)
select p.id,v.id,p.owner_id,'Find the commentary body','Find note title',0
from public.projects p cross join public.verses v
where p.slug in ('search-fixture','hidden-fixture') and v.osis_id='Gen.1.1';
set local role anon;
do $$
declare hits jsonb;
begin
  select jsonb_agg(to_jsonb(r)) into hits from public.search_public_profiles('find') r;
  if hits is distinct from '[{"handle":"find-public","public_name":"Find Public"}]'::jsonb then
    raise exception 'Public directory returned private fields or ineligible profiles: %', hits;
  end if;
  if exists (select 1 from public.search_public_profiles('@@')) then raise exception 'Blank query matched users'; end if;
  if has_function_privilege(current_user,'public.search_project_writing(text,text,text)','execute') then
    raise exception 'Anonymous project search allowed';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','55bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$
begin
  if (select count(*) from public.search_project_writing('search-fixture','Find','all')) <> 2 then raise exception 'Mixed search did not return both sources'; end if;
  if not exists (select from public.search_project_writing('search-fixture','Find','article') where kind='article' and book='genesis' and chapter=1 and label='One search article') then
    raise exception 'Article search lost its anchor'; end if;
  if not exists (select from public.search_project_writing('search-fixture','Find','commentary') where verse=1 and label='Find note title') then
    raise exception 'Commentary search lost its anchor'; end if;
  if exists (select 1 from public.search_project_writing('hidden-fixture','Find','all')) then raise exception 'Cross-project leak'; end if;
  if exists (select 1 from public.search_project_writing('search-fixture','%%','all')) then raise exception 'Wildcard query escaped literal matching'; end if;
end $$;
rollback;
