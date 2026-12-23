-- #465 account referral attribution; billing and redemption remain dormant.
begin;
create table private.referral_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false,reward_enabled boolean not null default false,prompt_enabled boolean not null default false,check(not reward_enabled or enabled),check(not prompt_enabled or reward_enabled));
insert into private.referral_controls default values;
create table private.account_referral_codes(
 account_id uuid primary key references auth.users(id) on delete cascade,
 code text not null unique check(code~'^[a-f0-9]{32}$'),
 created_at timestamptz not null default clock_timestamp()
);
create table private.account_referral_attribution(
 referred_id uuid primary key references auth.users(id) on delete cascade,
 referrer_id uuid not null references auth.users(id) on delete cascade,
 attributed_at timestamptz not null default clock_timestamp(),
 check(referred_id<>referrer_id)
);
create index account_referral_attribution_referrer_idx on private.account_referral_attribution(referrer_id);
-- No automatic entitlement or billing mutation. One ledger entry denotes one
-- earned month available to a future approved redemption adapter.
-- Reward survives invitee account deletion without retaining their raw UUID.
create table private.account_referral_rewards(
 referred_key text primary key check(referred_key~'^[a-f0-9]{64}$'),
 referrer_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check(provider~'^[a-z0-9_-]{2,40}$'),
 event_id text not null check(event_id~'^[A-Za-z0-9_:-]{1,160}$'),
 payment_id text not null check(payment_id~'^[A-Za-z0-9_:-]{1,160}$'),
 amount_minor bigint not null check(amount_minor>0),
 currency text not null check(currency~'^[A-Z]{3}$'),
 settled_at timestamptz not null,
 earned_months smallint not null default 1 check(earned_months=1),
 created_at timestamptz not null default clock_timestamp(),
 unique(provider,event_id),unique(provider,payment_id)
);
create index account_referral_rewards_referrer_idx on private.account_referral_rewards(referrer_id);
create table private.account_referral_prompt_state(
 account_id uuid primary key references auth.users(id) on delete cascade,
 claim_id uuid not null,shown_at timestamptz not null,dismissed_at timestamptz
);
alter table private.account_referral_prompt_state enable row level security;
revoke all on private.account_referral_prompt_state from public,anon,authenticated,service_role;
alter table private.referral_controls enable row level security;
alter table private.account_referral_codes enable row level security;
alter table private.account_referral_attribution enable row level security;
alter table private.account_referral_rewards enable row level security;
revoke all on private.referral_controls,private.account_referral_codes,private.account_referral_attribution,private.account_referral_rewards from public,anon,authenticated,service_role;
create function public.account_referrals_available() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.referral_controls where singleton),false)
$$;
create function private.referral_actor_allowed(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and private.invitation_confirmed_account(p_user) and public.has_current_legal_acceptance(p_user)
$$;
-- Only auth INSERT, never metadata UPDATE: a person may decline the signup
-- attribution. User metadata is not a payment or entitlement claim.
create function private.capture_new_account_referral() returns trigger language plpgsql security definer set search_path='' as $$
declare supplied text; referrer uuid;
begin
 if not public.account_referrals_available() then return new;end if;
 supplied:=to_jsonb(new)->'raw_user_meta_data'->>'drashx_signup_referral_code';
 if supplied is null or supplied!~'^[a-f0-9]{32}$' then return new;end if;
 select c.account_id into referrer from private.account_referral_codes c where c.code=supplied;
 if referrer is null or referrer=new.id or not private.referral_actor_allowed(referrer) then return new;end if;
 insert into private.account_referral_attribution(referred_id,referrer_id) values(new.id,referrer) on conflict do nothing;
 return new;
end $$;
create trigger capture_new_account_referral after insert on auth.users for each row execute function private.capture_new_account_referral();
create function public.create_my_referral_code() returns text language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); result text;
begin
 if not public.account_referrals_available() or not private.referral_actor_allowed(caller) then return null;end if;
 insert into private.account_referral_codes(account_id,code) values(caller,replace(gen_random_uuid()::text,'-','')) on conflict(account_id) do nothing;
 select code into result from private.account_referral_codes where account_id=caller;
 return result;
end $$;
create function public.my_account_referrals() returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.account_referrals_available() and private.referral_actor_allowed(auth.uid()) then
 jsonb_build_object('code',(select code from private.account_referral_codes where account_id=auth.uid()),
 'prompt_enabled',coalesce((select prompt_enabled from private.referral_controls where singleton),false),
 'confirmed_referrals',(select count(*) from private.account_referral_attribution a where a.referrer_id=auth.uid() and private.invitation_confirmed_account(a.referred_id)),
 'earned_months',(select coalesce(sum(r.earned_months),0) from private.account_referral_rewards r where r.referrer_id=auth.uid()))
 else null end
