-- #812. Synthetic data, rolled back.
begin;
select set_config('request.jwt.claim.sub','',true);
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end$$;
insert into auth.users(id) values('81200000-0000-4000-8000-000000000001'),('81200000-0000-4000-8000-000000000002');
insert into private.site_admins(user_id) values('81200000-0000-4000-8000-000000000001');
select set_config('test.key',repeat('k',40),true);
do $$declare n bigint;begin
 if (select enabled from private.feature_use_controls) then raise exception 'on by default';end if;
 perform public.count_feature_use('maps',current_setting('test.key'));
 if exists(select 1 from private.feature_use_daily) then raise exception 'counted while off';end if;
end$$;
select pg_temp.fails('update private.feature_use_controls set enabled=true','23514');
update private.feature_use_controls set enabled=true,key_sha256=sha256(convert_to(current_setting('test.key'),'UTF8'));
set local role anon;
select public.count_feature_use('maps',repeat('x',40)),public.count_feature_use('quran',current_setting('test.key')),
 public.count_feature_use(null,current_setting('test.key')),public.count_feature_use('maps',null),public.count_feature_use('maps','short');
select public.count_feature_use('maps',current_setting('test.key')),public.count_feature_use('maps',current_setting('test.key'));
select pg_temp.fails('select * from private.feature_use_daily','42501');
select pg_temp.fails('select public.admin_feature_use(4)','42501');
reset role;
do $$begin
 if (select array_agg(area||uses) from private.feature_use_daily) is distinct from array['maps2'] then raise exception 'wrong count';end if;
 if (select count(*) from information_schema.columns where table_schema='private' and table_name='feature_use_daily')<>3 then raise exception 'extra detail stored';end if;
end$$;
-- Old rows go on schedule, with counting off and nobody visiting.
delete from private.feature_use_daily;
insert into private.feature_use_daily values((now() at time zone 'UTC')::date-401,'reader',50),((now() at time zone 'UTC')::date-400,'reader',50);
update private.feature_use_controls set enabled=false;
select private.remove_old_feature_use();
do $$begin if (select array_agg(day) from private.feature_use_daily) is distinct from array[(now() at time zone 'UTC')::date-400] then raise exception 'retention';end if;end$$;
update private.feature_use_controls set enabled=true;
delete from private.feature_use_daily;
insert into private.feature_use_daily select date_trunc('week',now() at time zone 'UTC')::date+d,a,n from (values(-1,'reader',6),(-7,'reader',5),(-8,'reader',100),(0,'reader',1000),(-2,'maps',9),(-9,'maps',9),(-1,'words',40),(-8,'words',3)) v(d,a,n);
set local role authenticated;
select set_config('request.jwt.claim.sub','81200000-0000-4000-8000-000000000002',true);
select pg_temp.fails('select public.admin_feature_use(4)','42501');
select pg_temp.fails($$select public.count_feature_use('maps',repeat('k',40))$$,'42501');
select set_config('request.jwt.claim.sub','81200000-0000-4000-8000-000000000001',true);
select pg_temp.fails('select public.admin_feature_use(2)','22023');
select pg_temp.fails('select public.admin_feature_use(null)','22023');
do $$begin
 if public.admin_feature_use(1)->'areas' is distinct from '{"reader":11,"maps":null,"words":40}'::jsonb then raise exception 'one week %',public.admin_feature_use(1);end if;
 if public.admin_feature_use(4)->'areas' is distinct from '{"reader":111,"maps":null,"words":40}'::jsonb then raise exception 'four weeks %',public.admin_feature_use(4);end if;
 -- The longer report minus the shorter one is a whole publishable week or nothing, never the 3 openings of the week between.
 if exists(select 1 from jsonb_each_text(public.admin_feature_use(4)->'areas') l join jsonb_each_text(public.admin_feature_use(1)->'areas') s using(key) where l.value::int-s.value::int between 1 and 9) then raise exception 'a small week can be worked out';end if;
 if (public.admin_feature_use(1)->>'to')::date-(public.admin_feature_use(1)->>'from')::date<>6 then raise exception 'week bounds';end if;
end$$;
rollback;
