-- #700: the notifications list against real rows, permissions and the badge.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.review_filter_controls set enabled=true;update private.reply_branch_controls set enabled=true;update private.reply_thread_controls set enabled=true;
update private.project_publication_controls set enabled=true;update private.project_community_controls set enabled=true;update private.project_discussion_controls set enabled=true;
insert into auth.users(id,email,email_confirmed_at) select ('70000000-0000-4000-8000-00000000000'||n)::uuid,'notify'||n||'@example.test',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select ('70000000-0000-4000-8000-00000000000'||n)::uuid,slug,version from public.legal_documents,generate_series(1,4) n where requires_acceptance on conflict do nothing;
create function pg_temp.list(p bigint,att boolean,b timestamptz,bk text,n integer,only_ bigint default null,un boolean default false,ty text default null,au uuid default null)
returns jsonb language sql as 'select public.my_notifications(p,only_,att,un,ty,au,b,bk,n)';
do $$
declare owner uuid:='70000000-0000-4000-8000-000000000001';friend uuid:='70000000-0000-4000-8000-000000000002';outsider uuid:='70000000-0000-4000-8000-000000000003';reader uuid:='70000000-0000-4000-8000-000000000004';
 b bigint;c bigint;v bigint;p1 bigint;p2 bigint;n1 bigint;n2 bigint;r1 bigint;r2 bigint;r3 bigint;r4 bigint;a bigint;s jsonb;s2 jsonb;badge bigint;k text;seen text[]:='{}';
