begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('27927900-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin execute command;raise exception 'allowed: %',command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % for %',sqlerrm,command;end if;end $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'cleanup-'||n||'@example.invalid',now() from generate_series(1,3) n;
insert into public.legal_acceptances(user_id,slug,version) select pg_temp.u(n),d.slug,d.version from generate_series(1,3) n cross join (select distinct on (slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc) d;
insert into public.projects(slug,title,owner_id) values('qa-cleanup','Synthetic cleanup',pg_temp.u(1));
insert into public.project_members(project_id,user_id,role) select id,pg_temp.u(n),'editor' from public.projects,generate_series(2,3) n where slug='qa-cleanup';
insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'qa-cleanup','QA','QA','QaClean',9997 from public.works where slug='tanakh';
insert into public.chapters(book_id,number) select id,1 from public.books where slug='qa-cleanup';
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,'QaClean.1.'||n,'Synthetic text' from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,4) n where b.slug='qa-cleanup';
create temporary table f as select p.id project from public.projects p where p.slug='qa-cleanup';
create temporary table v as select v.number n,v.id from public.verses v where v.osis_id like 'QaClean.1.%';
grant select on f,v to authenticated;
-- Member 2: note 1 no replies, note 2 with member 3's reply, note 3 later edited by the owner. Member 3 owns note 4.
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) select f.project,v.id,pg_temp.u(case when n=4 then 3 else 2 end),n,'callout','Private title '||n,'Private body '||n from f,v;
create temporary table c as select sort_order n,id from public.commentaries where project_id=(select project from f);grant select on c to authenticated;
insert into public.commentary_footnotes(commentary_id,sort_order,body) select id,1,'Private footnote' from c where n=2;
insert into public.project_commentary_discussions(commentary_id,author_id,body) select id,pg_temp.u(3),'Kept reply' from c where n=2;
insert into public.project_commentary_discussions(commentary_id,author_id,body) select id,pg_temp.u(2),'Member reply' from c where n in (2,4);
insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select f.project,'commentary',c.id,'{"body":"Private body 3"}',pg_temp.u(1) from f,c where n=3;
insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select f.project,'commentary',c.id,'{"body":"Private older body"}',pg_temp.u(2) from f,c where n=2;
-- Verse 1: member 3 wrote B, member 2 replaced it. Verse 2: writer unknown. Verse 3: member 3 edited last. Verse 4: member 2 only, no history.
insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select f.project,v.id,'Current '||n,true,pg_temp.u(case when n=3 then 3 else 2 end) from f,v;
insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) select f.project,'translation',v.id,x.content::jsonb,pg_temp.u(x.who) from f,v,(values(1,'{"body":"A","notes":[]}',3),(1,'{"body":"B","notes":[{"sort_order":1,"body":"Kept note"}]}',2),(1,'{"body":"C","notes":[]}',2),(2,'{"body":"Unknown","notes":[]}',2)) x(n,content,who) where x.n=v.n order by x.n,x.content;
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.u(3)::text,true);
do $$ begin perform pg_temp.fails(format('select public.preview_member_cleanup(%s,pg_temp.u(2))',(select project from f)),'42501');perform pg_temp.fails(format('select public.remove_member_with_cleanup(%s,pg_temp.u(2),''{}'',true,true,true)',(select project from f)),'42501');end $$;
select set_config('request.jwt.claim.sub',pg_temp.u(1)::text,true);
do $$ declare p bigint:=(select project from f);r jsonb:=public.preview_member_cleanup(p,pg_temp.u(2));begin
 if r<>'{"commentary":2,"commentary_placeholders":1,"commentary_skipped":1,"replies":2,"translations":1,"translations_skipped":2}'::jsonb then raise exception 'preview %',r;end if;
 perform pg_temp.fails(format('select public.preview_member_cleanup(%s,pg_temp.u(1))',p),'42501');
 perform pg_temp.fails(format('select public.remove_member_with_cleanup(%s,pg_temp.u(2),''{"commentary":9}'',true,true,true)',p),'40001');
 if not exists(select 1 from public.project_members where project_id=p and user_id=pg_temp.u(2)) then raise exception 'a stale preview must change nothing';end if;
 perform public.remove_member_with_cleanup(p,pg_temp.u(2),r,true,true,true);
end $$;
reset role;
do $$ declare p bigint:=(select project from f);begin
 if exists(select 1 from public.project_members where project_id=p and user_id=pg_temp.u(2)) or not exists(select 1 from public.project_members where project_id=p and user_id=pg_temp.u(3)) then raise exception 'membership';end if;
 if (select array_agg(n order by n) from c join public.commentaries k on k.id=c.id)<>array[2,3,4] then raise exception 'notes';end if;
 if not exists(select 1 from public.commentaries k join c on c.id=k.id where n=2 and k.body='This commentary was removed.' and k.title is null) or not exists(select 1 from public.commentaries k join c on c.id=k.id where n=3 and k.body='Private body 3') then raise exception 'placeholder or skipped note';end if;
 if (select count(*) from public.project_commentary_discussions d join c on c.id=d.commentary_id)<>1 or not exists(select 1 from public.project_commentary_discussions where body='Kept reply') then raise exception 'replies';end if;
 if exists(select 1 from private.project_revisions where project_id=p and content::text like '%Private older%') or exists(select 1 from public.commentary_footnotes where body='Private footnote') then raise exception 'removed text left behind';end if;
 if (select string_agg(t.body,',' order by v.n) from public.project_verse_translations t join v on v.id=t.verse_id where t.project_id=p)<>'B,Current 2,Current 3,Current 4' then raise exception 'translations';end if;
 if not exists(select 1 from public.project_verse_translation_footnotes n join v on v.id=n.verse_id where n.project_id=p and v.n=1 and n.body='Kept note') then raise exception 'translation notes';end if;
end $$;
-- The default keeps everything.
set local role authenticated;
do $$ declare p bigint:=(select project from f);r jsonb:=public.preview_member_cleanup(p,pg_temp.u(3));begin
 perform public.remove_member_with_cleanup(p,pg_temp.u(3),r,false,false,false);
end $$;
reset role;
do $$ begin if exists(select 1 from public.project_members where user_id=pg_temp.u(3)) then raise exception 'default must still remove access';end if;
 if not exists(select 1 from public.commentaries k join c on c.id=k.id where n=4 and k.body='Private body 4') then raise exception 'default must keep work';end if;end $$;
rollback;
