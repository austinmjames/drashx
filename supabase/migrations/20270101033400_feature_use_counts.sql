-- #812: how often each broad area of the site is opened. Totals only: one number per UTC day and area.
-- Nothing about the reader, page address, project, passage, collection or search is accepted or stored.
-- Off by default. Counting also needs a server key whose SHA-256 is stored here, so browsers cannot add to it.
begin;
set local lock_timeout='5s';
create table private.feature_use_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 key_sha256 bytea check(octet_length(key_sha256)=32),
 check(not enabled or key_sha256 is not null)
);
insert into private.feature_use_controls(singleton,enabled) values(true,false);
create table private.feature_use_daily(
 day date not null,
 area text not null check(area in ('browse','reader','editor','articles','export','review','maps','timeline','research','words')),
 uses bigint not null check(uses>0),
 primary key(day,area)
);
alter table private.feature_use_controls enable row level security;
alter table private.feature_use_daily enable row level security;
revoke all on private.feature_use_controls,private.feature_use_daily from public,anon,authenticated,service_role;

-- Returns nothing either way, so a caller cannot learn whether counting is on or a key is right.
create function public.count_feature_use(p_area text,p_key text) returns void
language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'UTC')::date;
begin
 if p_area is null or p_key is null or octet_length(p_key) not between 32 and 200
  or p_area not in ('browse','reader','editor','articles','export','review','maps','timeline','research','words')
 then return;end if;
 -- Held until the count is saved: switching off, or changing the key, waits for it or is waited for, so nothing is counted after.
 perform 1 from private.feature_use_controls c where c.singleton and c.enabled and c.key_sha256=sha256(convert_to(p_key,'UTF8')) for share;
 if not found then return;end if;
 update private.feature_use_daily set uses=uses+1 where day=today and area=p_area;
 if found then return;end if;
 insert into private.feature_use_daily as d(day,area,uses) values(today,p_area,1)
  on conflict(day,area) do update set uses=d.uses+1;
end$$;

-- Runs every day by itself, also when counting is off or nobody visits.
create function private.remove_old_feature_use() returns void language sql security definer set search_path='' as $$
 delete from private.feature_use_daily where day<(now() at time zone 'UTC')::date-400$$;
revoke all on function private.remove_old_feature_use() from public,anon,authenticated,service_role;
do $$begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('remove-old-feature-use','17 3 * * *','select private.remove_old_feature_use()');
 end if;
end$$;

-- Complete Monday to Sunday weeks only. A week under ten is left out of every sum, not just hidden when it stands alone,
-- so subtracting one report from another never gives a number under ten.
create function public.admin_feature_use(p_weeks integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare this_week date:=date_trunc('week',now() at time zone 'UTC')::date;
begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 if p_weeks is null or p_weeks not in (1,4,13,52) then raise exception 'Choose 1, 4, 13 or 52 weeks' using errcode='22023';end if;
 return jsonb_build_object(
  'enabled',coalesce((select enabled from private.feature_use_controls where singleton),false),
  'from',this_week-7*p_weeks,'to',this_week-1,
  'areas',coalesce((select jsonb_object_agg(t.area,t.n) from (
    select w.area,sum(w.n) filter(where w.n>=10)::bigint n from (
     select area,date_trunc('week',day) week,sum(uses) n from private.feature_use_daily where day>=this_week-7*p_weeks and day<this_week group by 1,2) w
    group by w.area) t),'{}'::jsonb));
end$$;
revoke all on function public.count_feature_use(text,text),public.admin_feature_use(integer) from public,anon,authenticated,service_role;
grant execute on function public.count_feature_use(text,text) to anon;
grant execute on function public.admin_feature_use(integer) to authenticated;
commit;
