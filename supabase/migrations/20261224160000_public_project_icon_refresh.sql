-- #541: review an icon without re-publishing any other private project detail.
begin;
create or replace function public.my_project_publication(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.project_publication_enabled(),
  'icon_refresh_ready',true,'published',coalesce(s.published,false),'public_id',case when private.project_publication_enabled() then s.public_id end,
  'revision',coalesce(s.revision,0),'current_title',p.title,'current_about',p.description,'current_badge',private.project_public_badge(p.id),
  'current_start_date',(p.created_at at time zone 'UTC')::date,
  'current_collaborator_count',(select count(*) from public.project_members m where m.project_id=p.id and m.user_id<>p.owner_id),
  'current_progress',case when private.project_publication_enabled() then private.project_public_progress(p.id) end,
  'published_title',case when s.published then s.title end,'published_about',case when s.published then s.about end,
  'published_badge',case when s.published then s.badge end,
  'published_start_date',case when s.published then s.start_date end,
  'published_collaborator_count',case when s.published then s.collaborator_count end,
  'published_progress',case when s.published then s.progress end,
  'show_public_works',coalesce(s.published and s.show_public_works,false))
 from public.projects p left join private.project_publications s on s.project_id=p.id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id)
$$;
-- Existing full-publication and withdrawal paths retain their original rules.
create function public.set_my_project_publication_icon(p_project bigint,p_revision bigint,p_previous_badge jsonb,p_badge jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); oldrow private.project_publications%rowtype; actual_badge jsonb;
begin
 if caller is null or p_revision is null or p_revision<0 or not private.project_publication_enabled()
  or not private.community_actor_allowed() then return false;end if;
 -- Lock the owner/project and existing badge against changes during review.
 -- FOR UPDATE also serializes foreign-key checks on a newly inserted badge.
 perform 1 from public.projects where id=p_project and owner_id=caller for update;
 if not found or not private.is_owner(p_project) then return false;end if;
 perform 1 from public.project_badges where project_id=p_project for share;
 actual_badge:=private.project_public_badge(p_project);
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found or not oldrow.published or oldrow.consented_by is distinct from caller
  or oldrow.consented_at is null or oldrow.revision<>p_revision
  or oldrow.badge is distinct from p_previous_badge or actual_badge is distinct from p_badge
  or oldrow.badge is not distinct from actual_badge then return false;end if;
 -- No current title/about/date/collaborator/progress/scope reads or consent here.
 -- A revision bump invalidates in-flight full-publication forms. Existing
 -- scope trigger deliberately clears scope on any revision bump; restore
 -- exactly the old reviewed scope in the same transaction, never recompute it.
 update private.project_publications set badge=actual_badge,revision=revision+1 where project_id=p_project;
 update private.project_publications set scope_keys=oldrow.scope_keys,scope_snapshot=oldrow.scope_snapshot
  where project_id=p_project;
 return true;
end $$;
revoke all on function public.set_my_project_publication_icon(bigint,bigint,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_publication_icon(bigint,bigint,jsonb,jsonb) to authenticated;
commit;