begin
 select id into b from public.books where slug='genesis';
 insert into public.chapters(book_id,number) values(b,1) on conflict do nothing;select id into c from public.chapters where book_id=b and number=1;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,1,'Gen.1.1','x') on conflict do nothing;select id into v from public.verses where chapter_id=c and number=1;
 insert into public.projects(slug,title,owner_id) values('notify-one','Notify one',owner) returning id into p1;
 insert into public.projects(slug,title,owner_id) values('notify-two','Notify two',owner) returning id into p2;
 insert into public.project_members(project_id,user_id,role,access_level) values(p1,friend,'viewer','reply_only'),(p2,friend,'viewer','reply_only');
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(p1,v,owner,0,'note','One','x') returning id into n1;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(p2,v,owner,0,'note','Two','x') returning id into n2;
 insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at) values(p1,true,1,'Public one','x',owner,now());
 perform set_config('request.jwt.claim.sub',friend::text,true);
 perform public.set_project_following((select public_id from private.project_publications where project_id=p1),true);
 perform set_config('request.jwt.claim.sub',reader::text,true);perform public.set_project_following((select public_id from private.project_publications where project_id=p1),true);
 perform set_config('request.jwt.claim.sub',friend::text,true);set local role authenticated;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'open') returning id into r1;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'settled') returning id into r2;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values(n1,friend,'under settled',r2) returning id into r3;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n2,friend,'elsewhere') returning id into r4;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 update public.project_commentary_discussions set resolved_at=now() where id=r2;
 if not public.set_project_announcement(p1,null,0,'publish','News','Body') then raise exception 'fixture announcement';end if;
 -- One list: open, resolved branch once, both projects; the count matches the badge.
 s:=pg_temp.list(null,false,null,null,50);
 if (select array_agg(i->>'key' order by i->>'key' collate "C") from jsonb_array_elements(s->'items') i)<>(select array_agg(x order by x collate "C") from unnest(array['commentary:'||r1,'commentary:'||r2,'commentary:'||r4]) x) then raise exception 'All projects list wrong: %',s;end if;
 select coalesce(sum(attention),0) into badge from public.review_branch_project_attention();
 if (s->>'waiting')::bigint<>2 or badge<>2 then raise exception 'Count and badge differ: % %',s->>'waiting',badge;end if;
 s2:=pg_temp.list(p1,true,null,null,50);
 if jsonb_array_length(s2->'items')<>1 or s2->'items'->0->>'key'<>'commentary:'||r1 or (s2->'items'->0->>'resolved')::boolean then raise exception 'Needs attention wrong: %',s2;end if;
 -- Resolved only is the other half, filtered before the page limit; the count stays the badge's.
 s2:=public.my_notifications(null,null,false,false,'project',null,null,null,1,true);
 if jsonb_array_length(s2->'items')<>1 or s2->'items'->0->>'key'<>'commentary:'||r2 or not (s2->'items'->0->>'resolved')::boolean or s2->'waiting'<>s->'waiting' or s2->'resolved_filter'<>'true'::jsonb then raise exception 'Resolved only wrong: %',s2;end if;
 if s2->'items'->0 ? 'counts' or s2->'items'->0 ? 'needs_attention' then raise exception 'Working columns exposed';end if;
 -- Filters narrow the items, never the count or the choice of people.
 if jsonb_array_length(pg_temp.list(null,false,null,null,50,p2)->'items')<>1 or jsonb_array_length(pg_temp.list(null,false,null,null,50,null,false,'mention')->'items')<>0 or jsonb_array_length(pg_temp.list(null,false,null,null,50,null,false,'update')->'items')<>0
  or jsonb_array_length(pg_temp.list(null,false,null,null,50,null,false,'reply',friend)->'items')<>3 or jsonb_array_length(pg_temp.list(null,false,null,null,50,null,true)->'items')<>2 or jsonb_array_length(pg_temp.list(null,false,null,null,50,null,false,null,outsider)->'items')<>0 then raise exception 'A filter is wrong';end if;
 s2:=pg_temp.list(null,false,null,null,50,p2);if s2->'people'<>s->'people' or s2->'people'->0->>'id'<>friend::text or jsonb_array_length(s2->'people')<>1 or s2->>'waiting'<>'2' then raise exception 'A filter changed the scope: %',s2;end if;
 if s->'projects'<>jsonb_build_array(jsonb_build_object('id',p1,'title','Notify one'),jsonb_build_object('id',p2,'title','Notify two')) then raise exception 'Project choices wrong: %',s->'projects';end if;
 -- Two tabs (#727): replies are Project, and what waits outside the chosen project is counted, never listed.
 s2:=pg_temp.list(null,false,null,null,50,p2,false,'project');
 if jsonb_array_length(s2->'items')<>1 or s2->'items'->0->>'key'<>'commentary:'||r4 or (s2->>'waiting')::int<>2 or (s2->>'waiting_project')::int<>2 or (s2->>'waiting_social')::int<>0 or (s2->>'waiting_elsewhere')::int<>1
  or jsonb_array_length(s2->'projects')<>2 or s2->'people'<>jsonb_build_array(jsonb_build_object('id',friend,'project_id',p2,'public_name',null)) then raise exception 'Project tab wrong: %',s2;end if;
 s2:=pg_temp.list(null,false,null,null,50,null,false,'project');
 if s2->'items'<>s->'items' or (s2->>'waiting_elsewhere')::int<>0 then raise exception 'Project tab lost a reply: %',s2;end if;
 s2:=pg_temp.list(null,false,null,null,50,null,false,'social');
 if s2->'items'<>'[]'::jsonb or s2->'people'<>'[]'::jsonb or s2->'projects'<>'[]'::jsonb then raise exception 'Reply in Social: %',s2;end if;
 -- Every row once, whatever the page size, even at one identical time.
 k:=null;
 loop
  s2:=pg_temp.list(null,false,case when k is null then null else (select (i->>'created_at')::timestamptz from jsonb_array_elements(s->'items') i where i->>'key'=k) end,k,1);
  exit when jsonb_array_length(s2->'items')=0;k:=s2->'items'->0->>'key';if k=any(seen) then raise exception 'Row repeated: %',k;end if;seen:=seen||k;
 end loop;
 if cardinality(seen)<>3 then raise exception 'Paging lost a row: %',seen;end if;
 -- Refused input is null, not an empty list.
 if pg_temp.list(null,false,null,null,0) is not null or pg_temp.list(null,false,now(),null,5) is not null or pg_temp.list(null,false,null,null,51) is not null or pg_temp.list(null,false,null,null,5,null,false,'other') is not null then raise exception 'Bad input accepted';end if;
 -- Opening marks only that reply read, and only for someone who has it in their list.
 s2:=public.open_my_notification('commentary:'||r1);
 if s2->>'project_slug'<>'notify-one' or (s2->>'verse_number')::int<>1 or (select count(*) from public.review_reply_receipts where user_id=owner)<>1 then raise exception 'Open failed: %',s2;end if;
 if public.open_my_notification('commentary:'||r3) is not null or public.open_my_notification('commentary:1 or 1=1') is not null or public.open_my_notification(null) is not null then raise exception 'Opened a row outside the list';end if;
 -- Project updates: the member sees them, by project, and not as needing attention.
 perform set_config('request.jwt.claim.sub',friend::text,true);
 s:=pg_temp.list(p1,false,null,null,50);
 if jsonb_array_length(s->'items')<>1 or s->'items'->0->>'kind'<>'update' or s->'items'->0->>'item_title'<>'News' or (s->>'waiting')::int<>1 then raise exception 'Update missing: %',s;end if;
 if jsonb_array_length(pg_temp.list(p2,false,null,null,50)->'items')<>0 or jsonb_array_length(pg_temp.list(null,true,null,null,50)->'items')<>0 then raise exception 'Update in the wrong view';end if;
 s2:=pg_temp.list(null,false,null,null,50,null,false,'social');
 if s2->'items'<>s->'items' or (s2->>'waiting_social')::int<>1 or (s2->>'waiting_project')::int<>0 or jsonb_array_length(s2->'projects')<>1 then raise exception 'Social tab wrong: %',s2;end if;
 if jsonb_array_length(pg_temp.list(null,false,null,null,50,null,false,'project')->'items')<>0 then raise exception 'Update in Project';end if;
 if public.open_my_notification('commentary:'||r1) is not null then raise exception 'Own reply opened as a notification';end if;
 s2:=public.open_my_notification(s->'items'->0->>'key');
 if s2->>'kind'<>'update' or s2->>'announcement_id' is null or (pg_temp.list(null,false,null,null,50)->>'waiting')::int<>0 then raise exception 'Update not read: %',s2;end if;
 -- A follower who is not a member can choose the project, by its public title only.
 perform set_config('request.jwt.claim.sub',reader::text,true);
 s:=pg_temp.list(null,false,null,null,50,p1);
 if jsonb_array_length(s->'items')<>1 or s->'items'->0->>'project_slug' is not null or s->'projects'<>jsonb_build_array(jsonb_build_object('id',p1,'title','Public one')) or s->'people'<>'[]'::jsonb or s::text like '%Notify one%' then raise exception 'Follower view wrong: %',s;end if;
 if jsonb_array_length(pg_temp.list(null,false,null,null,50,p2)->'items')<>0 then raise exception 'Follower reached another project';end if;
 -- Someone else gets nothing.
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if jsonb_array_length(pg_temp.list(null,false,null,null,50)->'items')<>0 or jsonb_array_length(pg_temp.list(p1,false,null,null,50)->'items')<>0 or public.open_my_notification('commentary:'||r1) is not null then raise exception 'Outsider saw a notification';end if;
 reset role;
 -- Reply branches off, as on the live site: each open reply stands alone, one under a resolved reply is still settled, and the count is still the badge.
 update private.reply_branch_controls set enabled=false;delete from public.review_reply_receipts where user_id=owner;set local role authenticated;perform set_config('request.jwt.claim.sub',owner::text,true);
 s:=pg_temp.list(null,false,null,null,50);
 if (select array_agg(i->>'key' order by i->>'key' collate "C") from jsonb_array_elements(s->'items') i)<>(select array_agg(x order by x collate "C") from unnest(array['commentary:'||r1,'commentary:'||r2,'commentary:'||r4]) x) then raise exception 'Flat list wrong: %',s;end if;
 select coalesce(sum(attention),0) into badge from public.review_activity_project_attention();
 if (s->>'waiting')::bigint<>2 or badge<>2 then raise exception 'Flat count and badge differ: % %',s->>'waiting',badge;end if;
 if jsonb_array_length(pg_temp.list(null,true,null,null,50)->'items')<>2 or exists(select 1 from jsonb_array_elements(pg_temp.list(null,true,null,null,50)->'items') i where (i->>'resolved')::boolean) then raise exception 'Flat attention shows a resolved reply';end if;
 s2:=public.open_my_notification('commentary:'||r2);
 if s2->>'reply_id'<>r2::text or (select count(*) from public.review_reply_receipts where user_id=owner)<>1 then raise exception 'Flat open failed';end if;
 -- Nothing new goes under a resolved reply, at any depth, until it is reopened. The commentary itself still takes replies.
 perform set_config('request.jwt.claim.sub',friend::text,true);
 foreach a in array array[r2,r3] loop
  begin insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values(n1,friend,'late',a);raise exception 'not blocked';
  exception when invalid_parameter_value then if sqlerrm<>'This reply is resolved' then raise;end if;end;
 end loop;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'fresh') returning id into a;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 update public.project_commentary_discussions set resolved_at=null where id=r2;
 if (pg_temp.list(null,false,null,null,50)->>'waiting')::int<>5 then raise exception 'Reopening did not bring back the replies under it: %',pg_temp.list(null,false,null,null,50);end if;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values(n1,owner,'after reopening',r3);
 update public.project_commentary_discussions set resolved_at=now() where id=r2;
 delete from public.project_commentary_discussions where id=a;
 -- Reply threads off too, the oldest mode.
 reset role;update private.reply_thread_controls set enabled=false;set local role authenticated;
 s:=pg_temp.list(null,false,null,null,50);select coalesce(sum(attention),0) into badge from public.personal_review_project_attention();
 if jsonb_array_length(s->'items')<>3 or (s->>'waiting')::bigint<>badge then raise exception 'Oldest mode wrong: % %',badge,s;end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if jsonb_array_length(pg_temp.list(null,false,null,null,50)->'items')<>0 or public.open_my_notification('commentary:'||r2) is not null then raise exception 'Outsider saw a flat notification';end if;
 reset role;
 if has_function_privilege('anon','public.my_notifications(bigint,bigint,boolean,boolean,text,uuid,timestamptz,text,integer,boolean)','EXECUTE') or has_function_privilege('anon','public.open_my_notification(text)','EXECUTE') or has_function_privilege('anon','private.my_notification_updates(bigint)','EXECUTE') then raise exception 'Signed-out access';end if;
