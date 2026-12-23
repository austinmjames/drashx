-- #233 native-CI regression using disposable data and a rolled-back gate.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id) values
 ('23310000-0000-4000-8000-000000000001'),('23310000-0000-4000-8000-000000000002'),('23310000-0000-4000-8000-000000000003');
insert into public.projects(slug,title,owner_id) values('word-ci-project','CI word shares','23310000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role) select id,'23310000-0000-4000-8000-000000000002','viewer' from public.projects where slug='word-ci-project';
insert into public.chapters(book_id,number) select id,999 from public.books where slug='genesis';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.999.1','בראשית ברא' from public.chapters c join public.books b on b.id=c.book_id where b.slug='genesis' and c.number=999;
insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'One two three' from public.verses v cross join public.translations t where v.osis_id='Gen.999.1' and t.slug='jps-1917';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) select p.id,v.id,'23310000-0000-4000-8000-000000000001',0,'note','Title','Two words' from public.projects p cross join public.verses v where p.slug='word-ci-project' and v.osis_id='Gen.999.1';
insert into public.chapter_intro_articles(project_id,scope,title,body) select id,'project','Unknown','article words' from public.projects where slug='word-ci-project';
insert into public.project_commentary_discussions(commentary_id,author_id,body) select c.id,'23310000-0000-4000-8000-000000000002','Discussion words excluded' from public.commentaries c join public.projects p on c.project_id=p.id where p.slug='word-ci-project';
insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited)
 select p.id,v.id,'One two changed',t.id,'23310000-0000-4000-8000-000000000001',true from public.projects p cross join public.verses v cross join public.translations t where p.slug='word-ci-project' and v.osis_id='Gen.999.1' and t.slug='jps-1917';
select set_config('drashx.fixture_word_project',(select id::text from public.projects where slug='word-ci-project'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','23310000-0000-4000-8000-000000000001',true);
do $$begin
 if public.project_member_word_contributions(current_setting('drashx.fixture_word_project')::bigint) is not null then raise exception 'word shares must default off';end if;
end$$;
reset role;
update private.project_word_contribution_controls set enabled=true;
set local role authenticated;
select set_config('request.jwt.claim.sub','23310000-0000-4000-8000-000000000002',true);
do $$declare stats jsonb; items jsonb;begin
 stats:=public.project_member_word_contributions(current_setting('drashx.fixture_word_project')::bigint);
 items:=public.project_member_contributions(current_setting('drashx.fixture_word_project')::bigint);
 if stats is null or stats->'totals' is distinct from '{"commentary":3,"articles":3,"translations":1}'::jsonb
 or stats->'unassigned'->>'articles' is distinct from '3' or items->'totals'->>'replies' is distinct from '1' then raise exception 'word contributions, unknown author, or item count incorrect';end if;
end$$;
select set_config('request.jwt.claim.sub','23310000-0000-4000-8000-000000000003',true);
do $$begin if public.project_member_word_contributions(current_setting('drashx.fixture_word_project')::bigint) is not null or public.project_member_contributions(current_setting('drashx.fixture_word_project')::bigint) is not null then raise exception 'outsider accessed word contributions';end if;end$$;
reset role;
rollback;
