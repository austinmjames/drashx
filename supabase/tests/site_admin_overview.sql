-- Synthetic test data only, rolled back. Dates deliberately isolated from ordinary fixture dates.
begin;
-- A fresh synthetic SQL actor, even when run after another fixture in the same session.
select set_config('request.jwt.claim.sub','',true);
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz;
create function pg_temp.au(n int) returns uuid language sql immutable as $$ select ('81000000-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.au(n)::text,true)$$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end$$;
insert into auth.users(id,email,created_at,email_confirmed_at) values
 (pg_temp.au(1),'admin@example.invalid','2001-01-01 10:00+00','2001-01-01 11:00+00'),
 (pg_temp.au(2),'member@example.invalid','2001-01-02 23:30+00','2001-01-03 01:00+00'),
 (pg_temp.au(3),'unconfirmed@example.invalid','2001-01-02 08:00+00',null);
insert into private.site_admins(user_id) values(pg_temp.au(1));
select set_config('test.admin_handle',(select handle from private.usernames where user_id=pg_temp.au(1)),true);
select set_config('test.member_handle',(select handle from private.usernames where user_id=pg_temp.au(2)),true);
insert into public.projects(slug,title,owner_id,created_at) values('qa-admin-overview','Private synthetic manuscript',pg_temp.au(1),'2001-01-01 12:00+00');
select set_config('test.admin_project',(select id::text from public.projects where slug='qa-admin-overview'),true);
-- Compatible with both standalone PGlite and the full schema test runner.
insert into public.chapters(book_id,number) select id,1 from public.books b where osis_code='Gen' and not exists(select 1 from public.chapters c where c.book_id=b.id and c.number=1);
insert into public.verses(chapter_id,number,osis_id,original_text)
 select c.id,1,'Gen.1.1','בראשית' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 and not exists(select 1 from public.verses where osis_id='Gen.1.1');
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body,created_at)
 select current_setting('test.admin_project')::bigint,id,pg_temp.au(1),0,'note','Private title','PRIVATE-COMMENTARY-BODY','2001-01-01 12:01+00' from public.verses where osis_id='Gen.1.1';
insert into public.project_commentary_discussions(commentary_id,author_id,body,created_at)
 select id,pg_temp.au(2),'PRIVATE-REPLY','2001-01-02 12:00+00' from public.commentaries where project_id=current_setting('test.admin_project')::bigint;
insert into public.chapter_intro_articles(project_id,scope,title,body,created_at)
 values(current_setting('test.admin_project')::bigint,'project','Private article','PRIVATE-ARTICLE-BODY','2001-01-02 15:00+00');
insert into public.chapter_intro_notes(article_id,author_id,body,created_at)
 select id,pg_temp.au(2),'PRIVATE-ARTICLE-NOTE','2001-01-02 15:05+00' from public.chapter_intro_articles where project_id=current_setting('test.admin_project')::bigint;
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by,updated_at)
 select current_setting('test.admin_project')::bigint,id,'PRIVATE-TRANSLATION',true,pg_temp.au(1),'2001-01-02 16:00+00' from public.verses where osis_id='Gen.1.1';
insert into private.project_announcements(id,project_id,title,body,created_at) values
 ('81000000-0000-4000-8000-000000001001',current_setting('test.admin_project')::bigint,'Dated post','PRIVATE-POST','2001-01-01 16:00+00'),
 ('81000000-0000-4000-8000-000000001002',current_setting('test.admin_project')::bigint,'Historical post','PRIVATE-POST',null),
 ('81000000-0000-4000-8000-000000001003',current_setting('test.admin_project')::bigint,'Undated post','PRIVATE-POST',null);
insert into private.project_community_events(announcement_id,actor_id,kind,created_at)
 values('81000000-0000-4000-8000-000000001002',pg_temp.au(1),'update','2001-01-02 16:00+00');
insert into private.project_announcement_likes(announcement_id,user_id,created_at) values
 ('81000000-0000-4000-8000-000000001001',pg_temp.au(2),'2001-01-02 17:00+00'),
 ('81000000-0000-4000-8000-000000001002',pg_temp.au(2),null);
insert into private.project_announcement_comments(id,announcement_id,author_id,body,created_at)
 values('81000000-0000-4000-8000-000000002001','81000000-0000-4000-8000-000000001001',pg_temp.au(2),'PRIVATE-PUBLIC-REPLY','2001-01-02 18:00+00');
