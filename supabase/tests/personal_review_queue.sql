-- Disposable membership, deduplication, stable pagination, mentions, permissions and read state.
begin;
insert into public.projects(slug,title,owner_id) values
 ('review-fixture-a','Review project A','11111111-1111-4111-8111-111111111111'),
 ('review-fixture-b','Review project B','11111111-1111-4111-8111-111111111111');
insert into public.project_members(project_id,user_id,role,access_level)
select p.id, a.uid, a.role, a.level from public.projects p cross join (values
 ('22222222-2222-4222-8222-222222222222'::uuid,'editor',null::text),
 ('44444444-4444-4444-8444-444444444444'::uuid,'viewer','reply_only'),
 ('55555555-5555-4555-8555-555555555555'::uuid,'viewer','read_only')) a(uid,role,level)
where p.slug like 'review-fixture-%' and (p.slug='review-fixture-a' or a.uid<>'55555555-5555-4555-8555-555555555555');
select set_config('review.a',id::text,true) from public.projects where slug='review-fixture-a';
select set_config('review.b',id::text,true) from public.projects where slug='review-fixture-b';
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body)
select p.id,v.id,auth.uid(),0,'note','Review commentary','My note' from public.projects p cross join public.verses v
where p.slug like 'review-fixture-%' and v.osis_id='Gen.1.1';
insert into public.project_commentary_discussions(commentary_id,author_id,body)
select c.id,auth.uid(),'My own reply is not an incoming review item' from public.commentaries c where c.project_id=current_setting('review.a')::bigint;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ begin
 if (select count(*) from public.review_mention_candidates(current_setting('review.a')::bigint))<>4 then raise exception 'project mention picker missing active membership'; end if;
 if not exists(select 1 from public.review_mention_candidates(current_setting('review.a')::bigint) where user_id='55555555-5555-4555-8555-555555555555' and label like '@member-%') then raise exception 'private account did not use a non-identifying alias'; end if;
end $$;
select set_config('review.editor_label',label,true) from public.review_mention_candidates(current_setting('review.a')::bigint) where user_id='22222222-2222-4222-8222-222222222222';
select set_config('review.reader_label',label,true) from public.review_mention_candidates(current_setting('review.a')::bigint) where user_id='55555555-5555-4555-8555-555555555555';
insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets)
select c.id,auth.uid(),current_setting('review.editor_label')||' please review, '||current_setting('review.reader_label')||' context',jsonb_build_array(jsonb_build_object('user_id','22222222-2222-4222-8222-222222222222','label',current_setting('review.editor_label')),jsonb_build_object('user_id','55555555-5555-4555-8555-555555555555','label',current_setting('review.reader_label')))
from public.commentaries c where c.project_id=current_setting('review.a')::bigint;
insert into public.project_commentary_discussions(commentary_id,author_id,body)
select c.id,auth.uid(),'Another unresolved reply' from public.commentaries c where c.project_id=current_setting('review.b')::bigint;
select set_config('review.reply',(select id::text from public.project_commentary_discussions where body like '%please review,%'),true);
do $$ declare note bigint; begin
 select id into note from public.commentaries where project_id=current_setting('review.b')::bigint;
 begin
  insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values(note,auth.uid(),'@Reader outside project','[{"user_id":"55555555-5555-4555-8555-555555555555","label":"@Reader"}]');
  raise exception 'cross-project mention allowed'; exception when invalid_parameter_value then null; end;
 begin
  insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values(note,auth.uid(),'Missing token','[{"user_id":"22222222-2222-4222-8222-222222222222","label":"@Editor"}]');
  raise exception 'missing mention label allowed'; exception when invalid_parameter_value then null; end;
 begin
  insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values(note,auth.uid(),'@Editor duplicate','[{"user_id":"22222222-2222-4222-8222-222222222222","label":"@Editor"},{"user_id":"22222222-2222-4222-8222-222222222222","label":"@Editor"}]');
  raise exception 'duplicate mention allowed'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ declare row record; first_page record; second_page record; begin
 select * into row from public.personal_review_summary();
 if row.unresolved<>2 or row.mentions<>1 or row.unread<>2 or row.attention<>2 then raise exception 'incorrect deduplicated review totals: %',row; end if;
 select * into row from public.personal_review_summary(current_setting('review.a')::bigint);
 if row.unresolved<>1 or row.mentions<>1 or row.unread<>1 then raise exception 'project filter or deduplication incorrect'; end if;
 select * into first_page from public.personal_review_page('all',null,null,null,1);
 select * into second_page from public.personal_review_page('all',null,first_page.created_at,first_page.reply_id,1);
 if first_page.reply_id=second_page.reply_id or second_page.reply_id is null then raise exception 'cursor not stable'; end if;
 if not exists (select 1 from public.personal_review_page('mentions') where reply_id=current_setting('review.reply')::bigint and mentioned and unresolved_on_mine and can_resolve and chapter_number=1 and verse_number=1 and book_slug='genesis') then raise exception 'mention row missing or wrong deep-link metadata'; end if;
 if (select count(*) from public.personal_review_project_attention() where attention=1 and project_id in(current_setting('review.a')::bigint,current_setting('review.b')::bigint))<>2 then raise exception 'per-project deduplicated counts wrong'; end if;
 if exists(select from public.open_project_review_reply(current_setting('review.reply')::bigint,current_setting('review.b')::bigint)) or (select unread from public.personal_review_summary())<>2 then raise exception 'wrong project marked reply read'; end if;
 if not exists(select from public.open_project_review_reply(current_setting('review.reply')::bigint,current_setting('review.a')::bigint) where book_slug='genesis' and verse_number=1) then raise exception 'could not open exact review item and mark read'; end if;
 if (select unread from public.personal_review_summary())<>1 or (select unresolved from public.personal_review_summary())<>2 then raise exception 'read incorrectly resolves reply'; end if;
 update public.project_commentary_discussions set resolved_at=now() where id=current_setting('review.reply')::bigint;
 if (select attention from public.personal_review_project_attention() where project_id=current_setting('review.a')::bigint)<>0 then raise exception 'per-project count did not resolve'; end if;
 if (select unresolved from public.personal_review_summary())<>1 or (select mentions from public.personal_review_summary())<>1 then raise exception 'resolve incorrectly deletes mention history'; end if;
 update public.project_commentary_discussions set resolved_at=null where id=current_setting('review.reply')::bigint;
 if (select unresolved from public.personal_review_summary())<>2 then raise exception 'reopening not reflected'; end if;
