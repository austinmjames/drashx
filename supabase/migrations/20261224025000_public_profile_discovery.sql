-- #491: bounded discovery of already-public snapshots; never a private graph.
begin;
create table private.public_profile_discovery_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.public_profile_discovery_controls default values;
alter table private.public_profile_discovery_controls enable row level security;
revoke all on private.public_profile_discovery_controls from public,anon,authenticated,service_role;
create function public.read_profile_recommendations(p_handle text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'people',coalesce((select jsonb_agg(jsonb_build_object('handle',x.handle,'public_name',x.public_name) order by lower(x.public_name),x.handle) from (
    select d.handle,d.public_name
    from public.public_profile_drafts d
    where private.follow_creation_enabled()
      and d.handle<>p_handle and d.handle ~ '^[a-z][a-z0-9-]{2,29}$'
      and d.published and d.publication_consent_at is not null and d.search_discoverable
      and coalesce(to_jsonb(d)->>'visibility','public')='public'
      and private.visible_profile_id(d.handle)=d.user_id
      and private.publication_actor_eligible(d.user_id)
      and (auth.uid() is null or (d.user_id<>auth.uid() and not private.interaction_blocked(d.user_id)
        and not exists(select 1 from private.user_follows f where f.follower_id=auth.uid() and f.followed_id=d.user_id)))
    order by lower(d.public_name),d.handle limit 4
  ) x),'[]'::jsonb),
  'projects',coalesce((select jsonb_agg(jsonb_build_object('public_id',x.public_id,'title',x.title) order by lower(x.title),x.public_id) from (
    select s.public_id,s.title
    from private.project_publications s join public.projects p on p.id=s.project_id
    where private.project_community_enabled()
      and private.community_public_project(s.public_id)=p.id
      and private.publication_actor_eligible(p.owner_id)
      and (auth.uid() is null or (private.community_actor_allowed() and p.owner_id<>auth.uid()
        and not private.interaction_blocked(p.owner_id)
        and not exists(select 1 from private.project_followers f where f.project_id=p.id and f.user_id=auth.uid() and f.active)))
    order by lower(s.title),s.public_id limit 4
  ) x),'[]'::jsonb)
 )
 where coalesce((select enabled from private.public_profile_discovery_controls where singleton),false)
 and p_handle ~ '^[a-z][a-z0-9-]{2,29}$'
 and private.visible_profile_id(p_handle) is not null
 and (auth.uid() is null or private.identity_card_actor_allowed())
$$;
revoke all on function public.read_profile_recommendations(text) from public,anon,authenticated,service_role;
grant execute on function public.read_profile_recommendations(text) to anon,authenticated;
commit;
