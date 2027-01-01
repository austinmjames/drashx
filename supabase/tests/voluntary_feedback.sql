-- Synthetic only. All fixture data and controls rolled back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,
 add column if not exists banned_until timestamptz,add column if not exists is_anonymous boolean default false;
create function pg_temp.fuser(n int) returns uuid language sql immutable as $$select ('27800000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid$$;
create function pg_temp.fact(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.fuser(n)::text,true)$$;
create function pg_temp.fassert(ok boolean,msg text) returns void language plpgsql as $$begin if not coalesce(ok,false) then raise exception 'Failure: %',msg;end if;end$$;
create function pg_temp.ffail(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'Wrong error wanted % got % %',wanted,sqlstate,sqlerrm;end if;return;end;raise exception 'Allowed %',command;end$$;
insert into auth.users(id,email,email_confirmed_at,banned_until,is_anonymous)
 select pg_temp.fuser(n),'feedback'||n||'@example.invalid',case when n=14 then null else now() end,
 case when n=16 then now()+interval '1 day' end,n=17 from generate_series(1,17)n;
insert into public.legal_acceptances(user_id,slug,version)
 select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
 where u.id in(select pg_temp.fuser(n) from generate_series(1,17)n where n<>15);
insert into private.site_admins(user_id) values(pg_temp.fuser(13));
insert into private.admin_internal_accounts(user_id) values(pg_temp.fuser(11)),(pg_temp.fuser(13));
select pg_temp.fassert(not (select enabled or public_enabled from private.feedback_controls),'default-off gates');
set local role anon;select set_config('request.jwt.claim.sub','',true);
select pg_temp.fassert(public.read_public_feedback()='{"visible":false,"reviews":[]}'::jsonb,'guest off');
select pg_temp.ffail('select public.my_feedback()','42501');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),5,null,false,null,''reader'')','42501');
select pg_temp.ffail('select public.admin_feedback(current_date,current_date)','42501');
select pg_temp.ffail('select * from private.user_feedback','42501');
reset role;
set local role authenticated;select pg_temp.fact(1);
select pg_temp.fassert(public.my_feedback()->>'canSubmit'='false','off even signed in');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),5,null,false,null,''reader'')','42501');
reset role;
update private.feedback_controls set enabled=true,public_enabled=true;
set local role authenticated;
do $$begin
 for n in 14..17 loop perform pg_temp.fact(n);
  perform pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),5,null,false,null,''reader'')','42501');
 end loop;
end$$;
select pg_temp.fact(1);
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),6,null,false,null,''reader'')','22023');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),4,repeat(''a'',1001),false,null,''reader'')','22023');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),4,null,true,''email@example.invalid'',''reader'')','22023');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),4,null,false,''name'',''reader'')','22023');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),4,null,false,null,''/private/verse?x=1'')','22023');
select pg_temp.ffail('select public.admin_moderate_feedback(1,1,''approved'',null,true)','42501');
select pg_temp.ffail('select public.admin_feedback(current_date,current_date)','42501');
select pg_temp.ffail('select * from private.user_feedback','42501');
select pg_temp.ffail('select * from private.feedback_controls','42501');
-- 10 genuine external submitted reviews, 1 internal and 1 private.
do $$begin
 for n in 1..12 loop perform pg_temp.fact(n);
  perform pg_temp.fassert((public.save_my_feedback(0,pg_temp.fuser(n),case when n=1 then 1 else 5 end,'Comment '||n,n<>12,
    case when n<>12 then 'Reviewer '||n end,'writing')->>'revision')::int=1,'first submit '||n);
 end loop;
end$$;
select pg_temp.fact(1);
select pg_temp.fassert((public.save_my_feedback(0,pg_temp.fuser(1),1,'Comment 1',true,'Reviewer 1','writing')->>'revision')::int=1,'exact retry');
select pg_temp.ffail('select public.save_my_feedback(0,pg_temp.fuser(1),5,''Changed'',true,''Reviewer 1'',''writing'')','40001');
select pg_temp.ffail('select public.save_my_feedback(0,gen_random_uuid(),5,''Changed'',true,''Reviewer 1'',''writing'')','40001');
select pg_temp.fact(12);select pg_temp.fassert(public.my_feedback()->>'displayName' is null and public.my_feedback()->>'comment'='Comment 12','private owner record');
select pg_temp.fact(13);
select pg_temp.fassert(jsonb_array_length(public.admin_feedback(current_date,current_date,'all'))=12,'admin all');
select pg_temp.fassert(jsonb_array_length(public.admin_feedback(current_date,current_date,'internal'))=1,'admin internal');
select pg_temp.fassert(jsonb_array_length(public.admin_feedback(current_date,current_date,'external'))=11,'admin external');
select pg_temp.fassert((public.admin_feedback(current_date,current_date,'all',null,1)->0)->>'id' is not null,'admin pagination');
-- Store admin list with opaque IDs in temp table for this test only.
create temp table fixture_feedback as select (x->>'id')::bigint id,(x->>'revision')::bigint revision,x->>'comment' comment
 from jsonb_array_elements(public.admin_feedback(current_date,current_date)) x;
