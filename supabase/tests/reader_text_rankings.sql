-- #60: a reading order belongs to one reader, and to a project only while they can read it.
begin;
insert into public.projects(slug,title,owner_id) values('rank-one','Ranks','22222222-2222-4222-8222-222222222222'),('rank-two','Other','11111111-1111-4111-8111-111111111111');
insert into public.project_members(project_id,user_id,role) select id,'44444444-4444-4444-8444-444444444444','viewer' from public.projects where slug='rank-one';
select set_config('r.one',(select id::text from public.projects where slug='rank-one'),true),set_config('r.two',(select id::text from public.projects where slug='rank-two'),true);
create function pg_temp.refused(q text) returns void language plpgsql as $$begin begin execute q; exception when insufficient_privilege or check_violation or unique_violation then return; end; raise exception 'Accepted: %',q; end$$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
set local role authenticated;
insert into public.reader_text_rankings(project_id,category,kind,editions) values(null,'tanakh','translation','{asv,luther-1912}'),(current_setting('r.one')::bigint,'tanakh','translation','{asv}'),(null,'new-testament','translation','{}');
insert into public.reader_text_rankings(project_id,category,kind,editions) values(null,'tanakh','translation','{segond-1910}') on conflict(user_id,project_id,category,kind) do update set editions=excluded.editions;
do $$begin if (select count(*) from public.reader_text_rankings)<>3 or (select editions from public.reader_text_rankings where project_id is null and category='tanakh') is distinct from array['segond-1910'] then raise exception 'Own orders were not saved once each';end if;end$$;
select pg_temp.refused(format('insert into public.reader_text_rankings(project_id,category,kind,editions) values(%s,''tanakh'',''translation'',''{asv}'')',current_setting('r.two')));
select pg_temp.refused('insert into public.reader_text_rankings(user_id,category,kind,editions) values(''22222222-2222-4222-8222-222222222222'',''quran'',''translation'',''{asv}'')');
select pg_temp.refused('insert into public.reader_text_rankings(category,kind,editions) values(''quran'',''translation'',''{"a b"}'')');
select pg_temp.refused('insert into public.reader_text_rankings(category,kind,editions) values(''quran'',''translation'',''{a,b,c,d,e,f}'')');
select pg_temp.refused('insert into public.reader_text_rankings(category,kind,editions) values(''quran'',''other'',''{a}'')');
select pg_temp.refused('update public.reader_text_rankings set user_id=''22222222-2222-4222-8222-222222222222''');
-- Another member, even the owner, sees nothing of it.
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$begin if exists(select 1 from public.reader_text_rankings) then raise exception 'Another reader sees the order';end if;end$$;
reset role;
delete from public.project_members where user_id='44444444-4444-4444-8444-444444444444' and project_id=current_setting('r.one')::bigint;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
set local role authenticated;
do $$begin if (select count(*) from public.reader_text_rankings)<>2 then raise exception 'A former member still reads the project order';end if;end$$;
reset role; set local role anon;
select pg_temp.refused('select * from public.reader_text_rankings');
rollback;
