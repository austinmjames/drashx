-- #806. Synthetic data, rolled back.
begin;
select set_config('request.jwt.claim.sub','',true);
create function pg_temp.fails(command text,wanted text) returns void language plpgsql as $$begin begin execute command;exception when others then if sqlstate<>wanted then raise exception 'wrong error % % for %',sqlstate,sqlerrm,command;end if;return;end;raise exception 'allowed: %',command;end$$;
create function pg_temp.id(n integer) returns uuid language sql as $$select ('80600000-0000-4000-8000-00000000000'||n)::uuid$$;
create function pg_temp.hex(n integer) returns text language sql as $$select repeat(n::text,64)$$;
create function pg_temp.act(n integer) returns void language plpgsql as $$begin perform set_config('request.jwt.claim.sub',pg_temp.id(n)::text,true);end$$;
alter table auth.users add column if not exists raw_app_meta_data jsonb;
-- 1 Free owner, 2 Free editor in both projects, 3 Pro owner, 4 outsider.
insert into auth.users(id) select pg_temp.id(n) from generate_series(1,4) n;
update auth.users set raw_app_meta_data='{"drashx_author_pro_until":"2999-01-01T00:00:00Z"}' where id=pg_temp.id(3);
insert into public.projects(id,slug,title,owner_id) overriding system value values(80601,'pdf-free','Free',pg_temp.id(1)),(80602,'pdf-pro','Pro',pg_temp.id(3));
insert into public.project_members(project_id,user_id,role) values(80601,pg_temp.id(1),'owner'),(80602,pg_temp.id(3),'owner'),(80601,pg_temp.id(2),'editor'),(80602,pg_temp.id(2),'editor') on conflict do nothing;
grant execute on all functions in schema pg_temp to authenticated,anon;
create function pg_temp.want(p_project bigint,n integer,step text,ok boolean,used integer) returns void language plpgsql as $$declare r jsonb;begin
 r:=public.claim_pdf_export(p_project,pg_temp.hex(n),step);
 if (r->>'allowed')::boolean is distinct from ok or (r->>'used')::integer is distinct from used then raise exception 'claim % % gave %',n,step,r;end if;end$$;

-- Off: nobody is limited and nothing is stored.
set local role authenticated;select pg_temp.act(1);
do $$begin if public.my_pdf_exports(80601) is distinct from '{"limited":false}'::jsonb then raise exception 'limited while off';end if;end$$;
select pg_temp.want(80601,n,'finish',true,null) from generate_series(1,4) n;
reset role;
do $$begin if (select enabled from private.pdf_export_controls) or exists(select 1 from private.pdf_exports) then raise exception 'not off';end if;end$$;
update private.pdf_export_controls set enabled=true;

set local role authenticated;select pg_temp.act(1);
do $$begin if public.my_pdf_exports(80601) is distinct from jsonb_build_object('limited',true,'limit',2,'used',0,'resets_on',(date_trunc('month',now() at time zone 'UTC')+interval '1 month')::date) then raise exception 'state %',public.my_pdf_exports(80601);end if;end$$;
-- A place is held at once but counted only when finished. A failed build gives it back.
select pg_temp.want(80601,1,'start',true,0),pg_temp.want(80601,2,'start',true,0),pg_temp.want(80601,3,'start',false,0);
select pg_temp.want(80601,2,'release',false,0),pg_temp.want(80601,3,'start',true,0),pg_temp.want(80601,3,'finish',true,1);
-- The same book again is never counted twice, even at the limit or after a release.
select pg_temp.want(80601,3,'start',true,1),pg_temp.want(80601,3,'release',false,1),pg_temp.want(80601,3,'finish',true,1);
select pg_temp.want(80601,1,'finish',true,2),pg_temp.want(80601,4,'start',false,2),pg_temp.want(80601,4,'finish',false,2),pg_temp.want(80601,1,'start',true,2);
-- Releasing places by hand does not open extra ones.
select pg_temp.fails($$select public.claim_pdf_export(80601,'x','start')$$,'22023'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'other')$$,'22023'),
 pg_temp.fails($$select public.claim_pdf_export(80601,null,'start')$$,'22023'),pg_temp.fails('select * from private.pdf_exports','42501');
-- The limit follows the person; a Pro owner's project covers everyone working in it.
select pg_temp.act(2);
select pg_temp.want(80601,1,'finish',true,1),pg_temp.want(80602,2,'finish',true,null);
select pg_temp.act(3);select pg_temp.want(80602,1,'finish',true,null);
select pg_temp.act(4);
select pg_temp.fails($$select public.my_pdf_exports(80601)$$,'42501'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'start')$$,'42501');
set local role anon;
select pg_temp.fails($$select public.my_pdf_exports(80601)$$,'42501'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'start')$$,'42501');
reset role;
do $$begin if (select count(*) from private.pdf_exports)<>3 then raise exception 'rows';end if;end$$;

-- A new month starts again; a build begun last month counts there; an abandoned build lets go; older months are removed.
update private.pdf_exports set month=month-interval '1 month' where user_id=pg_temp.id(1);
insert into private.pdf_exports(user_id,month,digest,finished,touched_at) values
 (pg_temp.id(1),date_trunc('month',now() at time zone 'UTC')-interval '4 months',pg_temp.hex(9),true,now()),
 (pg_temp.id(1),date_trunc('month',now() at time zone 'UTC')-interval '1 month',pg_temp.hex(5),false,now()),
 (pg_temp.id(1),date_trunc('month',now() at time zone 'UTC'),pg_temp.hex(6),false,now()-interval '4 minutes');
set local role authenticated;select pg_temp.act(1);
do $$declare r jsonb;begin r:=public.claim_pdf_export(80601,pg_temp.hex(5),'finish');if (r->>'allowed')::boolean is not true then raise exception 'month end %',r;end if;end$$;
select pg_temp.want(80601,7,'start',true,0),pg_temp.want(80601,8,'start',true,0),pg_temp.want(80601,7,'finish',true,1);
reset role;
do $$begin
 if exists(select 1 from private.pdf_exports where digest in (pg_temp.hex(9),pg_temp.hex(6))) then raise exception 'old rows kept';end if;
 if not (select finished from private.pdf_exports where digest=pg_temp.hex(5)) then raise exception 'month end not counted';end if;
end$$;
delete from public.projects where id in (80601,80602);delete from auth.users where id=pg_temp.id(1);
do $$begin if exists(select 1 from private.pdf_exports where user_id=pg_temp.id(1)) then raise exception 'kept after account deletion';end if;end$$;
rollback;