select pg_temp.ffail('select public.admin_moderate_feedback((select id from fixture_feedback where comment=''Comment 11''),1,''approved'',null,false)','22023');
select pg_temp.ffail('select public.admin_moderate_feedback((select id from fixture_feedback where comment=''Comment 12''),1,''approved'',null,false)','22023');
do $$begin for n in 1..4 loop
 perform pg_temp.fassert(public.admin_moderate_feedback((select id from fixture_feedback where comment='Comment '||n),1,'approved',null,true),'approve and pin '||n);
end loop;end$$;
select pg_temp.fassert(public.read_public_feedback()='{"visible":false,"reviews":[]}'::jsonb,'four insufficient');
select pg_temp.ffail('select public.admin_moderate_feedback((select id from fixture_feedback where comment=''Comment 5''),1,''approved'',null,true)','22023');
select public.admin_moderate_feedback((select id from fixture_feedback where comment='Comment 5'),1,'approved',null,false);
select pg_temp.fassert(public.read_public_feedback()->>'visible'='true' and public.read_public_feedback()->>'count'='5'
 and public.read_public_feedback()->>'schemaCandidate'='false','five enough for display');
do $$begin for n in 6..10 loop
 perform public.admin_moderate_feedback((select id from fixture_feedback where comment='Comment '||n),1,'approved',null,false);
end loop;end$$;
reset role;
set local role anon;select set_config('request.jwt.claim.sub','',true);
select pg_temp.fassert(public.read_public_feedback()->>'count'='10' and public.read_public_feedback()->>'average'='4.6'
 and public.read_public_feedback()->>'schemaCandidate'='true','ten and unbiased average');
select pg_temp.fassert(public.read_public_feedback(0,3)->>'hasMore'='true' and jsonb_array_length(public.read_public_feedback(0,3)->'reviews')=3,'public pagination');
select pg_temp.fassert(not exists(select 1 from jsonb_array_elements(public.read_public_feedback()->'reviews') r
 where r ?| array['id','user_id','email','surface','revision','createdAt','request_id','internal']),'no private fields');
select pg_temp.fassert(exists(select 1 from jsonb_array_elements(public.read_public_feedback()->'reviews') r where r->>'rating'='1'),'low rating included');
reset role;
-- Current cohort changes take effect even after approval.
insert into private.admin_internal_accounts(user_id) values(pg_temp.fuser(10));
set local role anon;
select pg_temp.fassert(public.read_public_feedback()->>'count'='9' and public.read_public_feedback()->>'schemaCandidate'='false','dynamic cohort exclusion');
reset role;
delete from private.admin_internal_accounts where user_id=pg_temp.fuser(10);
set local role authenticated;select pg_temp.fact(1);
select pg_temp.fassert((public.my_feedback()->>'revision')::int=2,'admin revision');
select pg_temp.ffail('select public.save_my_feedback(1,gen_random_uuid(),2,null,true,''Reviewer 1'',''reader'')','40001');
select public.save_my_feedback(2,gen_random_uuid(),2,'Edited',true,'Reviewer 1','reader');
select pg_temp.fassert(public.read_public_feedback()->>'count'='9' and public.my_feedback()->>'moderationStatus'='pending','edit unpublishes');
select pg_temp.fact(13);
select pg_temp.ffail('select public.admin_moderate_feedback((select id from fixture_feedback where comment=''Comment 1''),2,''approved'',null,true)','40001');
select public.admin_moderate_feedback((select id from fixture_feedback where comment='Comment 1'),3,'approved',null,true);
select pg_temp.fassert(public.read_public_feedback()->>'count'='10','reapproved');
reset role;
update private.feedback_controls set enabled=false;
set local role authenticated;select pg_temp.fact(1);
select pg_temp.fassert(public.read_public_feedback()='{"visible":false,"reviews":[]}'::jsonb,'kill switch');
select public.remove_my_feedback(4,pg_temp.fuser(101),false);
select pg_temp.fassert(public.my_feedback()->>'publicOptIn'='false' and public.my_feedback()->>'comment'='Edited','withdraw while off');
select public.remove_my_feedback(5,pg_temp.fuser(102),true);
select public.remove_my_feedback(5,pg_temp.fuser(102),true);
select pg_temp.fassert(public.my_feedback()->>'rating' is null and public.my_feedback()->>'comment' is null
 and public.my_feedback()->>'displayName' is null and public.my_feedback()->>'surface' is null,'delete content/idempotence');
reset role;
update private.feedback_controls set enabled=true;
set local role authenticated;select pg_temp.fact(1);
select pg_temp.ffail('select public.save_my_feedback(0,pg_temp.fuser(1),1,''Comment 1'',true,''Reviewer 1'',''writing'')','40001');
select pg_temp.fassert(public.read_public_feedback()->>'count'='9','withdrawal remains');
reset role;set local role service_role;
select pg_temp.ffail('select public.read_public_feedback()','42501');
select pg_temp.ffail('select public.my_feedback()','42501');
select pg_temp.ffail('select * from private.user_feedback','42501');
reset role;
select pg_temp.fassert(not exists(select 1 from private.user_feedback where user_id=pg_temp.fuser(1) and
 (rating is not null or comment is not null or display_name is not null or surface is not null or public_opt_in or featured)),'deletion tombstone content empty');
rollback;