end $$;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
do $$ declare reply bigint:=current_setting('review.reply')::bigint; begin
 if (select mentions from public.personal_review_summary())<>1 or (select unresolved from public.personal_review_summary())<>0 or (select unread from public.personal_review_summary())<>1 then raise exception 'tagged viewer queue incorrect or leaked another receipt'; end if;
 if exists(select 1 from public.personal_review_page('mentions') where can_resolve) then raise exception 'mention grants resolution rights'; end if;
 if exists(select 1 from public.review_reply_receipts) then raise exception 'another member receipt leaked'; end if;
 if not public.mark_review_reply_read(reply) then raise exception 'tagged viewer cannot mark read'; end if;
 begin
   update public.project_commentary_discussions set resolved_at=now() where id=reply;
   if found then raise exception 'tagged viewer resolved someone else reply'; end if;
 exception when insufficient_privilege then null; end;
 begin
   insert into public.review_reply_receipts(user_id,reply_id) values('44444444-4444-4444-8444-444444444444',reply);
   raise exception 'receipt for another user allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','66666666-6666-4666-8666-666666666666',true);
do $$ begin
 if exists(select from public.review_mention_candidates(current_setting('review.a')::bigint)) then raise exception 'outsider mention picker leaked membership'; end if;
 if exists(select from public.personal_review_project_attention()) or exists(select from public.open_project_review_reply(current_setting('review.reply')::bigint,current_setting('review.a')::bigint)) then raise exception 'outsider scoped review leak'; end if;
 if exists(select from public.personal_review_page('all')) or (select unread from public.personal_review_summary())<>0 then raise exception 'outsider queue or count leak'; end if;
 if public.mark_review_reply_read(current_setting('review.reply')::bigint) or exists(select from public.open_personal_review_reply(current_setting('review.reply')::bigint)) then raise exception 'outsider marked read or opened private target'; end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
delete from public.project_members where project_id=current_setting('review.a')::bigint and user_id='55555555-5555-4555-8555-555555555555';
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
do $$ begin
 if exists(select from public.personal_review_project_attention()) then raise exception 'revoked member count leaked'; end if;
 if exists(select from public.personal_review_page('all')) or exists(select from public.review_reply_receipts) then raise exception 'revoked member still has queue or receipt'; end if;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
update public.project_commentary_discussions set body='Edited text removes both mention labels' where id=current_setting('review.reply')::bigint;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if (select mentions from public.personal_review_summary())<>0 or (select unresolved from public.personal_review_summary())<>2 then raise exception 'stale mention persisted after edit'; end if;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
delete from public.project_commentary_discussions where id=current_setting('review.reply')::bigint;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if (select unresolved from public.personal_review_summary())<>1 or exists(select from public.review_reply_receipts where reply_id=current_setting('review.reply')::bigint) then raise exception 'deleted reply still in queue'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.personal_review_project_attention(); raise exception 'anon could query per-project review counts'; exception when insufficient_privilege then null; end;
 begin perform public.open_project_review_reply(1,1); raise exception 'anon could open project reply'; exception when insufficient_privilege then null; end;
 begin perform public.personal_review_summary(); raise exception 'anon could query review summary'; exception when insufficient_privilege then null; end;
end $$;
rollback;
