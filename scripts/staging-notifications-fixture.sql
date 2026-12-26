-- STAGING ONLY, run by the release owner before the notifications check (#700). One private project, "QA 700 inbox",
-- between the two synthetic accounts. Running it again replaces only that project. To clean up afterwards:
--   delete from public.projects where slug='qa-700-inbox';
begin;
do $$
declare writer uuid;friend uuid;v bigint;c bigint;p bigint;note bigint;r bigint;a bigint;t timestamptz:=now()-interval '2 hours';
begin
 select id into writer from auth.users where email='qa-writer@drashx-staging.example.invalid';
 select id into friend from auth.users where email='qa-own-post-240@drashx-staging.example.invalid';
 if writer is null or friend is null then raise exception 'Not the staging database: both synthetic accounts are required';end if;
 if exists(select 1 from public.projects where slug='qa-700-inbox' and owner_id<>writer) then raise exception 'qa-700-inbox belongs to someone else';end if;
 if not private.reply_threads_enabled() then raise exception 'Nested replies must be on, as on the live site';end if;
 select x.id,x.chapter_id into strict v,c from public.verses x where x.osis_id='Gen.1.1';
 delete from public.projects where slug='qa-700-inbox';
 insert into public.projects(slug,title,owner_id) values('qa-700-inbox','QA 700 inbox',writer) returning id into p;
 insert into public.project_members(project_id,user_id,role,access_level) values(p,friend,'viewer','reply_only');
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(p,v,writer,0,'note','QA 700 commentary','Synthetic commentary') returning id into note;
 -- As the second account, so each reply records who it answers.
 perform set_config('request.jwt.claim.sub',friend::text,true);
 insert into public.project_commentary_discussions(commentary_id,author_id,body,created_at) values(note,friend,'QA main reply',t) returning id into r;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,created_at) values(note,friend,'QA subreply one',r,t+interval '1 minute'),(note,friend,'QA subreply two',r,t+interval '2 minutes');
 insert into public.project_commentary_discussions(commentary_id,author_id,body,created_at) values(note,friend,'QA settled reply',t+interval '3 minutes') returning id into r;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,created_at) values(note,friend,'QA under settled',r,t+interval '4 minutes');
 perform set_config('request.jwt.claim.sub',writer::text,true);
 update public.project_commentary_discussions set resolved_at=now() where id=r;
 insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values(p,'chapter',c,'QA 700 article','Synthetic article') returning id into a;
 insert into public.chapter_intro_notes(article_id,author_id,body,created_at) values(a,writer,'QA article note',t) returning id into r;
 perform set_config('request.jwt.claim.sub',friend::text,true);
 insert into public.chapter_intro_notes(article_id,author_id,parent_id,body,created_at) values(a,friend,r,'QA article reply',t+interval '5 minutes');
 -- Resolved earlier, as if article resolving had been on and was then switched off.
 insert into public.chapter_intro_notes(article_id,author_id,parent_id,body,created_at,resolved_at) values(a,friend,r,'QA article settled',t+interval '6 minutes',now());
 raise notice 'QA 700 inbox is project %',p;
end $$;
commit;
