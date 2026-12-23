-- #269 independent public-profile field and aggregate relationship visibility.
-- The public projection remains the sole anonymous data boundary. Existing
-- explicitly published fields retain their present visibility; new choices
-- (including relationship counts) never opt anyone in automatically.
begin;
alter table public.public_profile_drafts
 add column show_status_public boolean not null default false,
 add column show_author_website_public boolean not null default false,
 add column show_organization_name_public boolean not null default false,
 add column show_organization_website_public boolean not null default false,
 add column show_interests_public boolean not null default false,
 add column show_primary_language_public boolean not null default false,
 add column show_photo_public boolean not null default false,
 add column show_followers_public boolean not null default false,
 add column show_following_public boolean not null default false;

-- #379 already supplies independent public Bio visibility; preserve it.
-- Do not change either the publication consent or previously exposed content.
-- A concealed legacy photo behind a selected avatar must remain concealed.
-- Leave the touch trigger active: forms opened before this migration are stale.
update public.public_profile_drafts d set
 show_status_public=d.status<>'',
 show_author_website_public=d.author_url<>'',
 show_organization_name_public=d.organization_name<>'',
 show_organization_website_public=d.organization_url<>'',
 show_interests_public=cardinality(d.interests)>0,
 show_primary_language_public=d.primary_language<>'',
 show_photo_public=d.image_data is not null and d.avatar_style is null
 where d.published and d.publication_consent_at is not null
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id
  and a.slug='privacy' and a.version=d.publication_privacy_version);

-- Require a current confirmed account and legal acceptance when a user
-- expands the optional public fields; withdrawal remains possible.
create function private.guard_public_section_opt_in() returns trigger
language plpgsql security definer set search_path='' as $$
declare k text; new_flags jsonb:=to_jsonb(new); old_flags jsonb;
begin
 old_flags:=case when tg_op='UPDATE' then to_jsonb(old) else '{}'::jsonb end;
 foreach k in array array['show_status_public','show_author_website_public','show_organization_name_public','show_organization_website_public','show_interests_public','show_primary_language_public','show_photo_public','show_followers_public','show_following_public'] loop
  if coalesce((new_flags->>k)::boolean,false) and not coalesce((old_flags->>k)::boolean,false)
   and (auth.uid() is distinct from new.user_id or not private.project_bio_actor_allowed()) then
    raise exception 'Public profile field consent is required' using errcode='42501';
  end if;
 end loop;
 return new;
end $$;
revoke all on function private.guard_public_section_opt_in() from public,anon,authenticated,service_role;
grant execute on function private.guard_public_section_opt_in() to authenticated;
create trigger guard_public_section_opt_in before insert or update on public.public_profile_drafts
 for each row execute function private.guard_public_section_opt_in();

-- The earlier function is deliberately replaced, not a parallel public API.
-- Keep its stable return shape for older app versions (empty withheld fields).
-- Counts are computed from the existing private graph and not from profile
-- input. Anonymous callers get no follower identifiers, draft or access flags.
create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'public_name',d.public_name,'handle',d.handle,
  'bio',case when d.show_bio_public then d.bio else '' end,
  'status',case when d.show_status_public then d.status else '' end,
  'image_data',case when d.avatar_style is null and d.show_photo_public then d.image_data else null end,
  'avatar_style',case when d.show_avatar_public then d.avatar_style else null end,
  'author_url',case when d.show_author_website_public then d.author_url else '' end,
  'organization_name',case when d.show_organization_name_public then d.organization_name else '' end,
  'organization_url',case when d.show_organization_website_public then d.organization_url else '' end,
  'religion',case when d.show_religion then d.religion else '' end,
  'denomination',case when d.show_denomination then d.denomination else '' end,
  'project_titles',case when d.show_projects then d.project_titles else '{}'::text[] end,
  'interests',case when d.show_interests_public then d.interests else '{}'::text[] end,
  'primary_language',case when d.show_primary_language_public then d.primary_language else '' end,
  'followers_count',case when d.show_followers_public then
   (select count(*) from private.user_follows f where f.followed_id=d.user_id) else null end,
  'following_count',case when d.show_following_public then
   (select count(*) from private.user_follows f where f.follower_id=d.user_id) else null end
 )
 from public.public_profile_drafts d where d.published and d.publication_consent_at is not null and d.handle=p_handle
 and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id
   and a.slug='privacy' and a.version=d.publication_privacy_version);
$$;
revoke all on function public.read_public_profile(text) from public,anon,authenticated,service_role;
grant execute on function public.read_public_profile(text) to anon,authenticated;
commit;