end $$;
-- An article thread resolved while branches were on, then branches switched off: the reply, what is under it and a mention under it stay settled, and the count is still the badge.
do $$
declare owner uuid:='70000000-0000-4000-8000-000000000001';friend uuid:='70000000-0000-4000-8000-000000000002';p1 bigint;c bigint;a bigint;n1 bigint;root bigint;child bigint;mine bigint;under bigint;tagged bigint;beside bigint;own bigint;tags jsonb;s jsonb;badge bigint;mode text;
begin
 update private.review_filter_controls set enabled=true;update private.reply_branch_controls set enabled=true;update private.reply_thread_controls set enabled=true,article_mentions_enabled=true;
 select id into p1 from public.projects where slug='notify-one';select ch.id into c from public.chapters ch join public.books b on b.id=ch.book_id where b.slug='genesis' and ch.number=1;
 select id into n1 from public.commentaries where project_id=p1;
 insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values(p1,'chapter',c,'Settled article','x') returning id into a;
 select jsonb_build_array(jsonb_build_object('user_id',owner,'label','@'||u.handle)) into tags from private.usernames u where u.user_id=owner;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',owner::text,true);insert into public.chapter_intro_notes(article_id,body) values(a,'root') returning id into root;
 perform set_config('request.jwt.claim.sub',friend::text,true);insert into public.chapter_intro_notes(article_id,parent_id,body) values(a,root,'child') returning id into child;
 perform set_config('request.jwt.claim.sub',owner::text,true);insert into public.chapter_intro_notes(article_id,parent_id,body) values(a,child,'mine') returning id into mine;
 perform set_config('request.jwt.claim.sub',friend::text,true);
 insert into public.chapter_intro_notes(article_id,parent_id,body) values(a,mine,'under') returning id into under;
 insert into public.chapter_intro_notes(article_id,parent_id,body,mention_targets) values(a,child,(tags->0->>'label')||' look',tags) returning id into tagged;
 insert into public.chapter_intro_notes(article_id,parent_id,body) values(a,root,'beside') returning id into beside;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'editable') returning id into own;
 update public.project_commentary_discussions set body='edited' where id=own;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 if (select count(*) from jsonb_array_elements(pg_temp.list(p1,true,null,null,50)->'items') i where i->>'kind'='article')<>4 then raise exception 'Article fixture wrong: %',pg_temp.list(p1,true,null,null,50);end if;
 update public.chapter_intro_notes set resolved_at=now() where id=child;
 foreach mode in array array['branches on','branches off'] loop
  if mode='branches off' then reset role;update private.reply_branch_controls set enabled=false;set local role authenticated;end if;
  s:=pg_temp.list(null,false,null,null,50);
  if mode='branches on' then select coalesce(sum(attention),0) into badge from public.review_branch_project_attention();else select coalesce(sum(attention),0) into badge from public.review_activity_project_attention();end if;
  if (s->>'waiting')::bigint<>badge then raise exception '%: count % and badge % differ',mode,s->>'waiting',badge;end if;
  if (select array_agg(i->>'key') from jsonb_array_elements(s->'items') i where i->>'kind'='article')<>array['article:'||beside] then raise exception '%: a settled article reply is listed: %',mode,s;end if;
  if public.open_my_notification('article:'||child) is not null or public.open_my_notification('article:'||tagged) is not null then raise exception '%: a settled article reply opened',mode;end if;
 end loop;
 -- A resolved reply, and one under it, is read-only even for its author, and even in the update that reopens it. Reopened, it can be edited again.
 update public.project_commentary_discussions set resolved_at=now() where id=own;
 perform set_config('request.jwt.claim.sub',friend::text,true);
 begin update public.project_commentary_discussions set body='late' where id=own;raise exception 'not blocked';exception when invalid_parameter_value then if sqlerrm<>'This reply is resolved' then raise;end if;end;
 begin update public.project_commentary_discussions set body='late' where body='under settled';raise exception 'not blocked';exception when invalid_parameter_value then if sqlerrm<>'This reply is resolved' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 begin update public.project_commentary_discussions set body='late',resolved_at=null where id=own;raise exception 'not blocked';exception when invalid_parameter_value then if sqlerrm<>'This reply is resolved' then raise;end if;end;
 update public.project_commentary_discussions set resolved_at=null where id=own;
 perform set_config('request.jwt.claim.sub',friend::text,true);update public.project_commentary_discussions set body='edited again' where id=own;
 if (select body from public.project_commentary_discussions where id=own)<>'edited again' then raise exception 'Reopened reply not editable';end if;
 reset role;
end $$;
rollback;
