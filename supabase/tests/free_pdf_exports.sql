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
-- Attempts are kept by name, the way the server keeps each build's id.
create temp table tries(name text primary key,id uuid);grant all on tries to authenticated,anon;
create function pg_temp.want(p_project bigint,n integer,step text,p_name text,ok boolean,used integer) returns void language plpgsql as $$declare r jsonb;begin
 r:=public.claim_pdf_export(p_project,pg_temp.hex(n),step,case when step<>'start' then (select id from tries where name=p_name) end);
 if (r->>'allowed')::boolean is distinct from ok or (r->>'used')::integer is distinct from used then raise exception 'claim % % % gave %',n,step,p_name,r;end if;
 if step='start' and (r?'attempt') is distinct from (ok and (r->>'limited')::boolean) then raise exception 'attempt id %',r;end if;
 if r?'attempt' then insert into tries values(p_name,(r->>'attempt')::uuid) on conflict(name) do update set id=excluded.id;end if;end$$;

-- Off: nobody is limited and nothing is stored.
set local role authenticated;select pg_temp.act(1);
do $$begin if public.my_pdf_exports(80601) is distinct from '{"limited":false}'::jsonb then raise exception 'limited while off';end if;end$$;
select pg_temp.want(80601,n,'start','off',true,null) from generate_series(1,4) n;
reset role;
do $$begin if (select enabled from private.pdf_export_controls) or exists(select 1 from private.pdf_exports) or exists(select 1 from private.pdf_export_attempts) then raise exception 'not off';end if;end$$;
update private.pdf_export_controls set enabled=true;

set local role authenticated;select pg_temp.act(1);
do $$begin if public.my_pdf_exports(80601) is distinct from jsonb_build_object('limited',true,'limit',2,'used',0,'resets_on',(date_trunc('month',now() at time zone 'UTC')+interval '1 month')::date) then raise exception 'state %',public.my_pdf_exports(80601);end if;end$$;
-- A place is held at once but counted only when finished. A failed build gives it back.
select pg_temp.want(80601,1,'start','a',true,0),pg_temp.want(80601,2,'start','b',true,0),pg_temp.want(80601,3,'start','x',false,0);
select pg_temp.want(80601,2,'release','b',false,0),pg_temp.want(80601,3,'start','c',true,0),pg_temp.want(80601,3,'finish','c',true,1);
-- Two builds of the same book share one place. When one fails, the other keeps it.
select pg_temp.want(80601,1,'start','a2',true,1),pg_temp.want(80601,1,'release','a2',false,1),pg_temp.want(80601,4,'start','x',false,1);
-- Releasing twice, or with another book's or an unknown id, gives nothing back.
select pg_temp.want(80601,1,'release','a2',false,1),pg_temp.want(80601,4,'release','a',false,1),pg_temp.want(80601,4,'start','x',false,1);
select pg_temp.want(80601,1,'start','a3',true,1),pg_temp.want(80601,1,'finish','a',true,2),pg_temp.want(80601,1,'finish','a3',true,2),pg_temp.want(80601,1,'finish','a3',true,2);
-- The same book again is never counted twice, even at the limit; a new one waits for next month.
select pg_temp.want(80601,3,'start','c2',true,2),pg_temp.want(80601,3,'finish','c2',true,2),pg_temp.want(80601,4,'start','x',false,2);
do $$begin if (public.claim_pdf_export(80601,pg_temp.hex(4),'finish',gen_random_uuid())->>'allowed')::boolean then raise exception 'made-up attempt counted';end if;end$$;
-- One account cannot pile up builds without end.
select pg_temp.want(80601,1,'start','many'||n,true,2) from generate_series(1,10) n;
do $$declare r jsonb:=public.claim_pdf_export(80601,pg_temp.hex(1),'start');begin if r->>'busy' is distinct from 'true' or (r->>'allowed')::boolean then raise exception 'pile %',r;end if;end$$;
select pg_temp.want(80601,1,'release','many'||n,false,2) from generate_series(1,10) n;
select pg_temp.fails($$select public.claim_pdf_export(80601,'x','start')$$,'22023'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'other')$$,'22023'),
 pg_temp.fails($$select public.claim_pdf_export(80601,null,'start')$$,'22023'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'finish')$$,'22023'),
 pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'start',gen_random_uuid())$$,'22023'),
 pg_temp.fails('select * from private.pdf_exports','42501'),pg_temp.fails('select * from private.pdf_export_attempts','42501'),pg_temp.fails('select private.remove_old_pdf_exports()','42501');