insert into private.project_maps(project_id,title,document,updated_at)
 values(current_setting('test.admin_project')::bigint,'Private map','{"points":[],"routes":[]}','2001-01-01 18:00+00');
insert into private.project_timelines(project_id,title,events,updated_at)
 values(current_setting('test.admin_project')::bigint,'Private timeline','[]','2001-01-02 18:00+00');

set local role authenticated;
select pg_temp.act(2);
select pg_temp.fails('select public.admin_site_overview(''2001-01-01'',''2001-01-02'')','42501');
select pg_temp.fails('select public.admin_site_overview_cohort(''2001-01-01'',''2001-01-02'',true)','42501');
select pg_temp.fails('select public.admin_internal_account_handles()','42501');
select pg_temp.fails('select public.admin_set_internal_account(''not-a-user'',true)','42501');
select pg_temp.fails('select * from private.admin_internal_accounts','42501');
select pg_temp.act(1);
do $$declare r jsonb:=public.admin_site_overview('2001-01-01','2001-01-02');begin
 if (r->>'registeredInRange')::int<>3 or (r->>'confirmedInRange')::int<>1 or jsonb_array_length(r->'series')<>2 then raise exception 'growth data mismatch %',r;end if;
 if (r#>>'{series,0,registered}')::int<>1 or (r#>>'{series,1,registered}')::int<>2 or (r#>>'{series,1,confirmed}')::int<>0 then raise exception 'UTC bucket mismatch %',r;end if;
 if (r#>>'{activity,commentary,range}')::int<>1 or (r#>>'{activity,replies,range}')::int<>3 or (r#>>'{activity,posts,range}')::int<>2 or (r#>>'{activity,likes,range}')::int<>1 or (r#>>'{activity,translations,range}')::int<>1 or (r#>>'{activity,articles,range}')::int<>1 or (r#>>'{activity,projects,range}')::int<>1 or (r#>>'{activity,maps,range}')::int<>1 or (r#>>'{activity,timelines,range}')::int<>1 then raise exception 'activity mismatch %',r;end if;
 if (r#>>'{activity,likes,undated}')::int<1 or (r#>>'{activity,posts,undated}')::int<1 then raise exception 'unknown historical dates were misclassified %',r;end if;
 if r::text like '%81000000%' or r::text like '%example.invalid%' or r::text like '%PRIVATE-%' or r::text like '%Private synthetic%' then raise exception 'private detail leaked';end if;
 if (public.admin_site_overview('2001-01-03','2001-01-03')->>'confirmedInRange')::int<>1 then raise exception 'confirmation date not independently filtered';end if;
 if (public.admin_site_overview('2001-01-04','2001-01-04')->>'registeredInRange')::int<>0 then raise exception 'empty date not zero';end if;
end$$;
-- No account is classified by a name, email, or role heuristic.
do $$declare original jsonb:=public.admin_site_overview('2001-01-01','2001-01-02'); all_before jsonb:=public.admin_site_overview_cohort('2001-01-01','2001-01-02',false); r jsonb; h text:=current_setting('test.admin_handle');begin
 if all_before-array['excludeInternal','internalCount']<>original or (all_before->>'internalCount')::int<>0 then raise exception 'all-account baseline changed';end if;
 if public.admin_set_internal_account('no-such-test-account',true) then raise exception 'unknown account flagged';end if;
 if not public.admin_set_internal_account(h,true) or not public.admin_set_internal_account(h,true) then raise exception 'mark fails or is not idempotent';end if;
 if public.admin_internal_account_handles()<>jsonb_build_object('handles',jsonb_build_array(h),'withoutHandle',0) then raise exception 'marked handle mismatch';end if;
 r:=public.admin_site_overview_cohort('2001-01-01','2001-01-02',true);
 if (r->>'internalCount')::int<>1 or not (r->>'excludeInternal')::boolean or (r->>'registeredInRange')::int<>2 or (r->>'confirmedInRange')::int<>0 then raise exception 'cohort growth mismatch %',r;end if;
 if (r#>>'{activity,commentary,range}')::int<>0 or (r#>>'{activity,replies,range}')::int<>3 or (r#>>'{activity,likes,range}')::int<>1 or (r#>>'{activity,translations,range}')::int<>0 or (r#>>'{activity,projects,range}')::int<>0 then raise exception 'cohort actor mismatch %',r;end if;
 if (r#>>'{activity,posts,range}')::int<>0 or (r#>>'{activity,posts,unattributed}')::int<2 or (r#>>'{activity,articles,range}')::int<>0 or (r#>>'{activity,maps,range}')::int<>0 or (r#>>'{activity,maps,unattributed}')::int<1 or (r#>>'{activity,timelines,range}')::int<>0 then raise exception 'unattributed records guessed %',r;end if;
 if r::text like '%81000000%' or r::text like '%PRIVATE-%' or r::text like '%example.invalid%' or r::text like '%'||h||'%' then raise exception 'cohort detail leaked';end if;
 if public.admin_site_overview('2001-01-01','2001-01-02')<>original then raise exception 'legacy totals altered';end if;
 if not public.admin_set_internal_account(h,false) then raise exception 'undo request failed';end if;
 if public.admin_internal_account_handles()<>jsonb_build_object('handles','[]'::jsonb,'withoutHandle',0) then raise exception 'undo did not restore classification';end if;
 if public.admin_site_overview_cohort('2001-01-01','2001-01-02',false)<>all_before then raise exception 'undo changed total';end if;
 if not public.admin_set_internal_account(current_setting('test.member_handle'),true) then raise exception 'second actor classification failed';end if;
 r:=public.admin_site_overview_cohort('2001-01-01','2001-01-02',true);
 if (r#>>'{activity,commentary,range}')::int<>1 or (r#>>'{activity,replies,range}')::int<>0 or (r#>>'{activity,likes,range}')::int<>0 or (r#>>'{activity,translations,range}')::int<>1 or (r#>>'{activity,projects,range}')::int<>1 or (r#>>'{activity,posts,range}')::int<>1 then raise exception 'actual actor attribution incorrectly inferred from project owner %',r;end if;
 if not public.admin_set_internal_account(current_setting('test.member_handle'),false) then raise exception 'second actor undo failed';end if;
 if public.admin_internal_account_handles()<>jsonb_build_object('handles','[]'::jsonb,'withoutHandle',0) then raise exception 'second actor undo left flags';end if;
 end$$;
select pg_temp.fails('select public.admin_set_internal_account(''??'',true)','22023');
select pg_temp.fails('select public.admin_site_overview_cohort(''2001-01-01'',''2001-01-02'',null)','22023');
select pg_temp.fails('select public.admin_site_overview(null,null)','22023');
select pg_temp.fails('select public.admin_site_overview(''2001-01-02'',''2001-01-01'')','22023');
select pg_temp.fails('select public.admin_site_overview(''2001-01-01'',''2002-01-03'')','22023');
reset role;
-- Existing undated like only gains a real timestamp when reactivated.
update private.project_announcement_likes set active=false where announcement_id='81000000-0000-4000-8000-000000001002';
update private.project_announcement_likes set active=true where announcement_id='81000000-0000-4000-8000-000000001002';
do $$begin if not exists(select 1 from private.project_announcement_likes where announcement_id='81000000-0000-4000-8000-000000001002' and created_at>=now()-interval '1 minute') then raise exception 'reactivated like was not dated';end if;end$$;
update auth.users set banned_until=now()+interval '1 day' where id=pg_temp.au(1);
set local role authenticated;select pg_temp.act(1);
select pg_temp.fails('select public.admin_site_overview(''2001-01-01'',''2001-01-02'')','42501');
select pg_temp.fails('select public.admin_site_overview_cohort(''2001-01-01'',''2001-01-02'',true)','42501');
select pg_temp.fails('select public.admin_internal_account_handles()','42501');
select pg_temp.fails('select public.admin_set_internal_account(''not-a-user'',true)','42501');
reset role;set local role anon;
select pg_temp.fails('select public.admin_site_overview(''2001-01-01'',''2001-01-02'')','42501');
select pg_temp.fails('select public.admin_site_overview_cohort(''2001-01-01'',''2001-01-02'',true)','42501');
select pg_temp.fails('select public.admin_internal_account_handles()','42501');
select pg_temp.fails('select public.admin_set_internal_account(''not-a-user'',true)','42501');
reset role;set local role service_role;
select pg_temp.fails('select public.admin_site_overview(''2001-01-01'',''2001-01-02'')','42501');
select pg_temp.fails('select public.admin_site_overview_cohort(''2001-01-01'',''2001-01-02'',true)','42501');
select pg_temp.fails('select public.admin_internal_account_handles()','42501');
select pg_temp.fails('select public.admin_set_internal_account(''not-a-user'',true)','42501');
reset role;rollback;
