-- #379 project-only Bio: separate, explicit, default-off visibility.
begin;
alter table public.public_profile_drafts add column show_bio_project boolean not null default false,
 add column show_bio_public boolean not null default false;
-- Preserve only biographies already lawfully visible in the public projection.
update public.public_profile_drafts d set show_bio_public=true
 where d.published and d.publication_consent_at is not null and d.bio<>'' and exists(
 select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version);

create table private.project_bio_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_bio_controls default values;
alter table private.project_bio_controls enable row level security;
revoke all on private.project_bio_controls from public,anon,authenticated,service_role;
create function private.project_bio_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.project_bio_controls where singleton),false)
$$;
revoke all on function private.project_bio_enabled() from public,anon,authenticated,service_role;
create function private.project_bio_actor_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select private.identity_card_actor_allowed() and private.invitation_confirmed_account(auth.uid()) and public.has_current_legal_acceptance(auth.uid())
$$;
revoke all on function private.project_bio_actor_allowed() from public,anon,authenticated,service_role;
create function public.my_project_bio_visibility() returns jsonb language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null else jsonb_build_object('enabled',private.project_bio_enabled(),'visible',coalesce((select d.show_bio_project from public.public_profile_drafts d where d.user_id=auth.uid()),false),'public_visible',coalesce((select d.show_bio_public from public.public_profile_drafts d where d.user_id=auth.uid()),false)) end
$$;
revoke all on function public.my_project_bio_visibility() from public,anon,authenticated,service_role;
grant execute on function public.my_project_bio_visibility() to authenticated;

-- The own-row update path already uses profile revision CAS. Granting consent
-- through any client still requires a live feature, confirmed/legal actor, and
-- the user's own row. Withdrawal is always allowed, even on rollback.
create function private.guard_project_bio_opt_in() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.show_bio_project and (tg_op='INSERT' or not old.show_bio_project) and
   (auth.uid() is distinct from new.user_id or not private.project_bio_enabled() or not private.project_bio_actor_allowed()) then
   raise exception 'Project Bio sharing is unavailable' using errcode='42501';
 end if;
 if new.show_bio_public and (tg_op='INSERT' or not old.show_bio_public)
  and (auth.uid() is distinct from new.user_id or not private.project_bio_actor_allowed()) then
   raise exception 'Public Bio sharing is unavailable' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_project_bio_opt_in() from public,anon,authenticated,service_role;
grant execute on function private.guard_project_bio_opt_in() to authenticated;
create trigger guard_project_bio_opt_in before insert or update of show_bio_project,show_bio_public on public.public_profile_drafts for each row execute function private.guard_project_bio_opt_in();

-- Explicit current membership, not public project access. Exclude blocked
-- relationships in both directions, and return no draft/account fields.
create function public.studio_member_bios(p_project bigint) returns table(user_id uuid,bio text)
language sql stable security definer set search_path='' as $$
 select m.user_id,d.bio from public.project_members m
 join public.public_profile_drafts d on d.user_id=m.user_id
 where m.project_id=p_project and private.project_bio_enabled() and private.project_bio_actor_allowed()
 and exists(select 1 from public.project_members own where own.project_id=p_project and own.user_id=auth.uid())
 and d.show_bio_project and char_length(btrim(d.bio))>0
 and private.invitation_confirmed_account(m.user_id)
 and (m.user_id=auth.uid() or not private.interaction_blocked(m.user_id))
$$;
revoke all on function public.studio_member_bios(bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_member_bios(bigint) to authenticated;
create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'public_name', d.public_name, 'handle', d.handle, 'bio', case when d.show_bio_public then d.bio else '' end, 'status', d.status,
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
revoke all on function public.read_public_profile(text) from public,anon,authenticated,service_role;
grant execute on function public.read_public_profile(text) to anon,authenticated;
commit;
