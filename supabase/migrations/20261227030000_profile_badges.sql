-- Profile badges shown by choice (#647): Founder, Staff, VIP and Pro.
-- Additive. Nobody shows a badge until they turn it on. Who qualifies is worked out again on every read,
-- so a badge disappears by itself when it no longer applies and returns if it applies again.
begin;
-- Chosen people, given and removed only by a site administrator.
create table private.vip_accounts(
 user_id uuid primary key references auth.users(id) on delete cascade,
 added_by uuid references auth.users(id) on delete set null,
 added_at timestamptz not null default now()
);
create index vip_accounts_added_idx on private.vip_accounts(added_at desc,user_id);
create index vip_accounts_added_by_idx on private.vip_accounts(added_by);
-- What a person turned on. It never grants a badge by itself.
create table private.profile_badge_choices(
 user_id uuid primary key references auth.users(id) on delete cascade,
 shown text[] not null default '{}' check(shown <@ array['founder','staff','vip','pro'] and cardinality(shown)<=4),
 updated_at timestamptz not null default now()
);
alter table private.vip_accounts enable row level security;
alter table private.profile_badge_choices enable row level security;
revoke all on private.vip_accounts,private.profile_badge_choices from public,anon,authenticated,service_role;

-- Always in this order. Founder: registered before May 1, 2027 anywhere in the world.
create function private.qualified_badges(p_user uuid) returns text[]
language sql stable security definer set search_path='' as $$
 select array_remove(array[
  case when (to_jsonb(u)->>'created_at')::timestamptz<timestamptz '2027-05-01 12:00:00+00' then 'founder' end,
  case when exists(select 1 from private.site_admins a where a.user_id=u.id) then 'staff' end,
  case when exists(select 1 from private.vip_accounts v where v.user_id=u.id) then 'vip' end,
  case when private.work_import_pro(u.id) then 'pro' end],null)
 from auth.users u where u.id=p_user $$;

-- Only the badges this person qualifies for now, with their own choice.
create function public.my_profile_badges() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is not null then coalesce((select jsonb_agg(jsonb_build_object('badge',b.badge,'shown',b.badge=any(coalesce(c.shown,'{}'))) order by b.place)
  from unnest(private.qualified_badges(auth.uid())) with ordinality b(badge,place)
  left join private.profile_badge_choices c on c.user_id=auth.uid()),'[]'::jsonb) end $$;

create function public.save_my_profile_badges(p_shown text[]) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();allowed text[];begin
 if not private.identity_card_actor_allowed() then raise exception 'Not available' using errcode='42501';end if;
 if p_shown is null or array_position(p_shown,null) is not null then raise exception 'Invalid badges' using errcode='22023';end if;
 allowed:=private.qualified_badges(caller);
 if not p_shown<@allowed then raise exception 'Badge not available' using errcode='42501';end if;
 -- An earlier choice for a badge that does not apply now is kept, so it returns with the badge.
 insert into private.profile_badge_choices as c(user_id,shown) values(caller,(select coalesce(array_agg(distinct x),'{}') from unnest(p_shown) x))
 on conflict(user_id) do update set updated_at=now(),
  shown=(select coalesce(array_agg(distinct x),'{}') from (select unnest(excluded.shown) x union select o from unnest(c.shown) o where o<>all(allowed)) kept);
 return true;
end $$;

-- For anyone who may already read the public profile.
create function public.read_profile_badges(p_handle text) returns text[]
language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(b.badge order by b.place),'{}') from private.profile_badge_choices c
  cross join lateral unnest(private.qualified_badges(c.user_id)) with ordinality b(badge,place)
  where c.user_id=private.visible_profile_id(p_handle) and b.badge=any(c.shown) $$;

create function public.admin_vip_accounts() returns jsonb
language plpgsql stable security definer set search_path='' as $$ begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(private.message_person(v.user_id) order by v.added_at desc,v.user_id),'[]'::jsonb) from private.vip_accounts v);
end $$;
-- False when nobody has that username.
create function public.admin_set_vip(p_handle text,p_vip boolean) returns boolean
language plpgsql security definer set search_path='' as $$ declare target uuid;begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 if p_vip is null then raise exception 'Invalid choice' using errcode='22023';end if;
 select n.user_id into target from private.usernames n where n.handle=p_handle;
 if target is null then return false;end if;
 if p_vip then insert into private.vip_accounts(user_id,added_by) values(target,auth.uid()) on conflict(user_id) do nothing;
 else delete from private.vip_accounts where user_id=target;end if;
 return true;
end $$;
revoke all on function private.qualified_badges(uuid),public.my_profile_badges(),public.save_my_profile_badges(text[]),public.read_profile_badges(text),public.admin_vip_accounts(),public.admin_set_vip(text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.my_profile_badges(),public.save_my_profile_badges(text[]),public.admin_vip_accounts(),public.admin_set_vip(text,boolean) to authenticated;
grant execute on function public.read_profile_badges(text) to anon,authenticated;
commit;
