-- The per-project attention count (#737): who is counted, in all three reply modes, and who may ask.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.review_filter_controls set enabled=true;update private.reply_branch_controls set enabled=true;update private.reply_thread_controls set enabled=true,article_mentions_enabled=true;
insert into auth.users(id,email,email_confirmed_at) select ('73700000-0000-4000-8000-00000000000'||n)::uuid,'attention'||n||'@example.test',now() from generate_series(1,4) n;
create function pg_temp.attention(p_user uuid,p_mode text) returns bigint language plpgsql as $$ declare n bigint; begin
 perform set_config('request.jwt.claim.sub',coalesce(p_user::text,''),true);set local role authenticated;
 execute format('select coalesce(sum(attention),0) from public.%I()',p_mode) into n;reset role;return n;end $$;
do $$ declare owner uuid:='73700000-0000-4000-8000-000000000001';editor uuid:='73700000-0000-4000-8000-000000000002';viewer uuid:='73700000-0000-4000-8000-000000000003';outsider uuid:='73700000-0000-4000-8000-000000000004';
 b bigint;c bigint;v bigint;p bigint;n bigint;own bigint;top bigint;mid bigint;a bigint;note bigint;kid bigint;tag jsonb;modes text[]:=array['review_branch_project_attention','review_activity_project_attention','personal_review_project_attention'];
 mode text;got bigint[];
begin
 select id into b from public.books order by id limit 1;
 insert into public.chapters(book_id,number) values(b,737) returning id into c;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,1,'Att.737.1','x') returning id into v;
 insert into public.projects(slug,title,owner_id) values('attention-one','Attention one',owner) returning id into p;
 insert into public.project_members(project_id,user_id,role) values(p,editor,'editor'),(p,viewer,'viewer');
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v,owner,0,'note','mine') returning id into n;
 set local session_replication_role=replica;
 tag:=jsonb_build_array(jsonb_build_object('user_id',viewer::text,'label','Viewer'));
 -- 1: open reply to the owner's note. 2: names the viewer, under the first. 3: a direct reply to the editor.
 insert into public.project_commentary_discussions(commentary_id,author_id,body) values(n,editor,'top') returning id into top;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets,reply_to_id,thread_root_id) values(n,editor,'named',tag,top,top) returning id into mid;
 insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,thread_root_id) values(n,owner,'direct',mid,top) returning id into own;
 insert into private.commentary_direct_reply_targets(reply_id,recipient_id) values(own,editor);
 insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values(p,'chapter',c,'Article','x') returning id into a;
 insert into public.chapter_intro_notes(article_id,author_id,body) values(a,owner,'root') returning id into note;
 insert into public.chapter_intro_notes(article_id,author_id,parent_id,thread_root_id,body) values(a,editor,note,note,'answer') returning id into kid;
 insert into private.article_direct_reply_targets(reply_id,recipient_id) values(kid,owner);
 insert into private.article_mention_targets(reply_id,recipient_id) values(kid,viewer);
 set local session_replication_role=origin;
 foreach mode in array modes loop
  got:=array[pg_temp.attention(owner,mode),pg_temp.attention(editor,mode),pg_temp.attention(viewer,mode),pg_temp.attention(outsider,mode),pg_temp.attention(null,mode)];
  if got<>(case when mode='personal_review_project_attention' then array[2,0,1,0,0] else array[3,1,2,0,0] end)::bigint[] then raise exception '% counts wrong: %',mode,got;end if;
 end loop;
 -- Blocked either way: that person's replies are not counted.
 insert into private.user_blocks(blocker_id,blocked_id) values(editor,owner);
 if pg_temp.attention(owner,modes[1])<>0 or pg_temp.attention(editor,modes[1])<>0 or pg_temp.attention(viewer,modes[1])<>2 then raise exception 'Blocked replies counted';end if;
 delete from private.user_blocks where blocker_id=editor;
 -- Reading ends a mention, not an unresolved reply to my note. An edit after reading counts again.
 insert into public.review_reply_receipts(user_id,reply_id,read_at) values(viewer,mid,now()),(owner,mid,now());update public.review_reply_receipts set read_at=now();
 if pg_temp.attention(viewer,modes[1])<>1 or pg_temp.attention(owner,modes[1])<>3 then raise exception 'Read replies wrong';end if;
 set local session_replication_role=replica;update public.project_commentary_discussions set edited_at=now()+interval '1 minute' where id=mid;set local session_replication_role=origin;
 if pg_temp.attention(viewer,modes[1])<>2 then raise exception 'Edited reply not counted again';end if;
 -- Resolving the start settles everything under it, even with the reply between them gone.
 set local session_replication_role=replica;update public.project_commentary_discussions set resolved_at=now() where id=top;delete from public.project_commentary_discussions where id=mid;update public.chapter_intro_notes set resolved_at=now() where id=note;set local session_replication_role=origin;
 foreach mode in array modes loop
  if pg_temp.attention(owner,mode)+pg_temp.attention(editor,mode)+pg_temp.attention(viewer,mode)<>0 then raise exception '%: resolved thread counted',mode;end if;
 end loop;
 set local session_replication_role=replica;update public.project_commentary_discussions set resolved_at=null where id=top;set local session_replication_role=origin;
 if pg_temp.attention(owner,modes[1])<>1 then raise exception 'Reopened reply not counted';end if;
 -- Leaving the project ends it at once.
 delete from public.project_members where project_id=p and user_id=editor;
 if pg_temp.attention(editor,modes[1])<>0 then raise exception 'Former member still counted';end if;
 update private.reply_branch_controls set enabled=false;if exists(select 1 from public.review_branch_project_attention()) then raise exception 'Branch count answered while off';end if;
end $$;
do $$ begin
 if has_function_privilege('anon','private.my_project_attention(boolean)','execute') or has_function_privilege('anon','public.review_branch_project_attention()','execute')
  or has_function_privilege('anon','public.review_activity_project_attention()','execute') or has_function_privilege('anon','public.personal_review_project_attention()','execute') then raise exception 'Signed-out visitors may ask';end if;
end $$;
rollback;
