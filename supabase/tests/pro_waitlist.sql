-- Disposable synthetic users and temporary switch only. Always rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz;
create function pg_temp.wuser(n int) returns uuid language sql immutable as $$select ('28500000-0000-4000-8000-00000000000'||n)::uuid$$;
create function pg_temp.wact(n int) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.wuser(n)::text,true)$$;
create function pg_temp.wfail(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'Wrong error % %',sqlstate,sqlerrm;end if;return;end;raise exception 'Allowed %',command;end$$;
insert into auth.users(id,email,email_confirmed_at,banned_until) values
 (pg_temp.wuser(1),'waitlist-admin@example.invalid',now(),null),
 (pg_temp.wuser(2),'waitlist-internal@example.invalid',now(),null),
 (pg_temp.wuser(3),'waitlist-unconfirmed@example.invalid',null,null),
 (pg_temp.wuser(4),'waitlist-unsigned@example.invalid',now(),null),
 (pg_temp.wuser(5),'waitlist-banned@example.invalid',now(),now()+interval '1 day');
insert into public.legal_acceptances(user_id,slug,version)
 select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d
 where u.id in(pg_temp.wuser(1),pg_temp.wuser(2),pg_temp.wuser(3),pg_temp.wuser(5));
insert into private.site_admins(user_id) values(pg_temp.wuser(1));
insert into private.admin_internal_accounts(user_id) values(pg_temp.wuser(2));
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin if public.my_pro_waitlist()<>jsonb_build_object('available',false,'joined',false,'canJoin',false,'interest',null) then raise exception 'default off';end if;end$$;
select pg_temp.wfail('select public.set_my_pro_waitlist(true,''print'')','42501');
select pg_temp.wfail('select public.admin_pro_waitlist_summary()','42501');
select pg_temp.wfail('select * from private.pro_waitlist','42501');
reset role;
set local role authenticated;select pg_temp.wact(1);
select pg_temp.wfail('select public.set_my_pro_waitlist(true,''print'')','42501');
reset role;
update private.pro_waitlist_controls set enabled=true;
set local role anon;select set_config('request.jwt.claim.sub','',true);
do $$begin if public.my_pro_waitlist()<>jsonb_build_object('available',true,'joined',false,'canJoin',false,'interest',null) then raise exception 'anon leak';end if;end$$;
reset role;
set local role authenticated;select pg_temp.wact(3);
select pg_temp.wfail('select public.set_my_pro_waitlist(true,null)','42501');
select pg_temp.wact(4);select pg_temp.wfail('select public.set_my_pro_waitlist(true,null)','42501');
select pg_temp.wact(5);select pg_temp.wfail('select public.set_my_pro_waitlist(true,null)','42501');
select pg_temp.wact(1);
select pg_temp.wfail('select public.set_my_pro_waitlist(true,''private note or email'')','22023');
select pg_temp.wfail('select public.set_my_pro_waitlist(null,null)','22023');
select pg_temp.wfail('select public.set_my_pro_waitlist(false,''print'')','22023');
select pg_temp.wfail('insert into private.pro_waitlist(user_id) values(pg_temp.wuser(2))','42501');
do $$begin
 if not public.set_my_pro_waitlist(true,'print') or not public.set_my_pro_waitlist(true,'other') or public.my_pro_waitlist()->>'interest'<>'print' then raise exception 'idempotent join';end if;
end$$;
select pg_temp.wact(2);
do $$begin if public.my_pro_waitlist()->>'joined'<>'false' then raise exception 'cross-account leak';end if;end$$;
select public.set_my_pro_waitlist(true,'research');
select pg_temp.wfail('select public.admin_pro_waitlist_summary()','42501');
select pg_temp.wact(1);
do $$declare s jsonb:=public.admin_pro_waitlist_summary();begin
 if s<>jsonb_build_object('available',true,'total',2,'external',1,'internal',1,'interests',jsonb_build_object('print',1)) then raise exception 'wrong cohort %',s;end if;
end$$;
reset role;
update private.pro_waitlist_controls set enabled=false;
set local role authenticated;select pg_temp.wact(2);
do $$begin if public.my_pro_waitlist()<>jsonb_build_object('available',false,'joined',true,'canJoin',false,'interest','research') then raise exception 'withdrawal inaccessible';end if;end$$;
select public.set_my_pro_waitlist(false,null);select public.set_my_pro_waitlist(false,null);
select pg_temp.wfail('select public.set_my_pro_waitlist(true,null)','42501');
select pg_temp.wact(1);select public.set_my_pro_waitlist(false,null);
do $$begin if (public.admin_pro_waitlist_summary()->>'total')::int<>0 then raise exception 'withdrawal not deleted';end if;end$$;
reset role;set local role service_role;
select pg_temp.wfail('select public.my_pro_waitlist()','42501');
select pg_temp.wfail('select public.set_my_pro_waitlist(true,null)','42501');
select pg_temp.wfail('select public.admin_pro_waitlist_summary()','42501');
reset role;
do $$begin if (select count(*) from private.pro_waitlist)<>0 then raise exception 'cleanup failed';end if;end$$;
rollback;
