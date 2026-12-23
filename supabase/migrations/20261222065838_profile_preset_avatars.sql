-- #68 preset avatar choices, separate private draft and visibility opt-ins.
-- Existing photos are retained; no existing profile is opted in or modified.
begin;
alter table public.public_profile_drafts
 add column avatar_style jsonb,
 add column show_avatar_public boolean not null default false,
 add column show_avatar_project boolean not null default false,
 add constraint profile_avatar_style_valid check (avatar_style is null or (
  jsonb_typeof(avatar_style)='object' and avatar_style ?& array['background','foreground','icon','letter']
  and avatar_style-array['background','foreground','icon','letter']='{}'::jsonb
  and avatar_style->>'background' in ('blue','violet','teal','gold','slate','rose','peach','cream','cyan')
  and avatar_style->>'foreground' in ('navy','plum','forest','umber','charcoal','black')
  and avatar_style->>'icon' in ('user','book','scroll','leaf','star','flame','sparkles','feather','shield','letter')
  and ((avatar_style->>'icon'='letter' and jsonb_typeof(avatar_style->'letter')='string'
       and char_length(avatar_style->>'letter')=1 and avatar_style->>'letter' ~ '^[[:alpha:]]$')
    or (avatar_style->>'icon'<>'letter' and avatar_style->'letter'='null'::jsonb))
 ) is true),
 add constraint profile_avatar_visibility_requires_style check (avatar_style is not null or (not show_avatar_public and not show_avatar_project));

-- Existing member icon RPC stays compatible. Return only explicitly
-- shared avatar style for other active members; private own avatar may
-- always be rendered in that person's private workspace. No photo/name
-- or other draft fields are returned.
create function public.studio_member_avatars(p_project bigint)
returns table(user_id uuid,avatar_style jsonb)
language sql stable security definer set search_path=''
as $$ select m.user_id,d.avatar_style from public.project_members m
 join public.public_profile_drafts d on d.user_id=m.user_id
 where m.project_id=p_project and auth.uid() is not null and private.can_read(p_project)
 and d.avatar_style is not null and (m.user_id=auth.uid() or (d.show_avatar_project and not private.interaction_blocked(m.user_id))) $$;
revoke all on function public.studio_member_avatars(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_avatars(bigint) to authenticated;
create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'public_name', d.public_name, 'handle', d.handle, 'bio', d.bio, 'status', d.status,
    'image_data', case when d.avatar_style is null then d.image_data else null end,
    'avatar_style', case when d.show_avatar_public then d.avatar_style else null end, 'author_url', d.author_url,
    'organization_name', d.organization_name, 'organization_url', d.organization_url,
    'religion', case when d.show_religion then d.religion else '' end,
    'denomination', case when d.show_denomination then d.denomination else '' end,
    'project_titles', case when d.show_projects then d.project_titles else '{}'::text[] end,
    'interests', d.interests,'primary_language',d.primary_language
  )
  from public.public_profile_drafts d
  where d.published and d.publication_consent_at is not null and d.handle = p_handle
    and exists (select 1 from public.legal_acceptances a where a.user_id=d.user_id
      and a.slug='privacy' and a.version=d.publication_privacy_version);
$$;
commit;
