-- Public-facing identity follows authenticated future saves; no historical backfill.
begin;

create or replace function public.my_project_publication(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.project_publication_enabled(),
  'identity_auto_sync',true,'icon_refresh_ready',true,'published',coalesce(s.published,false),'public_id',case when private.project_publication_enabled() then s.public_id end,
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

-- Never expose arbitrary live fields. Called only by authenticated identity
-- row mutations that already passed existing RLS. Snapshot lock serializes
-- with explicit publication/withdrawal and optional-detail saves.
create function private.sync_public_project_identity(p_project bigint,p_owner uuid,p_title_changed boolean,p_title text,p_about_changed boolean,p_about text,p_badge_changed boolean,p_badge jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare oldrow private.project_publications%rowtype;
begin
 if auth.uid() is null or current_setting('role',true) is distinct from 'authenticated'
  or not private.project_publication_enabled() then return;end if;
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found or not oldrow.published or oldrow.consented_by is distinct from p_owner or oldrow.consented_at is null then return;end if;
 if not private.community_actor_allowed() or not private.can_edit(p_project) or (p_badge_changed and not private.is_owner(p_project)) then
  raise exception 'Public identity requires verified project edit access' using errcode='42501';
 end if;
 if (p_title_changed and char_length(btrim(p_title)) not between 1 and 200)
  or (p_about_changed and char_length(p_about)>2000) then
  raise exception 'Public project name or About exceeds its allowed length' using errcode='22023';
 end if;
 if (not p_title_changed or oldrow.title is not distinct from p_title)
  and (not p_about_changed or oldrow.about is not distinct from p_about)
  and (not p_badge_changed or oldrow.badge is not distinct from p_badge) then return;end if;
 update private.project_publications set title=case when p_title_changed then p_title else title end,
  about=case when p_about_changed then p_about else about end,
  badge=case when p_badge_changed then p_badge else badge end,revision=revision+1
 where project_id=p_project;
 -- Clear-on-revision trigger protects ordinary full publication. Restore the
 -- exact prior approved scope, never recompute it, in the same transaction.
 update private.project_publications set scope_keys=oldrow.scope_keys,scope_snapshot=oldrow.scope_snapshot where project_id=p_project;
end $$;
revoke all on function private.sync_public_project_identity(bigint,uuid,boolean,text,boolean,text,boolean,jsonb) from public,anon,authenticated,service_role;
create function private.sync_public_project_name_about() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.owner_id is not distinct from new.owner_id and (old.title is distinct from new.title or old.description is distinct from new.description) then
  perform private.sync_public_project_identity(new.id,new.owner_id,old.title is distinct from new.title,new.title,old.description is distinct from new.description,new.description,false,null);
 end if;
 return new;
end $$;
revoke all on function private.sync_public_project_name_about() from public,anon,authenticated,service_role;
create trigger sync_public_project_name_about after update of title,description on public.projects for each row execute function private.sync_public_project_name_about();
create function private.sync_public_project_badge() returns trigger
language plpgsql security definer set search_path='' as $$
declare pid bigint; owner uuid; actual jsonb;
begin
 if tg_op='UPDATE' and old.project_id is distinct from new.project_id then raise exception 'Project badge cannot be reassigned' using errcode='22023';end if;
 pid:=case when tg_op='DELETE' then old.project_id else new.project_id end;
 select owner_id into owner from public.projects where id=pid;
 if found then
  actual:=private.project_public_badge(pid);
  perform private.sync_public_project_identity(pid,owner,false,null,false,null,true,actual);
 end if;
 return null;
end $$;
revoke all on function private.sync_public_project_badge() from public,anon,authenticated,service_role;
create trigger sync_public_project_badge after insert or update or delete on public.project_badges for each row execute function private.sync_public_project_badge();

-- An explicit Save of the same value (not a no-op blur) can reconcile just
-- that field with its previous public value. In particular an already-reset
-- icon has no badge row to delete/trigger. Exact live value is checked under
-- lock; no history/backfill and no public-private visibility change.
create function public.sync_my_saved_project_identity(p_project bigint,p_field text,p_expected jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare project public.projects%rowtype; actual jsonb;
begin
 if auth.uid() is null or not private.community_actor_allowed() or p_field is null or p_field not in ('title','description','badge') or not private.can_edit(p_project) then return false;end if;
 select * into project from public.projects where id=p_project for update;
 if not found or not private.can_edit(p_project) then return false;end if;
 if p_field='badge' then
  if not private.is_owner(p_project) then return false;end if;
  perform 1 from public.project_badges where project_id=p_project for share;
  actual:=private.project_public_badge(p_project);
  if actual is distinct from p_expected then return false;end if;
  perform private.sync_public_project_identity(p_project,project.owner_id,false,null,false,null,true,actual);
 else
  actual:=to_jsonb(case when p_field='title' then project.title else project.description end);
  if actual is distinct from p_expected then return false;end if;
  perform private.sync_public_project_identity(p_project,project.owner_id,p_field='title',project.title,p_field='description',project.description,false,null);
 end if;
 return true;
end $$;
revoke all on function public.sync_my_saved_project_identity(bigint,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.sync_my_saved_project_identity(bigint,text,jsonb) to authenticated;

-- Owner-only public settings approval does not read or publish live identity.
-- Without a scope review, preserve the approved scope exactly.
create function public.set_my_project_publication_options(p_project bigint,p_revision bigint,p_progress jsonb,p_show_public_works boolean,p_keys text[],p_show_scope boolean,p_show_completion boolean,p_show_names boolean,p_reviewed jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); oldrow private.project_publications%rowtype; actual_progress jsonb; actual_scope jsonb;
begin
 if caller is null or not private.community_actor_allowed() or not private.project_publication_enabled()
  or p_revision is null or p_revision<0 or p_show_public_works is null then return false;end if;
 perform 1 from public.projects where id=p_project and owner_id=caller for no key update;
 if not found or not private.is_owner(p_project) then return false;end if;
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found or not oldrow.published or oldrow.consented_by is distinct from caller or oldrow.consented_at is null or oldrow.revision<>p_revision then return false;end if;
 if p_progress is not null then actual_progress:=private.project_public_progress(p_project);end if;
 if p_progress is distinct from actual_progress then return false;end if;
 if p_reviewed is not null then
  if not private.project_public_scope_enabled() then return false;end if;
  actual_scope:=private.project_scope_snapshot(p_project,p_keys,p_show_scope,p_show_completion,p_show_names);
  if actual_scope is null or actual_scope is distinct from p_reviewed then return false;end if;
 elsif p_keys is not null or p_show_scope is not null or p_show_completion is not null or p_show_names is not null then return false;
 end if;
 update private.project_publications set progress=actual_progress,show_public_works=p_show_public_works,revision=revision+1 where project_id=p_project;
 update private.project_publications set
  scope_keys=case when p_reviewed is null then oldrow.scope_keys when p_show_scope or p_show_completion then p_keys end,
  scope_snapshot=case when p_reviewed is null then oldrow.scope_snapshot when p_show_scope or p_show_completion then actual_scope end
 where project_id=p_project;
 return true;
end $$;
revoke all on function public.set_my_project_publication_options(bigint,bigint,jsonb,boolean,text[],boolean,boolean,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_publication_options(bigint,bigint,jsonb,boolean,text[],boolean,boolean,boolean,jsonb) to authenticated;
commit;
