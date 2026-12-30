-- AUS-277: internal/test account classification, not visitor tracking.
-- No accounts are classified automatically. Existing totals and GA remain unchanged.
begin;
set local lock_timeout='5s';
create table private.admin_internal_accounts(
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table private.admin_internal_accounts enable row level security;
revoke all on private.admin_internal_accounts from public,anon,authenticated,service_role;

create function public.admin_internal_account_handles() returns jsonb
language plpgsql stable security definer set search_path='' as $$begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 return (select jsonb_build_object('handles',coalesce(jsonb_agg(n.handle order by n.handle) filter(where n.handle is not null),'[]'::jsonb),
 'withoutHandle',count(*) filter(where n.handle is null))
 from private.admin_internal_accounts i left join private.usernames n on n.user_id=i.user_id);
end$$;

create function public.admin_set_internal_account(p_handle text,p_internal boolean) returns boolean
language plpgsql security definer set search_path='' as $$declare target uuid;begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 if p_handle is null or p_handle !~ '^[a-z][a-z0-9-]{2,29}$' or p_internal is null then
  raise exception 'Invalid choice' using errcode='22023';
 end if;
 select n.user_id into target from private.usernames n where n.handle=p_handle for share;
 if target is null then return false;end if;
 if p_internal then insert into private.admin_internal_accounts(user_id) values(target) on conflict do nothing;
 else delete from private.admin_internal_accounts where user_id=target;end if;
 return true;
end$$;

-- No person IDs leave this aggregate endpoint; existing operational records
-- are filtered by actual stored creator/actor, not guessed project owners.
-- For maps/timelines there is no retained actor field. Do not count them as
-- external or invent authorship. The original all-account RPC is untouched.
create function public.admin_site_overview_cohort(p_from date,p_to date,p_exclude_internal boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare from_at timestamptz; until_at timestamptz; internal_count bigint; answer jsonb;
begin
 if not private.is_site_admin() then raise exception 'Not available' using errcode='42501';end if;
 if p_exclude_internal is null or p_from is null or p_to is null or p_from<date '2000-01-01'
  or p_to<p_from or p_to-p_from>365 or p_to>(now() at time zone 'UTC')::date then
  raise exception 'Choose a valid date range of up to 366 days' using errcode='22023';
 end if;
 select count(*) into internal_count from private.admin_internal_accounts;
 if not p_exclude_internal then
  return public.admin_site_overview(p_from,p_to) || jsonb_build_object('excludeInternal',false,'internalCount',internal_count);
 end if;
 from_at:=p_from::timestamp at time zone 'UTC';
 until_at:=(p_to+1)::timestamp at time zone 'UTC';
 with accounts as materialized (
  select u.id,u.created_at registered_at,nullif(to_jsonb(u)->>'email_confirmed_at','')::timestamptz confirmed_at
  from auth.users u where not exists(select 1 from private.admin_internal_accounts i where i.user_id=u.id)
 ), registrations as (
  select (registered_at at time zone 'UTC')::date as day,count(*) as n from accounts
  where registered_at>=from_at and registered_at<until_at group by 1
 ), confirmations as (
  select (confirmed_at at time zone 'UTC')::date as day,count(*) as n from accounts
  where confirmed_at>=from_at and confirmed_at<until_at group by 1
 ), series as (
  select d::date as day,coalesce(r.n,0) as registered,coalesce(c.n,0) as confirmed
  from generate_series(p_from::timestamp,p_to::timestamp,interval '1 day') d
  left join registrations r on r.day=d::date left join confirmations c on c.day=d::date
 ), activity_rows(metric,occurred_at,actor) as (
  select 'commentary',created_at,author_id from public.commentaries
  union all select 'likes',created_at,user_id from private.project_announcement_likes where active
  union all select 'posts',coalesce(a.created_at,e.created_at),e.actor_id from private.project_announcements a
   left join private.project_community_events e on e.announcement_id=a.id and e.kind='update' where a.active
  union all select 'replies',created_at,author_id from public.project_commentary_discussions
  union all select 'replies',created_at,author_id from public.chapter_intro_notes
  union all select 'replies',created_at,author_id from private.project_announcement_comments where active
  union all select 'translations',updated_at,updated_by from public.project_verse_translations where is_edited
  union all select 'articles',created_at,credit_author_id from public.chapter_intro_articles
  union all select 'projects',created_at,owner_id from public.projects
  union all select 'maps',updated_at,null::uuid from private.project_maps
  union all select 'timelines',updated_at,null::uuid from private.project_timelines
 ), metrics as (
  select k.key,count(a.metric) filter(where u.id is not null) all_time,
   count(a.metric) filter(where u.id is not null and a.occurred_at>=from_at and a.occurred_at<until_at) in_range,
   count(a.metric) filter(where u.id is not null and a.occurred_at is null) undated,
   count(a.metric) filter(where a.actor is null) unattributed
  from (values ('commentary'),('likes'),('posts'),('replies'),('translations'),('articles'),('projects'),('maps'),('timelines')) k(key)
  left join activity_rows a on a.metric=k.key left join accounts u on u.id=a.actor group by k.key
 )
 select jsonb_build_object('from',p_from,'to',p_to,'excludeInternal',true,'internalCount',internal_count,
 'registeredTotal',(select count(*) from accounts),'confirmedTotal',(select count(*) from accounts where confirmed_at is not null),
 'registeredInRange',(select coalesce(sum(registered),0) from series),'confirmedInRange',(select coalesce(sum(confirmed),0) from series),
 'series',(select jsonb_agg(jsonb_build_object('day',day,'registered',registered,'confirmed',confirmed) order by day) from series),
 'activity',(select jsonb_object_agg(key,jsonb_build_object('total',all_time,'range',in_range,'undated',undated,'unattributed',unattributed)) from metrics)
 ) into answer;
 return answer;
end$$;
revoke all on function public.admin_internal_account_handles(),public.admin_set_internal_account(text,boolean),public.admin_site_overview_cohort(date,date,boolean) from public,anon,authenticated,service_role;
grant execute on function public.admin_internal_account_handles(),public.admin_set_internal_account(text,boolean),public.admin_site_overview_cohort(date,date,boolean) to authenticated;
commit;
