-- #576: public project pages offer the same discovery list as public profiles.
-- One private query decides what may be listed, so both pages keep the same privacy rules.
begin;
create function private.discovery_recommendations(p_handle text,p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'people',coalesce((select jsonb_agg(jsonb_build_object('handle',x.handle,'public_name',x.public_name) order by lower(x.public_name),x.handle) from (
    select d.handle,d.public_name
    from public.public_profile_drafts d
    where private.follow_creation_enabled()
      and d.handle is distinct from p_handle and d.handle ~ '^[a-z][a-z0-9-]{2,29}$'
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
      and s.public_id is distinct from p_public_id
      and private.community_public_project(s.public_id)=p.id
      and private.publication_actor_eligible(p.owner_id)
      and (auth.uid() is null or (private.community_actor_allowed() and p.owner_id<>auth.uid()
        and not private.interaction_blocked(p.owner_id)
        and not exists(select 1 from private.project_followers f where f.project_id=p.id and f.user_id=auth.uid() and f.active)))
    order by lower(s.title),s.public_id limit 4
  ) x),'[]'::jsonb)
 )
 where coalesce((select enabled from private.public_profile_discovery_controls where singleton),false)
 and (auth.uid() is null or private.identity_card_actor_allowed())
$$;
revoke all on function private.discovery_recommendations(text,uuid) from public,anon,authenticated,service_role;

create or replace function public.read_profile_recommendations(p_handle text) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.discovery_recommendations(p_handle,null)
 where p_handle ~ '^[a-z][a-z0-9-]{2,29}$' and private.visible_profile_id(p_handle) is not null
$$;

-- Null for a private project, the same answer as for one that does not exist.
create function public.read_project_recommendations(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.discovery_recommendations(null,p_public_id)
 where private.community_public_project(p_public_id) is not null
$$;
revoke all on function public.read_project_recommendations(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_project_recommendations(uuid) to anon,authenticated;
commit;
