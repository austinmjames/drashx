-- AUS-285: voluntarily requested Pro early-access interest, not telemetry or billing.
-- Disabled until the consent wording and staged flow are reviewed. No email copy,
-- guest addresses, notes, referral attribution, automatic enrolment or outbound mail.
begin;
set local lock_timeout='5s';
create table private.pro_waitlist_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.pro_waitlist_controls(singleton,enabled) values(true,false);
create table private.pro_waitlist(
 user_id uuid primary key references auth.users(id) on delete cascade,
 interest text check(interest in ('print','photo-notes','research','other')),
 joined_at timestamptz not null default now()
);
alter table private.pro_waitlist_controls enable row level security;
alter table private.pro_waitlist enable row level security;
revoke all on private.pro_waitlist_controls,private.pro_waitlist from public,anon,authenticated,service_role;

create function private.pro_waitlist_enabled() returns boolean
language sql stable set search_path=''
as $$select coalesce((select enabled from private.pro_waitlist_controls where singleton),false)$$;
create function private.pro_waitlist_eligible() returns boolean
language sql stable set search_path=''
as $$select private.identity_card_actor_allowed()
 and exists(select 1 from auth.users u where u.id=auth.uid()
   and nullif(to_jsonb(u)->>'email','') is not null
   and nullif(to_jsonb(u)->>'email_confirmed_at','') is not null)
 and public.has_current_legal_acceptance(auth.uid())$$;
revoke all on function private.pro_waitlist_enabled(),private.pro_waitlist_eligible() from public,anon,authenticated,service_role;

-- Anonymous callers only learn whether the entry point is available.
-- Signed-in callers see their own record, including while joining is disabled.
create function public.my_pro_waitlist() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare active boolean:=private.pro_waitlist_enabled(); member boolean:=false; choice text;
begin
 if private.identity_card_actor_allowed() then
  select true,w.interest into member,choice from private.pro_waitlist w where w.user_id=auth.uid();
 end if;
 return jsonb_build_object('available',active,'joined',coalesce(member,false),
   'canJoin',active and private.pro_waitlist_eligible(),'interest',choice);
end$$;

create function public.set_my_pro_waitlist(p_join boolean,p_interest text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();
begin
 if not private.identity_card_actor_allowed() then raise exception 'Not available' using errcode='42501';end if;
 if p_join is null or (p_interest is not null and p_interest not in ('print','photo-notes','research','other'))
  or (not p_join and p_interest is not null) then raise exception 'Invalid choice' using errcode='22023';end if;
 if not p_join then
   delete from private.pro_waitlist where user_id=caller;
   return true;
 end if;
 -- An explicit request is required. A repeated submission cannot change the
 -- original signup timestamp or interest. Leaving remains available when off.
 if not private.pro_waitlist_enabled() or not private.pro_waitlist_eligible() then
   raise exception 'Not available' using errcode='42501';
 end if;
 insert into private.pro_waitlist(user_id,interest) values(caller,p_interest) on conflict(user_id) do nothing;
 return true;
end$$;

create function public.admin_pro_waitlist_summary() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 return (with eligible as (
   select w.interest,exists(select 1 from private.admin_internal_accounts i where i.user_id=w.user_id) internal
   from private.pro_waitlist w join auth.users u on u.id=w.user_id
   where nullif(to_jsonb(u)->>'email','') is not null
    and nullif(to_jsonb(u)->>'email_confirmed_at','') is not null
    and to_jsonb(u)->>'deleted_at' is null
    and (nullif(to_jsonb(u)->>'banned_until','') is null or (to_jsonb(u)->>'banned_until')::timestamptz<=now())
 ), interests as (
  select coalesce(interest,'unspecified') key,count(*) n from eligible where not internal group by 1
 )
 select jsonb_build_object('available',private.pro_waitlist_enabled(),
    'total',(select count(*) from eligible),'external',(select count(*) from eligible where not internal),
    'internal',(select count(*) from eligible where internal),
    'interests',coalesce((select jsonb_object_agg(key,n) from interests),'{}'::jsonb)));
end$$;
revoke all on function public.my_pro_waitlist(),public.set_my_pro_waitlist(boolean,text),public.admin_pro_waitlist_summary()
 from public,anon,authenticated,service_role;
grant execute on function public.my_pro_waitlist() to anon,authenticated;
grant execute on function public.set_my_pro_waitlist(boolean,text),public.admin_pro_waitlist_summary() to authenticated;
commit;
