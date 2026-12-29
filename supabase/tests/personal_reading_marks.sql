-- #180: activation gate and account-private RLS, with synthetic canonical anchors.
begin;
insert into auth.users(id) values ('18000000-0000-4000-8000-000000000001'),('18000000-0000-4000-8000-000000000002');
do $$
declare a uuid:='18000000-0000-4000-8000-000000000001'; b uuid:='18000000-0000-4000-8000-000000000002'; book_id bigint; c bigint; other_c bigint; v bigint; v2 bigint; other_v bigint; mark_id uuid; n bigint;
begin
 select id into strict book_id from public.books where slug='genesis';
 insert into public.chapters(book_id,number) values(book_id,1801) returning id into c;
 insert into public.chapters(book_id,number) values(book_id,1802) returning id into other_c;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,1,'Marks1801.1','א') returning id into v;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(c,2,'Marks1801.2','ב') returning id into v2;
 insert into public.verses(chapter_id,number,osis_id,original_text) values(other_c,1,'Marks1802.1','ג') returning id into other_v;
 if has_table_privilege('anon','public.personal_reading_marks','SELECT') or has_function_privilege('anon','public.personal_reading_marks_available()','EXECUTE') then raise exception 'anon granted';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);set local role authenticated;
 if public.personal_reading_marks_available() then raise exception 'default gate open';end if;
 begin insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v,v,'bookmark');raise exception 'off gate allowed write';exception when insufficient_privilege then null;end;
 reset role;update private.personal_reading_mark_controls set enabled=true;
 set local role authenticated;
 if not public.personal_reading_marks_available() then raise exception 'gate did not open';end if;
 insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v,v2,'bookmark') returning id into mark_id;
 begin insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v,other_v,'bookmark');raise exception 'cross chapter allowed';exception when check_violation then null;end;
 begin insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v2,v,'bookmark');raise exception 'reverse range allowed';exception when check_violation then null;end;
 begin insert into public.personal_reading_marks(user_id,chapter_id,start_verse_id,end_verse_id,kind) values(b,c,v,v,'bookmark');raise exception 'owner override allowed';exception when insufficient_privilege then null;end;
 begin insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v,v2,'bookmark');raise exception 'duplicate allowed';exception when unique_violation then null;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 select count(*) into n from public.personal_reading_marks where id=mark_id;if n<>0 then raise exception 'other account read';end if;
 delete from public.personal_reading_marks where id=mark_id;get diagnostics n=row_count;if n<>0 then raise exception 'other account delete';end if;
 perform set_config('request.jwt.claims','{"is_anonymous":true}',true);
 if public.personal_reading_marks_available() then raise exception 'anonymous auth session allowed';end if;
 begin insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind) values(c,v,v,'bookmark');raise exception 'anonymous write allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{}',true);perform set_config('request.jwt.claim.sub',a::text,true);
 if not exists(select 1 from public.personal_reading_marks where id=mark_id) then raise exception 'owner mark missing';end if;
 reset role;update private.personal_reading_mark_controls set enabled=false;
 set local role authenticated;
 if public.personal_reading_marks_available() or exists(select 1 from public.personal_reading_marks) then raise exception 'disabled read';end if;
 reset role;if not exists(select 1 from public.personal_reading_marks where id=mark_id) then raise exception 'disable destroyed mark';end if;
end $$;
rollback;
