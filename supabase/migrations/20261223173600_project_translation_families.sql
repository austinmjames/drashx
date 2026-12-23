-- #462: explicit logical families of project translation editions; no backfill or source edits.
begin;
create table private.project_translation_family_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_translation_family_controls default values;
alter table private.project_translation_family_controls enable row level security;
create table private.project_translation_families(id bigint generated always as identity primary key,project_id bigint not null references public.projects(id) on delete cascade,display_name text not null check(char_length(display_name) between 1 and 120),revision bigint not null default 1 check(revision>0),unique(project_id,id));
alter table private.project_translation_families enable row level security;
alter table private.project_named_translation_editions add constraint project_named_translation_editions_project_id_unique unique(project_id,id);
create table private.project_translation_family_members(project_id bigint not null,edition_id bigint primary key,family_id bigint not null,
 foreign key(project_id,edition_id) references private.project_named_translation_editions(project_id,id) on delete cascade,
 foreign key(project_id,family_id) references private.project_translation_families(project_id,id) on delete cascade);
create index translation_family_members_idx on private.project_translation_family_members(project_id,family_id);
alter table private.project_translation_family_members enable row level security;
revoke all on private.project_translation_family_controls,private.project_translation_families,private.project_translation_family_members from public,anon,authenticated,service_role;
revoke all on sequence private.project_translation_families_id_seq from public,anon,authenticated,service_role;
create function public.project_translation_families_available() returns boolean language sql stable security definer set search_path='' as $$
 select public.named_project_translations_available() and coalesce((select enabled from private.project_translation_family_controls where singleton),false)