-- The limit follows the person, and nobody can use another person's attempt.
select pg_temp.want(80601,1,'start','owner',true,2);
select pg_temp.act(2);
select pg_temp.want(80601,1,'release','owner',false,0),pg_temp.want(80601,1,'start','e',true,0),pg_temp.want(80601,1,'finish','e',true,1);
-- A Pro owner's project covers everyone working in it.
select pg_temp.want(80602,2,'start','pro',true,null);
select pg_temp.act(3);select pg_temp.want(80602,1,'start','pro',true,null);
select pg_temp.act(4);
select pg_temp.fails($$select public.my_pdf_exports(80601)$$,'42501'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'start')$$,'42501');
set local role anon;
select pg_temp.fails($$select public.my_pdf_exports(80601)$$,'42501'),pg_temp.fails($$select public.claim_pdf_export(80601,repeat('a',64),'start')$$,'42501');
reset role;
do $$begin if (select count(*) from private.pdf_exports)<>3 or (select count(*) from private.pdf_export_attempts)<>1 then raise exception 'rows';end if;end$$;

-- Midnight on the last day: two builds of one book, one begun last month and one begun now, each count in their own month.
update private.pdf_exports set month=month-interval '1 month' where user_id=pg_temp.id(1) and digest=pg_temp.hex(1);
delete from private.pdf_exports where user_id=pg_temp.id(1) and digest=pg_temp.hex(3);delete from private.pdf_export_attempts;
insert into tries values('last','80600000-0000-4000-8000-0000000000aa'),('late','80600000-0000-4000-8000-0000000000bb');
insert into private.pdf_export_attempts(id,user_id,month,digest,started_at) values
 ((select id from tries where name='last'),pg_temp.id(1),date_trunc('month',now() at time zone 'UTC')-interval '1 month',pg_temp.hex(5),now()),
 ((select id from tries where name='late'),pg_temp.id(1),date_trunc('month',now() at time zone 'UTC'),pg_temp.hex(6),now()-interval '4 minutes');
set local role authenticated;select pg_temp.act(1);
select pg_temp.want(80601,5,'start','now',true,0),pg_temp.want(80601,5,'finish','last',true,2),pg_temp.want(80601,5,'finish','last',true,0);
-- A retried finish after midnight is the same export, not a new one. The late build lost its place and takes a free one.
select pg_temp.want(80601,1,'finish','a',true,0),pg_temp.want(80601,6,'finish','late',true,1),pg_temp.want(80601,5,'finish','now',true,2),pg_temp.want(80601,7,'start','x',false,2);
reset role;
do $$begin if (select string_agg(left(digest,1)||(month=date_trunc('month',now() at time zone 'UTC')::date)::text,',' order by digest,month) from private.pdf_exports where user_id=pg_temp.id(1)) is distinct from '1false,5false,5true,6true' then
 raise exception 'months %',(select string_agg(left(digest,1)||month,',') from private.pdf_exports where user_id=pg_temp.id(1));end if;end$$;
-- An abandoned build lets go after three minutes, and a late one is refused when no place is left.
update private.pdf_exports set digest=pg_temp.hex(8) where user_id=pg_temp.id(1) and digest=pg_temp.hex(6);
insert into private.pdf_export_attempts(id,user_id,month,digest,started_at) values((select id from tries where name='late'),pg_temp.id(1),date_trunc('month',now() at time zone 'UTC'),pg_temp.hex(6),now()-interval '4 minutes');
set local role authenticated;select pg_temp.want(80601,6,'finish','late',false,2);reset role;
-- Every account's old fingerprints go on schedule, with the limit off and nobody exporting.
update private.pdf_export_controls set enabled=false;
insert into private.pdf_exports values(pg_temp.id(2),date_trunc('month',now() at time zone 'UTC')-interval '2 months',pg_temp.hex(9));
insert into private.pdf_export_attempts(user_id,month,digest,started_at) values(pg_temp.id(2),date_trunc('month',now() at time zone 'UTC'),pg_temp.hex(9),now()-interval '2 days');
select private.remove_old_pdf_exports();
do $$begin if exists(select 1 from private.pdf_exports where digest=pg_temp.hex(9)) or exists(select 1 from private.pdf_export_attempts) or not exists(select 1 from private.pdf_exports where digest=pg_temp.hex(1)) then raise exception 'retention';end if;end$$;
delete from public.projects where id in (80601,80602);delete from auth.users where id=pg_temp.id(1);
do $$begin if exists(select 1 from private.pdf_exports where user_id=pg_temp.id(1)) then raise exception 'kept after account deletion';end if;end$$;
rollback;