$$;
-- OWNER ONLY, not available even to service_role. Future approved provider
-- adapter must authenticate settlement, identify a genuinely paid Pro plan,
-- exclude trial/discount-to-zero/referral-earned/admin/comped/refunded payments,
-- and wait until the approved refund risk window ends before calling.
-- Only a settled eligible paid event can earn a ledger month; no entitlement
-- expiry is edited here. Idempotent by referred account, event and payment.
create function private.record_finalized_paid_pro_referral(p_referred uuid,p_provider text,p_event text,p_payment text,p_amount bigint,p_currency text,p_settled timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare a private.account_referral_attribution%rowtype; ledger private.account_referral_rewards%rowtype; referred_key_value text;
begin
 if not coalesce((select enabled and reward_enabled from private.referral_controls where singleton),false)
 or p_provider is null or p_provider!~'^[a-z0-9_-]{2,40}$' or p_event is null or p_event!~'^[A-Za-z0-9_:-]{1,160}$'
 or p_payment is null or p_payment!~'^[A-Za-z0-9_:-]{1,160}$' or p_amount is null or p_amount<=0
 or p_currency is null or p_currency!~'^[A-Z]{3}$' or p_settled is null or p_settled>clock_timestamp() then return false;end if;
 select * into a from private.account_referral_attribution where referred_id=p_referred for update;
 if not found or p_settled<a.attributed_at or not private.referral_actor_allowed(a.referrer_id) or not private.referral_actor_allowed(a.referred_id) then return false;end if;
 referred_key_value:=encode(sha256(convert_to(p_referred::text,'UTF8')),'hex');
 select * into ledger from private.account_referral_rewards where referred_key=referred_key_value;
 if found then return ledger.provider=p_provider and ledger.event_id=p_event and ledger.payment_id=p_payment and ledger.amount_minor=p_amount and ledger.currency=p_currency and ledger.settled_at=p_settled;end if;
 insert into private.account_referral_rewards(referred_key,referrer_id,provider,event_id,payment_id,amount_minor,currency,settled_at)
 values(referred_key_value,a.referrer_id,p_provider,p_event,p_payment,p_amount,p_currency,p_settled) on conflict do nothing;
 return found;
end $$;
-- Claim (rather than just checking) atomically so concurrent tabs/account
-- sessions cannot display duplicate reminders. Only after actual billing/
-- redemption and prompt rollout are both separately approved.
create function public.claim_my_referral_prompt() returns jsonb
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); account_created text; claimed uuid; code_value text; t timestamptz:=clock_timestamp();
begin
 if not coalesce((select enabled and reward_enabled and prompt_enabled from private.referral_controls where singleton),false)
 or not private.referral_actor_allowed(caller) then return null;end if;
 select to_jsonb(u)->>'created_at' into account_created from auth.users u where u.id=caller;
 if account_created is null or account_created::timestamptz>t-interval '7 days' then return null;end if;
 insert into private.account_referral_prompt_state(account_id,claim_id,shown_at) values(caller,gen_random_uuid(),t)
 on conflict(account_id) do update set claim_id=excluded.claim_id,shown_at=excluded.shown_at,dismissed_at=null
 where private.account_referral_prompt_state.shown_at<=t-interval '60 days' returning claim_id into claimed;
 if claimed is null then return null;end if;
 code_value:=public.create_my_referral_code();
 if code_value is null then raise exception 'Referral code unavailable';end if;
 return jsonb_build_object('claim',claimed,'code',code_value);
 exception when invalid_datetime_format or datetime_field_overflow then return null;
end $$;
create function public.dismiss_my_referral_prompt(p_claim uuid) returns boolean
language sql security definer set search_path='' as $$
 with changed as(update private.account_referral_prompt_state set dismissed_at=coalesce(dismissed_at,clock_timestamp()) where account_id=auth.uid() and claim_id=p_claim returning account_id)
 select exists(select 1 from changed)
$$;
revoke all on function public.claim_my_referral_prompt(),public.dismiss_my_referral_prompt(uuid) from public,anon,authenticated,service_role;
grant execute on function public.claim_my_referral_prompt(),public.dismiss_my_referral_prompt(uuid) to authenticated;
revoke all on function public.account_referrals_available(),private.referral_actor_allowed(uuid),private.capture_new_account_referral(),public.create_my_referral_code(),public.my_account_referrals(),private.record_finalized_paid_pro_referral(uuid,text,text,text,bigint,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.account_referrals_available() to anon,authenticated;
grant execute on function public.create_my_referral_code(),public.my_account_referrals() to authenticated;
commit;
