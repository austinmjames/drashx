-- #806: when Pro launches, a Free account can download two finished book PDFs each calendar month (UTC).
-- Off by default. While off, or for Pro, nothing is counted, stored or refused.
begin;
create table private.pdf_export_controls(singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 monthly_limit integer not null default 2 check(monthly_limit between 1 and 1000));
insert into private.pdf_export_controls default values;

-- One row for each different finished book. The digest is a fingerprint of the content and settings, so downloading
-- the same unchanged book again, a retry or a double click never uses another export.
create table private.pdf_exports(
 user_id uuid not null references auth.users(id) on delete cascade,
 month date not null check(extract(day from month)=1),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 primary key(user_id,month,digest));
-- One row for each build now running. Its id is known only to our server, and its month is the month it started in.
create table private.pdf_export_attempts(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 month date not null check(extract(day from month)=1),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 started_at timestamptz not null default now());
create index pdf_export_attempts_user on private.pdf_export_attempts(user_id);
alter table private.pdf_export_controls enable row level security;
alter table private.pdf_exports enable row level security;
alter table private.pdf_export_attempts enable row level security;
revoke all on private.pdf_export_controls,private.pdf_exports,private.pdf_export_attempts from public,anon,authenticated,service_role;

-- Pro covers the exporter's own account, and everyone working in a project whose owner has Pro.
create function private.pdf_export_pro(p_project bigint,p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.username_author_pro(p_user) or exists(select 1 from public.projects p join auth.users u on u.id=p.owner_id
  where p.id=p_project and (private.username_author_pro(p.owner_id) or to_jsonb(u)->'raw_app_meta_data'->'drashx_pro_for_owned_projects'='true'::jsonb)) $$;
create function private.pdf_export_limit(p_project bigint,p_user uuid) returns integer language sql stable security definer set search_path='' as $$
 select c.monthly_limit from private.pdf_export_controls c where c.enabled and not private.pdf_export_pro(p_project,p_user) $$;
-- Different books finished or being built this month. A build that never reported back lets go after three minutes; a build can run for one.
create function private.pdf_exports_used(p_user uuid,p_month date) returns integer language sql stable security definer set search_path='' as $$
 select count(*)::integer from (select e.digest from private.pdf_exports e where e.user_id=p_user and e.month=p_month
  union select a.digest from private.pdf_export_attempts a where a.user_id=p_user and a.month=p_month and a.started_at>now()-interval '3 minutes') books $$;
create function private.pdf_export_state(p_user uuid,p_limit integer,p_month date) returns jsonb language sql stable security definer set search_path='' as $$
 select case when p_limit is null then jsonb_build_object('limited',false) else jsonb_build_object('limited',true,'limit',p_limit,
  'used',(select count(*) from private.pdf_exports e where e.user_id=p_user and e.month=p_month),
  'resets_on',(p_month+interval '1 month')::date) end $$;

create function public.my_pdf_exports(p_project bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid();begin
 if caller is null or not coalesce(private.can_read(p_project),false) then raise exception 'Project not available' using errcode='42501';end if;
 return private.pdf_export_state(caller,private.pdf_export_limit(p_project,caller),date_trunc('month',now() at time zone 'UTC')::date);
end $$;

-- p_step: 'start' holds a place and returns the attempt's id; 'finish' counts that attempt; 'release' gives only its place back.
create function public.claim_pdf_export(p_project bigint,p_digest text,p_step text,p_attempt uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();lim integer;m date:=date_trunc('month',now() at time zone 'UTC')::date;held private.pdf_export_attempts;begin
 if caller is null or not coalesce(private.can_read(p_project),false) then raise exception 'Project not available' using errcode='42501';end if;
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or p_step is null or p_step not in ('start','finish','release') or (p_step='start')<>(p_attempt is null)
 then raise exception 'Invalid export' using errcode='22023';end if;
 -- Held until this is saved: switching the limit off waits for it or is waited for, so nothing is stored or refused after.
 perform 1 from private.pdf_export_controls where singleton for share;
 lim:=private.pdf_export_limit(p_project,caller);
 if lim is null then
  delete from private.pdf_export_attempts a where a.id=p_attempt and a.user_id=caller;
  return jsonb_build_object('allowed',true,'limited',false);
 end if;
 -- One account's claims run one at a time, so two tabs cannot both take the last export.
 perform pg_advisory_xact_lock(hashtextextended('pdf-export:'||caller::text,0));
 if p_step='start' then
  delete from private.pdf_export_attempts a where a.user_id=caller and a.started_at<=now()-interval '3 minutes';
  if not exists(select 1 from private.pdf_exports e where e.user_id=caller and e.month=m and e.digest=p_digest)
   and not exists(select 1 from private.pdf_export_attempts a where a.user_id=caller and a.month=m and a.digest=p_digest)
   and private.pdf_exports_used(caller,m)>=lim then
   return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false);
  end if;
  if (select count(*) from private.pdf_export_attempts a where a.user_id=caller)>=10 then
   return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false,'busy',true);
  end if;
  insert into private.pdf_export_attempts(user_id,month,digest) values(caller,m,p_digest) returning * into held;
  return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',true,'attempt',held.id);
 end if;
 delete from private.pdf_export_attempts a where a.id=p_attempt and a.user_id=caller and a.digest=p_digest returning * into held;
 if p_step='release' then return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false);end if;
 -- The count belongs to the month the build started in. Finishing twice, or beside another build of the same book, counts once.
 m:=coalesce(held.month,m);
 if exists(select 1 from private.pdf_exports e where e.user_id=caller and e.digest=p_digest
  and (e.month=m or held.id is null and e.month=(m-interval '1 month')::date)) then
  return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',true);
 end if;
 -- An attempt that is gone or ran past its time no longer has a place and needs a free one.
 if (held.id is null or held.started_at<=now()-interval '3 minutes') and private.pdf_exports_used(caller,m)>=lim then
  return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',false);
 end if;
 insert into private.pdf_exports(user_id,month,digest) values(caller,m,p_digest);
 return private.pdf_export_state(caller,lim,m)||jsonb_build_object('allowed',true);
end $$;

-- Runs every day by itself, for every account, also when the limit is off. Fingerprints last until the end of the next month.
create function private.remove_old_pdf_exports() returns void language sql security definer set search_path='' as $$
 delete from private.pdf_exports where month<(date_trunc('month',now() at time zone 'UTC')-interval '1 month')::date;
 delete from private.pdf_export_attempts where started_at<now()-interval '1 day' $$;
do $$begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('remove-old-pdf-exports','23 3 * * *','select private.remove_old_pdf_exports()');
 end if;
end$$;
revoke all on function private.pdf_export_pro(bigint,uuid),private.pdf_export_limit(bigint,uuid),private.pdf_exports_used(uuid,date),private.remove_old_pdf_exports(),
 private.pdf_export_state(uuid,integer,date),public.my_pdf_exports(bigint),public.claim_pdf_export(bigint,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.my_pdf_exports(bigint),public.claim_pdf_export(bigint,text,text,uuid) to authenticated;
commit;
