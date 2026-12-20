-- Aggregate attempt budget for opt-in public page analytics.
-- No visitor identifiers or event payloads are stored. No active limit is seeded.
-- The dedicated login is provisioned separately, never in source or this migration.
begin;
set local lock_timeout = '5s';

create role drashx_metrics_budget_owner nologin nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create role drashx_metrics_reserver nologin nosuperuser nocreatedb nocreaterole noreplication nobypassrls;

-- The migration administrator owns provisioning; only the isolated no-login
-- owner can read/change counters in normal application use.
grant drashx_metrics_budget_owner to current_user with set true;
grant usage, create on schema private to drashx_metrics_budget_owner;
grant usage on schema private to drashx_metrics_reserver;
set local role drashx_metrics_budget_owner;

create table private.metrics_delivery_limits (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  minute_cap integer not null check (minute_cap between 1 and 600),
  day_cap integer not null check (day_cap between 1 and 100000),
  check (minute_cap <= day_cap)
);

create table private.metrics_delivery_usage (
  singleton boolean primary key default true check (singleton),
  minute_bucket timestamptz not null,
  day_bucket date not null,
  minute_attempts integer not null check (minute_attempts >= 0),
  day_attempts integer not null check (day_attempts >= 0)
);

insert into private.metrics_delivery_usage (minute_bucket, day_bucket, minute_attempts, day_attempts)
values ('1970-01-01 00:00:00+00', '1970-01-01', 0, 0);

alter table private.metrics_delivery_limits enable row level security;
alter table private.metrics_delivery_usage enable row level security;
revoke all on table private.metrics_delivery_limits, private.metrics_delivery_usage
  from public, anon, authenticated, service_role, drashx_metrics_reserver;

create function private.reserve_public_metrics_attempt()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  limits private.metrics_delivery_limits%rowtype;
  usage private.metrics_delivery_usage%rowtype;
  observed_at timestamptz;
  minute_now timestamptz;
  day_now date;
  minute_used integer;
  day_used integer;
begin
  -- This is an app-server only function. Even an accidental grant to another
  -- role does not permit reservation; SET ROLE is not a dedicated DB login.
  if session_user <> 'drashx_metrics_client' then
    return false;
  end if;
  if not exists (
    select 1 from pg_catalog.pg_roles r
    where r.rolname = session_user and r.rolcanlogin
      and not r.rolsuper and not r.rolbypassrls and not r.rolcreaterole
      and not r.rolcreatedb and not r.rolreplication
  ) or not pg_catalog.pg_has_role(session_user, 'drashx_metrics_reserver', 'MEMBER')
    or pg_catalog.pg_has_role(session_user, 'drashx_metrics_budget_owner', 'MEMBER')
    or pg_catalog.pg_has_role(session_user, 'authenticated', 'MEMBER')
    or pg_catalog.pg_has_role(session_user, 'service_role', 'MEMBER') then
    return false;
  end if;

  -- Fixed lock order. Never queue analytics traffic behind a busy reservation
  -- or a budget edit; decline instead.
  select * into limits from private.metrics_delivery_limits
    where singleton for update nowait;
  if not found or not limits.enabled then
    return false;
  end if;
  select * into usage from private.metrics_delivery_usage
    where singleton for update nowait;
  if not found then
    return false;
  end if;

  observed_at := pg_catalog.clock_timestamp();
  minute_now := pg_catalog.date_trunc('minute', observed_at, 'UTC');
  day_now := (observed_at at time zone 'UTC')::date;
  -- If the clock ever moves back, fail closed rather than reopening a bucket.
  if minute_now < usage.minute_bucket or day_now < usage.day_bucket then
    return false;
  end if;
  minute_used := case when minute_now = usage.minute_bucket then usage.minute_attempts else 0 end;
  day_used := case when day_now = usage.day_bucket then usage.day_attempts else 0 end;

  if minute_used >= limits.minute_cap or day_used >= limits.day_cap then
    return false;
  end if;
  update private.metrics_delivery_usage set
    minute_bucket = minute_now, day_bucket = day_now,
    minute_attempts = minute_used + 1, day_attempts = day_used + 1
    where singleton;
  return found;
exception
  when lock_not_available then return false;
end;
$function$;

revoke all on function private.reserve_public_metrics_attempt() from public, anon, authenticated, service_role;
grant execute on function private.reserve_public_metrics_attempt() to drashx_metrics_reserver;
reset role;
revoke create on schema private from drashx_metrics_budget_owner;
commit;
