-- #227: exact account/verse/project scope, no accidental broad mark.
begin;
insert into auth.users(id) values
 ('22700000-0000-4000-8000-000000000001'),
 ('22700000-0000-4000-8000-000000000002'),
 ('22700000-0000-4000-8000-000000000003'),
 ('22700000-0000-4000-8000-000000000004');
do $$
declare owner uuid:='22700000-0000-4000-8000-000000000001'; editor uuid:='22700000-0000-4000-8000-000000000002'; viewer uuid:='22700000-0000-4000-8000-000000000003'; outsider uuid:='22700000-0000-4000-8000-000000000004';
 b bigint;c bigint;c2 bigint;v bigint;v2 bigint;v3 bigint;p bigint;p2 bigint;mine bigint;n bigint;n2 bigint;n3 bigint;n4 bigint;other bigint;got bigint[];stamp timestamptz;
begin
 select id into b from public.books where osis_code='Gen';
 insert into public.chapters(book_id,number) values(b,227) returning id into c;
 insert into public.chapters(book_id,number) values(b,228) returning id into c2;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,1,'ReaderAtt.227.1','א') returning id into v;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,2,'ReaderAtt.227.2','ב') returning id into v2;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c2,1,'ReaderAtt.228.1','ג') returning id into v3;
 insert into public.projects(slug,title,owner_id) values('reader-attention-fixture','Fixture A',owner) returning id into p;
 insert into public.projects(slug,title,owner_id) values('reader-attention-other','Fixture B',owner) returning id into p2;
 insert into public.project_members(project_id,user_id,role) values(p,editor,'editor'),(p,viewer,'viewer');
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v,owner,0,'note','own') returning id into mine;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v,editor,1,'note','collaborator 1') returning id into n;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v,editor,2,'note','collaborator 2') returning id into n2;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v2,editor,0,'note','other verse') returning id into n3;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v3,editor,0,'note','other chapter') returning id into n4;
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p2,v,owner,0,'note','other project') returning id into other;
 perform set_config('request.jwt.claim.sub',owner::text,true);set local role authenticated;
 select array_agg(commentary_id order by commentary_id) into got from public.reader_chapter_commentary_unread(p,c);
 if got is distinct from array[n,n2,n3] then raise exception 'own/other chapter included: %',got;end if;
 if public.mark_reader_commentaries_read(p,c,v,array[n,other]) is not null
   or public.mark_reader_commentaries_read(p,c,v,array[n,n3]) is not null
   or public.mark_reader_commentaries_read(p,c,v,array[n,n]) is not null
   or public.mark_reader_commentaries_read(p,c,v,array[mine]) is not null
   or public.mark_reader_commentaries_read(p,c2,v,array[n]) is not null
   or public.mark_reader_commentaries_read(p,c,v,array[n,null]::bigint[]) is not null
   then raise exception 'invalid/mixed batch accepted';end if;
 if exists(select 1 from private.reader_commentary_receipts) then raise exception 'invalid batch partly wrote';end if;
 if public.mark_reader_commentaries_read(p,c,v,array[n]) is distinct from array[n] then raise exception 'mark failed';end if;
 select read_at into stamp from private.reader_commentary_receipts where commentary_id=n;
 if public.mark_reader_commentaries_read(p,c,v,array[n]) is distinct from array[n] then raise exception 'repeat failed';end if;
 if (select read_at from private.reader_commentary_receipts where commentary_id=n) is distinct from stamp then raise exception 'repeat changed timestamp';end if;
 select array_agg(commentary_id order by commentary_id) into got from public.reader_chapter_commentary_unread(p,c);
 if got is distinct from array[n2,n3] then raise exception 'unopened cards marked read: %',got;end if;
 if not exists(select 1 from public.reader_chapter_commentary_unread(p,c2) where commentary_id=n4) then raise exception 'other chapter read';end if;
 reset role;
 -- Late commentary cannot be consumed by a request that named older IDs.
 insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values(p,v,editor,3,'note','arrived later') returning id into n4;
 perform set_config('request.jwt.claim.sub',owner::text,true);set local role authenticated;
 if public.mark_reader_commentaries_read(p,c,v,array[n2]) is distinct from array[n2] then raise exception 'mark second failed';end if;
 if not exists(select 1 from public.reader_chapter_commentary_unread(p,c) where commentary_id=n4) then raise exception 'late commentary consumed';end if;
 reset role;
 perform set_config('request.jwt.claim.sub',viewer::text,true);set local role authenticated;
 if exists(select 1 from private.reader_commentary_receipts) then raise exception 'another user receipt visible';end if;
 if not exists(select 1 from public.reader_chapter_commentary_unread(p,c) where commentary_id=n) then raise exception 'owner receipt cleared viewer';end if;
 if public.mark_reader_commentaries_read(p,c,v,array[n]) is distinct from array[n] then raise exception 'read-only member may not mark read';end if;
 if exists(select 1 from public.reader_chapter_commentary_unread(p2,c)) then raise exception 'inaccessible project disclosed';end if;
 if public.mark_reader_commentaries_read(p2,c,v,array[other]) is not null then raise exception 'inaccessible project written';end if;
 begin insert into private.reader_commentary_receipts(user_id,commentary_id) values(owner,n3);raise exception 'other user receipt inserted';exception when insufficient_privilege then null;end;
 reset role;
 perform set_config('request.jwt.claim.sub',outsider::text,true);set local role authenticated;
 if exists(select 1 from public.reader_chapter_commentary_unread(p,c)) or public.mark_reader_commentaries_read(p,c,v,array[n]) is not null then raise exception 'outsider read/wrote';end if;
 reset role;
 delete from public.project_members where project_id=p and user_id=viewer;
 perform set_config('request.jwt.claim.sub',viewer::text,true);set local role authenticated;
 if exists(select 1 from private.reader_commentary_receipts) or public.mark_reader_commentaries_read(p,c,v,array[n2]) is not null then raise exception 'former member receipt exposed';end if;
 reset role;
 if has_function_privilege('anon','public.reader_chapter_commentary_unread(bigint,bigint)','execute') or has_function_privilege('anon','public.mark_reader_commentaries_read(bigint,bigint,bigint,bigint[])','execute') then raise exception 'anon grants';end if;
end $$;
rollback;
