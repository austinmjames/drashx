-- #332: line-art project icons, beside the old badges. Icons from the new maker go in their own table. Nothing old is
-- changed, moved or cleared.
--
-- Impact: adds public.project_icons, private.project_publications.icon, and the functions and triggers they need. Two functions
--   return extra values; nothing they returned before changes. No page is published, hidden or given a new revision.
--   The app before this release ignores the additions and keeps working in full, so the order is free.
-- Who sees it: members of the project, and, for a published project, its public page. As with badges, only the owner can
--   change an icon, and a published copy follows it at once or is taken when the owner publishes.
-- Undo: release the previous app version. It shows and edits the old badges. New icons stay stored for the next try.
begin;
create table public.project_icons(
 project_id bigint primary key references public.projects(id) on delete cascade,
 -- Plain names: the app knows the exact artwork and shows the automatic icon for anything else.
 shape text not null check (shape ~ '^[a-z0-9-]{1,32}$'),
 frame text not null default 'none' check (frame ~ '^[a-z0-9-]{1,32}$'),
 accent text not null default 'none' check (accent ~ '^[a-z0-9-]{1,32}$'),
 fill text not null default 'none' check (fill ~ '^[a-z0-9-]{1,32}$'),
 symbol text not null check (symbol ~ '^[a-z0-9-]{1,32}$'),
 letter text,
 constraint project_icon_single_letter check (
 (symbol <> 'letter' and letter is null) or (
  symbol = 'letter' and letter is not null and char_length(letter) between 1 and 16
  and letter !~ U&'[[:space:][:cntrl:]<>\061C\200B\200E\200F\202A-\202E\2060-\206F\FEFF]'
  and (
    char_length(letter)=1
    or letter ~ U&'^.[\0300-\036F\0483-\0489\0591-\05BD\05BF-\05C7\0610-\061A\064B-\065F\0670\06D6-\06ED\0900-\0903\093A-\094F\0951-\0957\0962-\0963\1AB0-\1AFF\1DC0-\1DFF\20D0-\20FF\FE00-\FE0F\FE20-\FE2F\+01F3FB-\+01F3FF]+$'
    or letter ~ U&'^[\+01F1E6-\+01F1FF]{2}$'
    or letter ~ U&'^[\+01F000-\+01FAFF\2600-\27BF\FE0F\+01F3FB-\+01F3FF]+(\200D[\+01F000-\+01FAFF\2600-\27BF\FE0F\+01F3FB-\+01F3FF]+)+$'
  )
 )
));
alter table public.project_icons enable row level security;
revoke all on public.project_icons from public,anon,authenticated;
grant select,insert,update,delete on public.project_icons to authenticated;
create policy project_icons_member_read on public.project_icons for select to authenticated using ((select private.can_read(project_id)));
create policy project_icons_owner_create on public.project_icons for insert to authenticated with check ((select private.is_owner(project_id)));
create policy project_icons_owner_update on public.project_icons for update to authenticated using ((select private.is_owner(project_id))) with check ((select private.is_owner(project_id)));
create policy project_icons_owner_reset on public.project_icons for delete to authenticated using ((select private.is_owner(project_id)));

create function private.project_public_icon(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'frame',frame,'accent',accent,'fill',fill,'symbol',symbol,'letter',letter)
 from public.project_icons where project_id=p_project
$$;
revoke all on function private.project_public_icon(bigint) from public,anon,authenticated,service_role;

-- The public copy. It is taken when the owner publishes or approves the page again, and removed when the page is hidden.
alter table private.project_publications add column icon jsonb;
create function private.set_published_project_icon() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.published then new.icon:=null;
 elsif tg_op='INSERT' or not old.published or new.consented_at is distinct from old.consented_at then
  new.icon:=private.project_public_icon(new.project_id);
 end if;
 return new;
end $$;
revoke all on function private.set_published_project_icon() from public,anon,authenticated,service_role;
create trigger a_set_published_project_icon before insert or update on private.project_publications
 for each row execute function private.set_published_project_icon();

