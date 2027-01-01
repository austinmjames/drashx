-- #271: one private like per approved work, a daily limit, blocks that say nothing, and totals hidden until the author shows them.
begin;
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) select ('27100000-0000-4000-8000-00000000000'||n)::uuid,'likes'||n||'@example.test',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select ('27100000-0000-4000-8000-00000000000'||n)::uuid,slug,version from public.legal_documents,generate_series(1,4) n where requires_acceptance on conflict do nothing;
insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and requires_acceptance on conflict(version) do nothing;
create function pg_temp.stored(what text,expected integer) returns void language plpgsql as $$declare n integer;begin
 select (select count(*) from private.work_likes)+(select count(*) from private.work_like_days)+(select count(*) from private.work_like_preferences) into n;
 if n<>expected then raise exception '% left % rows',what,n;end if;end$$;
create function pg_temp.who(u uuid) returns void language sql as $$select set_config('request.jwt.claim.sub',coalesce(u::text,''),true)$$;
do $$
declare author uuid:='27100000-0000-4000-8000-000000000001';reader uuid:='27100000-0000-4000-8000-000000000002';other uuid:='27100000-0000-4000-8000-000000000003';p bigint;v bigint;w uuid;hidden uuid;extra uuid;h text;r jsonb;n integer;
begin
 perform pg_temp.who(author);h:=public.my_username_status()->>'handle';
 insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version) select author,h,'Author',true,now(),version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1;
 insert into public.projects(slug,title,owner_id) values('likes','Likes',author) returning id into p;select min(id) into v from public.verses;
 insert into private.project_publications(project_id,published,consented_by,consented_at,title) values(p,true,author,now(),'Likes');
 for n in 1..33 loop
  with c as(insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(p,v,author,n,'note','Note '||n,'Body') returning id)
  insert into private.work_publications(commentary_id,project_id,author_id,requested_owner,approved_owner,status,source_hash,title,body,reference,byline,published_at)
   select id,p,author,author,author,'published',repeat('a',64),'Note '||n,'Body','Genesis 1:1',case when n<>2 then 'Author' end,now() from c;
 end loop;
 select id into w from private.work_publications where project_id=p and title='Note 1';select id into hidden from private.work_publications where project_id=p and title='Note 2';
 update private.project_publication_controls set enabled=true;update private.work_publication_controls set enabled=true;
 perform pg_temp.who(reader);
 if public.work_like_state(w) is not null or public.set_work_like(w,true) is not null or public.my_work_like_preferences() is not null then raise exception 'Likes start off';end if;
 perform public.set_work_like(w,false),public.set_work_like(gen_random_uuid(),true),public.set_my_work_like_preferences(false,false),public.set_my_work_like_preferences(true,true);
 perform pg_temp.stored('switched off',0);
 update private.work_like_controls set enabled=true;
 -- On, but no such work, one's own work, nobody signed in, or a policy not accepted: still nothing stored.
 perform public.set_work_like(gen_random_uuid(),true),public.set_my_work_like_preferences(false,false);
 perform pg_temp.who(author);perform public.set_work_like(w,true);perform pg_temp.who(null);perform public.set_work_like(w,true);
 delete from public.legal_acceptances where user_id=other;perform pg_temp.who(other);perform public.set_work_like(w,true),public.set_my_work_like_preferences(true,true);
 perform pg_temp.who(reader);perform pg_temp.stored('refused',0);
 if public.work_like_state(w) is distinct from '{"liked":false,"mine":false,"can_like":true,"count":null}'::jsonb then raise exception 'Starting state: %',public.work_like_state(w);end if;
 if not (public.set_work_like(w,true)->>'liked')::boolean or not (public.set_work_like(w,true)->>'liked')::boolean then raise exception 'Like';end if;
 if (select count(*) from private.work_likes where work_id=w)<>1 or (select used from private.work_like_days where user_id=reader)<>1 then raise exception 'Repeats are free and add nothing';end if;
 perform public.set_work_like(hidden,true);
 perform pg_temp.who(null);
 if public.set_work_like(w,true) is not null or public.work_like_state(w)->'count'<>'null'::jsonb or (public.work_like_state(w)->>'can_like')::boolean or public.profile_like_total(h) is not null then raise exception 'Signed out';end if;
 perform pg_temp.who(author);
 if public.set_work_like(w,true) is not null or (public.work_like_state(w)->>'count')::int<>1 or not (public.work_like_state(w)->>'mine')::boolean then raise exception 'An author likes nothing of their own and sees the total';end if;
 perform public.set_my_work_like_preferences(true,true);
 perform pg_temp.who(null);
 if (public.work_like_state(w)->>'count')::int is distinct from 1 then raise exception 'Shown on the work';end if;
 if public.profile_like_total(h) is distinct from 1 then raise exception 'A nameless work is left out of the profile total: %',public.profile_like_total(h);end if;
 -- A block takes the like out of every total, but the reader's own view does not change. Unblocking brings nothing back.
 insert into private.user_blocks(blocker_id,blocked_id) values(author,reader);
 if (public.work_like_state(w)->>'count')::int<>0 or public.profile_like_total(h)<>0 then raise exception 'A blocked like still counts';end if;
 perform pg_temp.who(reader);r:=public.work_like_state(hidden);
 if not (r->>'liked')::boolean or not (r->>'can_like')::boolean or r->'count'<>'null'::jsonb then raise exception 'A block showed: %',r;end if;
 -- Guessing who wrote a nameless work: signed in, signed out, blocked or not, nobody but its author gets a total, and a name decides it at once.
 perform pg_temp.who(null);if public.work_like_state(hidden)->'count'<>'null'::jsonb then raise exception 'A nameless total';end if;
 perform pg_temp.who(author);if public.work_like_state(hidden)->>'count' is null then raise exception 'The author lost their total';end if;
 update private.work_publications set byline='Author' where id=hidden;perform pg_temp.who(null);if public.work_like_state(hidden)->>'count' is null then raise exception 'A named total';end if;
 update private.work_publications set byline=null where id=hidden;perform pg_temp.who(reader);if public.work_like_state(hidden)->'count'<>'null'::jsonb then raise exception 'A name taken off';end if;
 select id into extra from private.work_publications where project_id=p and title='Note 3';r:=public.set_work_like(extra,true);
 if not (r->>'liked')::boolean or (select counted from private.work_likes where work_id=extra) then raise exception 'A new like across a block';end if;
 delete from private.user_blocks where blocker_id=author;perform pg_temp.who(null);
 if (public.work_like_state(w)->>'count')::int<>0 then raise exception 'Unblocking brought a like back';end if;
 -- Thirty a day. Removing gives none back.
 perform pg_temp.who(reader);
 for n in 4..30 loop perform public.set_work_like((select id from private.work_publications where project_id=p and title='Note '||n),true);end loop;
 if (select used from private.work_like_days where user_id=reader)<>30 then raise exception 'Used %',(select used from private.work_like_days where user_id=reader);end if;
 if (public.set_work_like(w,false)->>'liked')::boolean then raise exception 'Unlike';end if;
 r:=public.set_work_like(w,true);if (r->>'liked')::boolean or not (r->>'limited')::boolean then raise exception 'The limit: %',r;end if;
 update private.work_like_days set day=day-1 where user_id=reader;if not (public.set_work_like(w,true)->>'liked')::boolean then raise exception 'A new day';end if;
 -- Any change to what was approved starts again from none.
 update private.work_publications set byline='A. Author' where id=w;if not exists(select 1 from private.work_likes where work_id=w) then raise exception 'A new name cleared likes';end if;
 update private.work_publications set source_hash=repeat('b',64),body='New body' where id=w;if exists(select 1 from private.work_likes where work_id=w) then raise exception 'Revision';end if;
 update private.work_publications set status='withdrawn' where id=extra;if exists(select 1 from private.work_likes where work_id=extra) then raise exception 'Withdrawal';end if;
 update private.work_like_days set day=day-1 where user_id=reader;if public.set_work_like(extra,true) is not null or (select day from private.work_like_days where user_id=reader)=(now() at time zone 'utc')::date then raise exception 'Withdrawn work liked, or the attempt stored';end if;
 -- Off: nothing shows, and a like can still be taken back.
 update private.work_like_controls set enabled=false;
 if (public.work_like_state(hidden)->>'can_like')::boolean or public.work_like_state(hidden)->'count'<>'null'::jsonb or public.work_like_state(w) is not null or (public.set_work_like(hidden,false)->>'liked')::boolean then raise exception 'Off';end if;
 perform pg_temp.who(author);if public.set_my_work_like_preferences(true,false) is not null or public.set_my_work_like_preferences(false,false) is null then raise exception 'Hiding stays possible';end if;
 update private.work_like_controls set enabled=true;perform pg_temp.who(reader);perform public.set_work_like(w,true);
 update private.project_publications set published=false where project_id=p;if exists(select 1 from private.work_likes l join private.work_publications q on q.id=l.work_id where q.project_id=p) then raise exception 'Hidden project';end if;
 if public.work_like_state(w) is not null or public.set_work_like(w,true) is not null then raise exception 'Hidden work';end if;
 update private.project_publications set published=true where project_id=p;update private.work_like_days set used=0 where user_id=reader;perform public.set_work_like(w,true);
 if not exists(select 1 from private.work_likes where work_id=w) then raise exception 'Public again';end if;
 update private.project_publications set consented_by=other where project_id=p;if exists(select 1 from private.work_likes where work_id=w) then raise exception 'Another person''s consent';end if;
 if has_table_privilege('authenticated','private.work_likes','SELECT') or has_function_privilege('anon','public.set_work_like(uuid,boolean)','EXECUTE') then raise exception 'Access';end if;
end $$;
rollback;
