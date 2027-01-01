-- #806: when Pro launches, a Free account can download two finished book PDFs each calendar month (UTC).
-- Off by default. While off, or for Pro, nothing is counted, stored or refused.
begin;
create table private.pdf_export_controls(singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 monthly_limit integer not null default 2 check(monthly_limit between 1 and 1000));
insert into private.pdf_export_controls default values;

-- One row for each different book file. The digest is a fingerprint of the finished content and settings, so
-- downloading the same unchanged file again, a retry or a double click never uses another export.
create table private.pdf_exports(
 user_id uuid not null references auth.users(id) on delete cascade,
 month date not null check(extract(day from month)=1),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 finished boolean not null default false,
 touched_at timestamptz not null default now(),
 primary key(user_id,month,digest));
alter table private.pdf_export_controls enable row level security;
alter table private.pdf_exports enable row level security;
revoke all on private.pdf_export_controls,private.pdf_exports from public,anon,authenticated,service_role;

-- Pro covers the exporter's own account, and everyone working in a project whose owner has Pro.
create function private.pdf_export_pro(p_project bigint,p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.username_author_pro(p_user) or exists(select 1 from public.projects p join auth.users u on u.id=p.owner_id
  where p.id=p_project and (private.username_author_pro(p.owner_id) or to_jsonb(u)->'raw_app_meta_data'->'drashx_pro_for_owned_projects'='true'::jsonb)) $$;
create function private.pdf_export_limit(p_project bigint,p_user uuid) returns integer language sql stable security definer set search_path='' as $$
 select c.monthly_limit from private.pdf_export_controls c where c.enabled and not private.pdf_export_pro(p_project,p_user) $$;
-- A build that never reported back stops holding a place after three minutes; a build can run for one.
create function private.pdf_exports_used(p_user uuid,p_month date) returns integer language sql stable security definer set search_path='' as $$
 select count(*)::integer from private.pdf_exports e where e.user_id=p_user and e.month=p_month and (e.finished or e.touched_at>now()-interval '3 minutes') $$;
create function private.pdf_export_state(p_user uuid,p_limit integer,p_month date) returns jsonb language sql stable security definer set search_path='' as $$
 select case when p_limit is null then jsonb_build_object('limited',false) else jsonb_build_object('limited',true,'limit',p_limit,
  'used',(select count(*) from private.pdf_exports e where e.user_id=p_user and e.month=p_month and e.finished),
  'resets_on',(p_month+interval '1 month')::date) end $$;

create function public.my_pdf_exports(p_project bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid();begin
 if caller is null or not coalesce(private.can_read(p_project),false) then raise exception 'Project not available' using errcode='42501';end if;
 return private.pdf_export_state(caller,private.pdf_export_limit(p_project,caller),date_trunc('month',now() at time zone 'UTC')::date);
end $$;

-- p_step: 'start' holds a place before the build, 'finish' counts it, 'release' gives it back after a failed build.
create function public.claim_pdf_export(p_project bigint,p_digest text,p_step text) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();lim integer;m date:=date_trunc('month',now() at time zone 'UTC')::date;held boolean;begin
 if caller is null or not coalesce(private.can_read(p_project),false) then raise exception 'Project not available' using errcode='42501';end if;
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or p_step is null or p_step not in ('start','finish','release') then raise exception 'Invalid export' using errcode='22023';end if;
 lim:=private.pdf_export_limit(p_project,caller);
 if lim is null then return jsonb_build_object('allowed',true,'limited',false);end if;
 -- One account's claims run one at a time, so two tabs cannot both take the last export.
 perform pg_advisory_xact_lock(hashtextextended('pdf-export:'||caller::text,0));
 if p_step='release' then
  delete from private.pdf_exports e where e.user_id=caller and e.digest=p_digest and not e.finished;
  return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false);
 end if;
 -- A build that starts just before midnight on the last day belongs to the month it started in.
 select e.month into m from private.pdf_exports e where e.user_id=caller and e.digest=p_digest and p_step='finish' and not e.finished order by e.month desc limit 1;
 m:=coalesce(m,date_trunc('month',now() at time zone 'UTC')::date);
 delete from private.pdf_exports e where e.user_id=caller and (e.month<m-interval '2 months' or not e.finished and e.touched_at<=now()-interval '3 minutes' and e.digest<>p_digest);
 select e.finished or e.touched_at>now()-interval '3 minutes' into held from private.pdf_exports e where e.user_id=caller and e.month=m and e.digest=p_digest;
 if not coalesce(held,false) and private.pdf_exports_used(caller,m)>=lim then
  return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false);
 end if;
 insert into private.pdf_exports as e(user_id,month,digest,finished) values(caller,m,p_digest,p_step='finish')
  on conflict(user_id,month,digest) do update set finished=e.finished or excluded.finished,touched_at=now();
 return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',true);
end $$;
revoke all on function private.pdf_export_pro(bigint,uuid),private.pdf_export_limit(bigint,uuid),private.pdf_exports_used(uuid,date),
 private.pdf_export_state(uuid,integer,date),public.my_pdf_exports(bigint),public.claim_pdf_export(bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.my_pdf_exports(bigint),public.claim_pdf_export(bigint,text,text) to authenticated;
commit;
