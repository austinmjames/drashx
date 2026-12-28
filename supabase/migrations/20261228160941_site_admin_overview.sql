-- #810: site-admin aggregate overview only. Do not create visitor/account logs.
-- Existing undated likes/posts remain undated; future writes get real dates.
begin;
set local lock_timeout = '5s';

alter table private.project_announcement_likes add column created_at timestamptz;
alter table private.project_announcement_likes alter column created_at set default clock_timestamp();
alter table private.project_announcements add column created_at timestamptz;
alter table private.project_announcements alter column created_at set default clock_timestamp();

-- An inactive retained like can be reactivated by the existing like RPC.
create function private.date_reactivated_announcement_like() returns trigger
language plpgsql set search_path='' as $$
begin
 if not old.active and new.active then new.created_at:=clock_timestamp(); end if;
 return new;
end $$;
revoke all on function private.date_reactivated_announcement_like() from public,anon,authenticated,service_role;
create trigger date_reactivated_announcement_like before update of active on private.project_announcement_likes
 for each row execute function private.date_reactivated_announcement_like();

create function public.admin_site_overview(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 from_at timestamptz;
 until_at timestamptz;
 answer jsonb;
begin
 if auth.uid() is null or not private.is_site_admin() then
  raise exception 'Not available' using errcode='42501';
 end if;
 if p_from is null or p_to is null or p_from < date '2000-01-01'
  or p_to < p_from or p_to-p_from > 365 or p_to > (now() at time zone 'UTC')::date then
  raise exception 'Choose a valid date range of up to 366 days' using errcode='22023';
 end if;
 from_at:=p_from::timestamp at time zone 'UTC';
 until_at:=(p_to+1)::timestamp at time zone 'UTC';

 -- Only dates and aggregate counts. No IDs, project names or text leave the database.
 with accounts as materialized (
  select u.created_at as registered_at,nullif(to_jsonb(u)->>'email_confirmed_at','')::timestamptz as confirmed_at
  from auth.users u
 ), registrations as (
  select (registered_at at time zone 'UTC')::date as day,count(*) as n
  from accounts where registered_at>=from_at and registered_at<until_at group by 1
 ), confirmations as (
  select (confirmed_at at time zone 'UTC')::date as day,count(*) as n
  from accounts where confirmed_at>=from_at and confirmed_at<until_at group by 1
 ), series as (
  select d::date as day,coalesce(r.n,0) as registered,coalesce(c.n,0) as confirmed
  from generate_series(p_from::timestamp,p_to::timestamp,interval '1 day') d
  left join registrations r on r.day=d::date left join confirmations c on c.day=d::date
 ), activity_rows(metric,occurred_at) as (
  select 'commentary',created_at from public.commentaries
  union all select 'likes',created_at from private.project_announcement_likes where active
  -- Original insertion events are source-backed timestamps for older posts where available.
  union all select 'posts',coalesce(a.created_at,e.created_at) from private.project_announcements a
    left join private.project_community_events e on e.announcement_id=a.id and e.kind='update' where a.active
  union all select 'replies',created_at from public.project_commentary_discussions
  union all select 'replies',created_at from public.chapter_intro_notes
  union all select 'replies',created_at from private.project_announcement_comments where active
  -- Latest saved edit per retained project verse; no historical save count is invented.
  union all select 'translations',updated_at from public.project_verse_translations where is_edited
  union all select 'articles',created_at from public.chapter_intro_articles
  union all select 'projects',created_at from public.projects
  union all select 'maps',updated_at from private.project_maps
  union all select 'timelines',updated_at from private.project_timelines
 ), metrics as (
  select k.key,count(a.metric) as all_time,
   count(a.metric) filter(where a.occurred_at>=from_at and a.occurred_at<until_at) as in_range,
   count(a.metric) filter(where a.occurred_at is null) as undated
  from (values ('commentary'),('likes'),('posts'),('replies'),('translations'),('articles'),('projects'),('maps'),('timelines')) k(key)
  left join activity_rows a on a.metric=k.key group by k.key
 )
 select jsonb_build_object(
  'from',p_from,'to',p_to,
  'registeredTotal',(select count(*) from accounts),
  'confirmedTotal',(select count(*) from accounts where confirmed_at is not null),
  'registeredInRange',(select coalesce(sum(registered),0) from series),
  'confirmedInRange',(select coalesce(sum(confirmed),0) from series),
  'series',(select jsonb_agg(jsonb_build_object('day',day,'registered',registered,'confirmed',confirmed) order by day) from series),
  'activity',(select jsonb_object_agg(key,jsonb_build_object('total',all_time,'range',in_range,'undated',undated)) from metrics)
 ) into answer;
 return answer;
end $$;
revoke all on function public.admin_site_overview(date,date) from public,anon,authenticated,service_role;
grant execute on function public.admin_site_overview(date,date) to authenticated;
commit;