-- A change to a published project's icon reaches its page at once, under the rules of sync_public_project_identity.
create function private.sync_public_project_icon() returns trigger language plpgsql security definer set search_path='' as $$
declare pid bigint; owner uuid; actual jsonb; oldrow private.project_publications%rowtype;
begin
 if tg_op='UPDATE' and old.project_id is distinct from new.project_id then raise exception 'Project icon cannot be reassigned' using errcode='22023';end if;
 pid:=case when tg_op='DELETE' then old.project_id else new.project_id end;
 select owner_id into owner from public.projects where id=pid;
 if not found or auth.uid() is null or current_setting('role',true) is distinct from 'authenticated'
  or not private.project_publication_enabled() then return null;end if;
 select * into oldrow from private.project_publications where project_id=pid for update;
 if not found or not oldrow.published or oldrow.consented_by is distinct from owner or oldrow.consented_at is null then return null;end if;
 if not private.community_actor_allowed() or not private.is_owner(pid) then
  raise exception 'Public identity requires verified project edit access' using errcode='42501';
 end if;
 actual:=private.project_public_icon(pid);
 if oldrow.icon is not distinct from actual then return null;end if;
 update private.project_publications set icon=actual,revision=revision+1 where project_id=pid;
 -- A new revision clears the approved scope. Put back exactly what was approved, never a new count.
 update private.project_publications set scope_keys=oldrow.scope_keys,scope_snapshot=oldrow.scope_snapshot where project_id=pid;
 return null;
end $$;
revoke all on function private.sync_public_project_icon() from public,anon,authenticated,service_role;
create trigger sync_public_project_icon after insert or update or delete on public.project_icons
 for each row execute function private.sync_public_project_icon();

-- For a public icon left behind while publishing was paused: the owner reviews both and approves the change.
create function public.set_my_project_public_icon(p_project bigint,p_revision bigint,p_previous jsonb,p_icon jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); oldrow private.project_publications%rowtype; actual jsonb;
begin
 if caller is null or p_revision is null or p_revision<0 or not private.project_publication_enabled()
  or not private.community_actor_allowed() then return false;end if;
 perform 1 from public.projects where id=p_project and owner_id=caller for update;
 if not found or not private.is_owner(p_project) then return false;end if;
 perform 1 from public.project_icons where project_id=p_project for share;
 actual:=private.project_public_icon(p_project);
 select * into oldrow from private.project_publications where project_id=p_project for update;
 if not found or not oldrow.published or oldrow.consented_by is distinct from caller
  or oldrow.consented_at is null or oldrow.revision<>p_revision
  or oldrow.icon is distinct from p_previous or actual is distinct from p_icon
  or oldrow.icon is not distinct from actual then return false;end if;
 update private.project_publications set icon=actual,revision=revision+1 where project_id=p_project;
 update private.project_publications set scope_keys=oldrow.scope_keys,scope_snapshot=oldrow.scope_snapshot where project_id=p_project;
 return true;
end $$;
revoke all on function public.set_my_project_public_icon(bigint,bigint,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_public_icon(bigint,bigint,jsonb,jsonb) to authenticated;

-- The same functions as before with the new icon added, for the same viewers.
CREATE OR REPLACE FUNCTION public.my_project_publication(p_project bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('enabled',private.project_publication_enabled(),
  'identity_auto_sync',true,'icon_refresh_ready',true,'published',coalesce(s.published,false),'public_id',case when private.project_publication_enabled() then s.public_id end,
  'revision',coalesce(s.revision,0),'current_title',p.title,'current_about',p.description,'current_badge',private.project_public_badge(p.id),
  'current_icon',private.project_public_icon(p.id),
  'published_icon',case when s.published then s.icon end,'current_start_date',(p.created_at at time zone 'UTC')::date,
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
$function$;
CREATE OR REPLACE FUNCTION public.read_published_project(p_public_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('public_id',s.public_id,'title',s.title,'about',s.about,'badge',s.badge,'icon',s.icon,
 'start_date',s.start_date,'collaborator_count',s.collaborator_count,'progress',s.progress,'show_public_works',s.show_public_works,
 'support_url',case when private.project_support_enabled() and l.configured_owner=p.owner_id and private.valid_project_support_url(l.url) then nullif(l.url,'') end,
 'scope_summary',case when private.project_public_scope_enabled() then s.scope_snapshot end)
 from private.project_publications s join public.projects p on p.id=s.project_id left join private.project_support_links l on l.project_id=p.id
 where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null and private.project_publication_enabled()
$function$;
commit;
