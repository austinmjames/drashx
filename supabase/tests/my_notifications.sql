-- #700: the notifications list against real rows, permissions and the badge.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.review_filter_controls set enabled=true;update private.reply_branch_controls set enabled=true;update private.reply_thread_controls set enabled=true;
update private.project_publication_controls set enabled=true;update private.project_community_controls set enabled=true;update private.project_discussion_controls set enabled=true;
insert into auth.users(id,email,email_confirmed_at) select ('70000000-0000-4000-8000-00000000000'||n)::uuid,'notify'||n||'@example.test',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select ('70000000-0000-4000-8000-00000000000'||n)::uuid,slug,version from public.legal_documents,generate_series(1,3) n where requires_acceptance on conflict do nothing;
create temp table t(k text primary key,v bigint) on commit drop;grant all on t to authenticated;
do $$
declare owner uuid:='70000000-0000-4000-8000-000000000001';friend uuid:='70000000-0000-4000-8000-000000000002';outsider uuid:='70000000-0000-4000-8000-000000000003';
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
 perform set_config('request.jwt.claim.sub',friend::text,true);set local role authenticated;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'open') returning id into r1;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n1,friend,'settled') returning id into r2;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values(n1,friend,'under settled',r2) returning id into r3;
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n2,friend,'elsewhere') returning id into r4;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 update public.project_commentary_discussions set resolved_at=now() where id=r2;
 if not public.set_project_announcement(p1,null,0,'publish','News','Body') then raise exception 'fixture announcement';end if;
 -- One list: open, resolved branch once, both projects; the count matches the badge.
 s:=public.my_notifications(null,false,null,null,50);
 if (select array_agg(i->>'key' order by i->>'key' collate "C") from jsonb_array_elements(s->'items') i)<>(select array_agg(x order by x collate "C") from unnest(array['commentary:'||r1,'commentary:'||r2,'commentary:'||r4]) x) then raise exception 'All projects list wrong: %',s;end if;
 select coalesce(sum(attention),0) into badge from public.review_branch_project_attention();
 if (s->>'waiting')::bigint<>2 or badge<>2 then raise exception 'Count and badge differ: % %',s->>'waiting',badge;end if;
 s2:=public.my_notifications(p1,true,null,null,50);
 if jsonb_array_length(s2->'items')<>1 or s2->'items'->0->>'key'<>'commentary:'||r1 or s2->'items'->0->>'resolved_at' is not null then raise exception 'Needs attention wrong: %',s2;end if;
 if s2->'items'->0 ? 'counts' or s2->'items'->0 ? 'needs_attention' then raise exception 'Working columns exposed';end if;
 -- Every row once, whatever the page size, even at one identical time.
 k:=null;
 loop
  s2:=public.my_notifications(null,false,case when k is null then null else (select (i->>'created_at')::timestamptz from jsonb_array_elements(s->'items') i where i->>'key'=k) end,k,1);
  exit when jsonb_array_length(s2->'items')=0;k:=s2->'items'->0->>'key';if k=any(seen) then raise exception 'Row repeated: %',k;end if;seen:=seen||k;
 end loop;
 if cardinality(seen)<>3 then raise exception 'Paging lost a row: %',seen;end if;
 -- Refused input is null, not an empty list.
 if public.my_notifications(null,false,null,null,0) is not null or public.my_notifications(null,false,now(),null,5) is not null or public.my_notifications(null,false,null,null,51) is not null then raise exception 'Bad input accepted';end if;
 -- Opening marks only that reply read, and only for someone who has it in their list.
 s2:=public.open_my_notification('commentary:'||r1);
 if s2->>'project_slug'<>'notify-one' or (s2->>'verse_number')::int<>1 or (select count(*) from public.review_reply_receipts where user_id=owner)<>1 then raise exception 'Open failed: %',s2;end if;
 if public.open_my_notification('commentary:'||r3) is not null or public.open_my_notification('commentary:1 or 1=1') is not null or public.open_my_notification(null) is not null then raise exception 'Opened a row outside the list';end if;
 -- Project updates: the member sees them, by project, and not as needing attention.
 perform set_config('request.jwt.claim.sub',friend::text,true);
 s:=public.my_notifications(p1,false,null,null,50);
 if jsonb_array_length(s->'items')<>1 or s->'items'->0->>'kind'<>'update' or s->'items'->0->>'item_title'<>'News' or (s->>'waiting')::int<>1 then raise exception 'Update missing: %',s;end if;
 if jsonb_array_length(public.my_notifications(p2,false,null,null,50)->'items')<>0 or jsonb_array_length(public.my_notifications(null,true,null,null,50)->'items')<>0 then raise exception 'Update in the wrong view';end if;
 if public.open_my_notification('commentary:'||r1) is not null then raise exception 'Own reply opened as a notification';end if;
 s2:=public.open_my_notification(s->'items'->0->>'key');
 if s2->>'kind'<>'update' or s2->>'announcement_id' is null or (public.my_notifications(null,false,null,null,50)->>'waiting')::int<>0 then raise exception 'Update not read: %',s2;end if;
 -- Someone else gets nothing.
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if jsonb_array_length(public.my_notifications(null,false,null,null,50)->'items')<>0 or jsonb_array_length(public.my_notifications(p1,false,null,null,50)->'items')<>0 or public.open_my_notification('commentary:'||r1) is not null then raise exception 'Outsider saw a notification';end if;
 reset role;
 -- Switched off is null, so the page can say it failed.
 update private.reply_branch_controls set enabled=false;set local role authenticated;perform set_config('request.jwt.claim.sub',owner::text,true);
 if public.my_notifications(null,false,null,null,50) is not null then raise exception 'Empty list while switched off';end if;
 reset role;
 if has_function_privilege('anon','public.my_notifications(bigint,boolean,timestamptz,text,integer)','EXECUTE') or has_function_privilege('anon','public.open_my_notification(text)','EXECUTE') or has_function_privilege('anon','private.my_notification_updates(bigint)','EXECUTE') then raise exception 'Signed-out access';end if;
end $$;
rollback;
