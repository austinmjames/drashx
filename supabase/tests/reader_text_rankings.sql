-- #60: a reading order belongs to one reader, and to a project only while they can read it.
begin;
-- Anonymous and ordinary signed-in callers cannot enumerate or advance the
-- identity sequence; the database definer can still allocate IDs on saves.
-- The service role is not an app-facing ranking mutation endpoint.
do $$begin
 if has_function_privilege('anon','public.save_my_text_ranking(bigint,text,text,text[],bigint)','EXECUTE')
 or has_function_privilege('service_role','public.save_my_text_ranking(bigint,text,text,text[],bigint)','EXECUTE')
 or not has_function_privilege('authenticated','public.save_my_text_ranking(bigint,text,text,text[],bigint)','EXECUTE') then
  raise exception 'Reader ranking function grants differ from the authenticated-only interface';
 end if;
 if has_sequence_privilege('anon','public.reader_text_rankings_id_seq','USAGE,SELECT,UPDATE')
 or has_sequence_privilege('authenticated','public.reader_text_rankings_id_seq','USAGE,SELECT,UPDATE') then
  raise exception 'Reader ranking identity sequence exposed to ordinary callers';
 end if;
end$$;
insert into public.projects(slug,title,owner_id) values('rank-one','Ranks','22222222-2222-4222-8222-222222222222'),('rank-two','Other','11111111-1111-4111-8111-111111111111');
insert into public.project_members(project_id,user_id,role) select id,'44444444-4444-4444-8444-444444444444','viewer' from public.projects where slug='rank-one';
select set_config('r.one',(select id::text from public.projects where slug='rank-one'),true),set_config('r.two',(select id::text from public.projects where slug='rank-two'),true);
create function pg_temp.refused(q text) returns void language plpgsql as $$begin begin execute q; exception when insufficient_privilege or check_violation or unique_violation or not_null_violation then return; end; raise exception 'Accepted: %',q; end$$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
set local role authenticated;
do $$declare r record;begin
 select * into r from public.save_my_text_ranking(null,'tanakh','translation','{asv,luther-1912}',0);
 if (r.saved,r.revision) is distinct from (true,1::bigint) then raise exception 'First save: %',r;end if;
 -- The same request again is already done. A different one on an old revision is refused and told what is saved.
 select * into r from public.save_my_text_ranking(null,'tanakh','translation','{asv,luther-1912}',0);
 if (r.saved,r.revision) is distinct from (true,1::bigint) then raise exception 'Repeated save: %',r;end if;
 select * into r from public.save_my_text_ranking(null,'tanakh','translation','{segond-1910}',1);
 if (r.saved,r.revision) is distinct from (true,2::bigint) then raise exception 'Second save: %',r;end if;
 select * into r from public.save_my_text_ranking(null,'tanakh','translation','{asv}',1);
 if (r.saved,r.revision,r.editions) is distinct from (false,2::bigint,array['segond-1910']) then raise exception 'Late save: %',r;end if;
 select * into r from public.save_my_text_ranking(null,'tanakh','translation','{asv}',0);
 if r.saved is distinct from false then raise exception 'Late first save: %',r;end if;
 perform public.save_my_text_ranking(current_setting('r.one')::bigint,'tanakh','translation','{asv}',0),public.save_my_text_ranking(null,'new-testament','translation','{}',0);
end$$;
do $$begin if (select count(*) from public.reader_text_rankings)<>3 or (select editions from public.reader_text_rankings where project_id is null and category='tanakh') is distinct from array['segond-1910'] then raise exception 'Own orders were not saved once each';end if;end$$;
select pg_temp.refused(format('select public.save_my_text_ranking(%s,''tanakh'',''translation'',''{asv}'',0)',current_setting('r.two')));
-- Doubled, oversized, nested, empty and malformed lists, also when the site's own route is bypassed.
select pg_temp.refused(format('select public.save_my_text_ranking(null,''quran'',''translation'',%L,0)',bad)) from unnest(array['{"a b"}','{a,b,c,d,e,f}','{asv,asv}','{asv,NULL}','{{a,b},{c,d}}','{""}','{"asv,kjv"}','{'||repeat('a',81)||'}']) bad;
select pg_temp.refused('select public.save_my_text_ranking(null,''quran'',''translation'',null,0)');
select pg_temp.refused('select public.save_my_text_ranking(null,''quran'',''other'',''{a}'',0)');
select pg_temp.refused('insert into public.reader_text_rankings(category,kind,editions) values(''quran'',''translation'',''{asv}'')');
select pg_temp.refused('update public.reader_text_rankings set editions=''{asv}''');
select pg_temp.refused('delete from public.reader_text_rankings');
-- Another member, even the owner, sees nothing of it.
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$begin if exists(select 1 from public.reader_text_rankings) then raise exception 'Another reader sees the order';end if;end$$;
reset role;
delete from public.project_members where user_id='44444444-4444-4444-8444-444444444444' and project_id=current_setting('r.one')::bigint;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
set local role authenticated;
do $$begin if (select count(*) from public.reader_text_rankings)<>2 then raise exception 'A former member still reads the project order';end if;end$$;
select pg_temp.refused(format('select public.save_my_text_ranking(%s,''tanakh'',''translation'',''{luther-1912}'',1)',current_setting('r.one')));
select pg_temp.refused('select nextval(''public.reader_text_rankings_id_seq'')');
reset role; set local role service_role;
select pg_temp.refused('select public.save_my_text_ranking(null,''tanakh'',''translation'',''{asv}'',0)');
reset role; set local role anon;
select pg_temp.refused('select nextval(''public.reader_text_rankings_id_seq'')');
select pg_temp.refused('select * from public.reader_text_rankings');
select pg_temp.refused('select public.save_my_text_ranking(null,''tanakh'',''translation'',''{asv}'',0)');
rollback;
