-- Synthetic accounts and messages only; everything rolls back.
begin;
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('27221700-0000-4000-8000-00000000000'||n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub',pg_temp.u(n)::text,true) $$;
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$ begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end $$;
insert into auth.users(id,email,email_confirmed_at) select pg_temp.u(n),'report-'||n||'@example.invalid',now() from generate_series(1,4) n;
insert into public.projects(slug,title,owner_id) values('qa-report-admin','Synthetic project',pg_temp.u(4));
insert into private.message_reports(reporter_id,reported_id,reason,body) values(pg_temp.u(1),pg_temp.u(2),'spam','First copy'),(pg_temp.u(3),pg_temp.u(2),'threat','Second copy');
select set_config('test.report',(select min(id) from private.message_reports where reporter_id=pg_temp.u(1))::text,true);
set local role authenticated;
do $$ declare n int;begin -- Reporter, sender, bystander and a project owner are all refused, before and after someone is made admin.
 for n in 1..4 loop perform pg_temp.act(n);
  if public.my_admin_access() is not null then raise exception 'access leaked to %',n;end if;
  perform pg_temp.fails('select public.admin_message_reports()','42501');perform pg_temp.fails('select public.admin_set_report_closed('||current_setting('test.report')||',true)','42501');
 end loop;
 perform pg_temp.fails('insert into private.site_admins(user_id) values('''||pg_temp.u(1)||''')','42501');
 perform pg_temp.fails('select count(*) from private.site_admins','42501');perform pg_temp.fails('select private.is_site_admin()','42501');
end $$;
reset role;insert into private.site_admins(user_id) values(pg_temp.u(4));set local role authenticated;
select pg_temp.act(1);select pg_temp.fails('select public.admin_message_reports()','42501');
select pg_temp.act(4);
do $$ declare r jsonb:=public.admin_message_reports();id bigint:=current_setting('test.report')::bigint;begin
 if (public.my_admin_access()->>'openReports')::int<>2 or jsonb_array_length(r)<>2 or r->0->>'body'<>'Second copy' or (r->0->>'senderReports')::int<>2 or r->0#>>'{sender,handle}' is null then raise exception 'list %',r;end if;
 if r::text like '%27221700%' or r::text like '%example.invalid%' then raise exception 'private detail %',r;end if;
 if jsonb_array_length(public.admin_message_reports(false,id+1))<>1 or public.admin_message_reports(true)<>'[]'::jsonb then raise exception 'paging';end if;
 if not public.admin_set_report_closed(id,true) or not public.admin_set_report_closed(id,true) or public.admin_set_report_closed(-1,true) then raise exception 'close';end if;
 if (public.my_admin_access()->>'openReports')::int<>1 or public.admin_message_reports(true)->0->>'closedAt' is null then raise exception 'closed list';end if;
 perform pg_temp.fails('select public.admin_set_report_closed('||id||',null)','22023');
 perform public.admin_set_report_closed(id,false);if (public.my_admin_access()->>'openReports')::int<>2 then raise exception 'reopen';end if;
end $$;
reset role;update auth.users set banned_until=now()+interval '1 day' where id=pg_temp.u(4);set local role authenticated;
select pg_temp.fails('select public.admin_message_reports()','42501');
reset role;set local role anon;select set_config('request.jwt.claim.sub','',true);
select pg_temp.fails('select public.my_admin_access()','42501');select pg_temp.fails('select public.admin_message_reports()','42501');
reset role;rollback;