$$;
create function private.lock_translation_family_project(p_project bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.project_translation_families_available() or not private.has_project_permission(p_project,'edit_translation') or not public.has_current_legal_acceptance(auth.uid()) then raise exception 'Translation family unavailable' using errcode='42501';end if;
 perform 1 from public.projects where id=p_project for no key update;
 if not found then raise exception 'Translation family unavailable' using errcode='42501';end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.has_project_permission(p_project,'edit_translation') then raise exception 'Translation family unavailable' using errcode='42501';end if;
end $$;
create function public.my_project_translation_families(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('editable',private.has_project_permission(p_project,'edit_translation') and public.has_current_legal_acceptance(auth.uid()),'items',coalesce((select jsonb_agg(jsonb_build_object('editionId',e.id,'editionRevision',e.revision,'workId',e.work_id,'workTitle',w.title,'name',coalesce(f.display_name,e.display_name),'familyId',f.id,'familyRevision',coalesce(f.revision,0)) order by w.sort_order) from private.project_named_translation_editions e join public.works w on w.id=e.work_id left join private.project_translation_family_members m on m.project_id=e.project_id and m.edition_id=e.id left join private.project_translation_families f on f.project_id=m.project_id and f.id=m.family_id where e.project_id=p_project),'[]'::jsonb))
 where public.project_translation_families_available() and private.can_read(p_project)
$$;
-- Lock and resolve an explicit anchor; same displayed text never establishes identity.
create function private.translation_family_anchor_name(p_project bigint,p_work bigint,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_name text) returns text language plpgsql security definer set search_path='' as $$
declare e private.project_named_translation_editions%rowtype; f private.project_translation_families%rowtype; actual_family bigint; clean text;
begin
 perform private.lock_translation_family_project(p_project);
 clean:=private.clean_named_translation(p_name);if clean is null then raise exception 'Invalid translation name' using errcode='22023';end if;
 if p_anchor is null then
  if p_anchor_revision is distinct from 0 or p_family is not null or p_family_revision is distinct from 0 then raise exception 'Unexpected translation family' using errcode='22023';end if;
  return clean;
 end if;
 select * into e from private.project_named_translation_editions where project_id=p_project and id=p_anchor for update;
 if not found or e.work_id=p_work or e.revision is distinct from p_anchor_revision then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 select family_id into actual_family from private.project_translation_family_members where project_id=p_project and edition_id=p_anchor;
 if actual_family is distinct from p_family then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 if actual_family is not null then
  select * into f from private.project_translation_families where project_id=p_project and id=actual_family for update;
  if not found or f.revision is distinct from p_family_revision or f.display_name is distinct from clean then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 else
  if p_family_revision is distinct from 0 or e.display_name is distinct from clean then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 end if;
 return clean;
end $$;
create function private.attach_project_translation_family(p_project bigint,p_edition bigint,p_revision bigint,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_name text) returns bigint language plpgsql security definer set search_path='' as $$
declare e private.project_named_translation_editions%rowtype; fid bigint; clean text;
begin
 perform private.lock_translation_family_project(p_project);
 select * into e from private.project_named_translation_editions where project_id=p_project and id=p_edition for update;
 if not found or e.revision is distinct from p_revision or exists(select 1 from private.project_translation_family_members where project_id=p_project and edition_id=p_edition) then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 clean:=private.translation_family_anchor_name(p_project,e.work_id,p_anchor,p_anchor_revision,p_family,p_family_revision,p_name);
 fid:=p_family;
 if fid is null then
  insert into private.project_translation_families(project_id,display_name) values(p_project,clean) returning id into fid;
  if p_anchor is not null then insert into private.project_translation_family_members(project_id,edition_id,family_id) values(p_project,p_anchor,fid);end if;
 else
  update private.project_translation_families set revision=revision+1 where project_id=p_project and id=fid;
 end if;
 insert into private.project_translation_family_members(project_id,edition_id,family_id) values(p_project,p_edition,fid);
 -- Preserve edition IDs, bases, bodies and notes. Only display metadata may change.
 if e.display_name is distinct from clean then update private.project_named_translation_editions set display_name=clean,revision=revision+1,updated_at=now() where project_id=p_project and id=p_edition;end if;
 return fid;
end $$;
create function public.link_project_translation_family(p_project bigint,p_edition bigint,p_revision bigint,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_name text) returns bigint language sql security invoker set search_path='' as $$
 select private.attach_project_translation_family(p_project,p_edition,p_revision,p_anchor,p_anchor_revision,p_family,p_family_revision,p_name)
$$;
-- Explicit Settings move/split: preserve the collection ID and previous logical
-- family row; the prior family revision advances so stale choices cannot attach.
create function public.relink_project_translation_family(p_project bigint,p_edition bigint,p_revision bigint,p_current_family bigint,p_current_revision bigint,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_name text) returns bigint language plpgsql security definer set search_path='' as $$
declare e private.project_named_translation_editions%rowtype; actual_family bigint; old_family private.project_translation_families%rowtype;
begin
 perform private.lock_translation_family_project(p_project);
 select * into e from private.project_named_translation_editions where project_id=p_project and id=p_edition for update;
 if not found or e.revision is distinct from p_revision then raise exception 'Translation changed; reopen' using errcode='40001';end if;
 select family_id into actual_family from private.project_translation_family_members where project_id=p_project and edition_id=p_edition for update;
 if actual_family is distinct from p_current_family or (actual_family is not null and actual_family is not distinct from p_family) then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 if actual_family is not null then
  select * into old_family from private.project_translation_families where project_id=p_project and id=actual_family for update;
  if not found or old_family.revision is distinct from p_current_revision then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
  delete from private.project_translation_family_members where project_id=p_project and edition_id=p_edition;
  update private.project_translation_families set revision=revision+1 where project_id=p_project and id=actual_family;
 elsif p_current_revision is distinct from 0 then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 return private.attach_project_translation_family(p_project,p_edition,p_revision,p_anchor,p_anchor_revision,p_family,p_family_revision,p_name);
end $$;
revoke all on function public.relink_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.relink_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint,text) to authenticated;
-- Existing renamed metadata stays synchronized even if an old client calls the legacy rename RPC.
create function private.guard_project_translation_family_name() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.display_name is distinct from old.display_name and exists(select 1 from private.project_translation_family_members m join private.project_translation_families f on f.project_id=m.project_id and f.id=m.family_id where m.project_id=old.project_id and m.edition_id=old.id and f.display_name is distinct from new.display_name) then raise exception 'Rename the translation family in Project Settings' using errcode='40001';end if;
 return new;
end $$;
create trigger guard_project_translation_family_name before update of display_name on private.project_named_translation_editions for each row execute function private.guard_project_translation_family_name();
create function public.rename_project_translation_family(p_project bigint,p_family bigint,p_revision bigint,p_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare clean text;
begin
 perform private.lock_translation_family_project(p_project);
 clean:=private.clean_named_translation(p_name);if clean is null then raise exception 'Invalid translation name' using errcode='22023';end if;
 update private.project_translation_families set display_name=clean,revision=revision+1 where project_id=p_project and id=p_family and revision=p_revision;
 if not found then raise exception 'Translation family changed; reopen' using errcode='40001';end if;
 update private.project_named_translation_editions e set display_name=clean,revision=e.revision+1,updated_at=now() from private.project_translation_family_members m where m.project_id=p_project and m.family_id=p_family and e.project_id=m.project_id and e.id=m.edition_id;
 return true;
end $$;
-- New edition + explicit relationship are transactionally committed with checked text save.
create function public.studio_save_named_translation_family_checked(p_project bigint,p_work bigint,p_name text,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_book text,p_chapter integer,p_verse bigint,p_body text,p_notes jsonb,p_edition text,p_expected_updated_at timestamptz,p_expected_notes jsonb) returns bigint language plpgsql security invoker set search_path='' as $$
declare eid bigint; clean text;
begin
 if p_body is null then raise exception 'A saved edit is required' using errcode='22023';end if;
 clean:=private.translation_family_anchor_name(p_project,p_work,p_anchor,p_anchor_revision,p_family,p_family_revision,p_name);
 eid:=public.studio_save_named_translation_checked(p_project,p_work,null,clean,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes);
 perform private.attach_project_translation_family(p_project,eid,1,p_anchor,p_anchor_revision,p_family,p_family_revision,clean);
 return eid;
end $$;
revoke all on function public.project_translation_families_available(),public.my_project_translation_families(bigint),private.lock_translation_family_project(bigint),private.translation_family_anchor_name(bigint,bigint,bigint,bigint,bigint,bigint,text),private.attach_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,text),public.link_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,text),private.guard_project_translation_family_name(),public.rename_project_translation_family(bigint,bigint,bigint,text),public.studio_save_named_translation_family_checked(bigint,bigint,text,bigint,bigint,bigint,bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.project_translation_families_available(),public.my_project_translation_families(bigint),private.lock_translation_family_project(bigint),private.translation_family_anchor_name(bigint,bigint,bigint,bigint,bigint,bigint,text),private.attach_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,text),public.link_project_translation_family(bigint,bigint,bigint,bigint,bigint,bigint,bigint,text),public.rename_project_translation_family(bigint,bigint,bigint,text),public.studio_save_named_translation_family_checked(bigint,bigint,text,bigint,bigint,bigint,bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) to authenticated;
commit;
