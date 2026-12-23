-- #234 edit pending access without replacing the invitation.
-- Independent default-off capability. Existing roles and links remain.
begin;
alter table private.project_invitation_controls add column pending_access_enabled boolean not null default false;
alter table public.project_invites add column access_revision bigint not null default 0 check(access_revision>=0);
alter table private.direct_project_invites add column access_revision bigint not null default 0 check(access_revision>=0);

create function public.pending_invite_access_capability() returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and coalesce((select pending_access_enabled from private.project_invitation_controls where singleton),false) $$;
revoke all on function public.pending_invite_access_capability() from public,anon,authenticated,service_role;
grant execute on function public.pending_invite_access_capability() to authenticated;

-- The owner edit is revision-checked and shares the same project/row
-- locks as accept/revoke. No new link, email, expiry, sender, recipient,
-- invitation or membership. Stale edits never overwrite new permissions.
create function public.change_pending_project_invite_access(p_project bigint,p_kind text,p_invite bigint,p_expected_revision bigint,p_access text,p_permissions text[]) returns boolean
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); u private.direct_project_invites%rowtype; e public.project_invites%rowtype; begin
 if caller is null or not public.pending_invite_access_capability()
  or not private.invitation_confirmed_account(caller) or not public.has_current_legal_acceptance(caller)
  or not private.valid_invite_access(p_access,p_permissions) or p_expected_revision is null or p_expected_revision<0
  or not private.lock_invitation_project(p_project,caller) then return false;end if;
 if p_kind='username' then
  select * into u from private.direct_project_invites where id=p_invite and project_id=p_project
   and invited_by=caller and state='pending' and expires_at>now() for update;
  if not found or u.access_revision<>p_expected_revision then return false;end if;
  if u.access_level=p_access and u.permissions=p_permissions then return true;end if;
  update private.direct_project_invites set access_level=p_access,permissions=p_permissions,access_revision=access_revision+1 where id=u.id;
  return true;
 elsif p_kind='email' then
  select * into e from public.project_invites where id=p_invite and project_id=p_project
    and invited_by=caller and accepted_at is null and declined_at is null and expires_at>now() for update;
  if not found or e.access_revision<>p_expected_revision then return false;end if;
  if coalesce(e.access_level,case when e.role='editor' then 'full_editor' else 'read_only' end)=p_access and e.permissions=p_permissions then return true;end if;
  update public.project_invites set role=private.invitation_rank_role(p_access),access_level=p_access,permissions=p_permissions,access_revision=access_revision+1 where id=e.id;
  return true;
 end if;
 return false;
end $$;
revoke all on function public.change_pending_project_invite_access(bigint,text,bigint,bigint,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.change_pending_project_invite_access(bigint,text,bigint,bigint,text,text[]) to authenticated;

-- Extend the narrow owner projections with only selected permissions and
-- a revision. The existing data shape is preserved for older clients.
drop function public.my_project_invite_outbox(bigint);
drop function public.my_project_email_invites(bigint);
create function public.my_project_invite_outbox(p_project bigint) returns table(id bigint,requested_username text,access_level text,expires_at timestamptz,state text,permissions text[],access_revision bigint)
language sql stable security definer set search_path=''
as $$ select i.id,i.requested_username,i.access_level,i.expires_at,
 case when i.state='pending' and i.expires_at<=now() then 'expired' else i.state end,i.permissions,i.access_revision
 from private.direct_project_invites i where i.project_id=p_project and auth.uid() is not null and private.is_owner(p_project)
 order by i.created_at desc,i.id desc limit 100 $$;
revoke all on function public.my_project_invite_outbox(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_invite_outbox(bigint) to authenticated;
-- Server-classified email outbox, with copyable tokens only for pending
-- unexpired invitations. Do not serialize expired or declined tokens.
create function public.my_project_email_invites(p_project bigint) returns table(id bigint,email text,role text,access_level text,token text,expires_at timestamptz,state text,permissions text[],access_revision bigint)
language sql stable security definer set search_path=''
as $$ select i.id,i.email,i.role,i.access_level,
 case when i.declined_at is null and i.expires_at>now() then i.token else null end,
 i.expires_at,case when i.declined_at is not null then 'declined' when i.expires_at<=now() then 'expired' else 'pending' end,i.permissions,i.access_revision
 from public.project_invites i where i.project_id=p_project and i.accepted_at is null
 and auth.uid() is not null and private.is_owner(p_project)
 order by i.created_at desc,i.id desc limit 100 $$;
revoke all on function public.my_project_email_invites(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_email_invites(bigint) to authenticated;

-- Inbound snapshots carry the access revision the recipient has reviewed.
drop function public.my_project_invitations();
drop function public.my_project_invitation_count();
drop function private.inbound_project_invitations();
create function private.inbound_project_invitations() returns table(kind text,id bigint,project_title text,access_level text,permissions text[],inviter_username text,expires_at timestamptz,created_at timestamptz,access_revision bigint)
language sql stable security definer set search_path=''
as $$
  select 'username'::text,i.id,p.title,i.access_level,i.permissions,'@'||n.handle,i.expires_at,i.created_at,i.access_revision
  from private.direct_project_invites i join public.projects p on p.id=i.project_id and p.owner_id=i.invited_by
  join private.usernames n on n.user_id=i.invited_by
  where i.recipient_id=auth.uid() and private.invitation_confirmed_account(auth.uid()) and i.state='pending' and i.expires_at>now()
  and not private.interaction_blocked(i.invited_by) and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')
  and not exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=auth.uid())
  union all
  select 'email'::text,i.id,p.title,coalesce(i.access_level,case when i.role='editor' then 'full_editor' else 'read_only' end),i.permissions,'@'||n.handle,i.expires_at,i.created_at,i.access_revision
  from public.project_invites i join public.projects p on p.id=i.project_id and p.owner_id=i.invited_by
  join private.usernames n on n.user_id=i.invited_by
  where i.requires_confirmation and i.email=private.invitation_verified_email(auth.uid()) and i.accepted_at is null and i.declined_at is null and i.expires_at>now()
  and not private.interaction_blocked(i.invited_by) and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')
  and not exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=auth.uid())
$$;
revoke all on function private.inbound_project_invitations() from public,anon,authenticated,service_role;
create function public.my_project_invitations() returns table(kind text,id bigint,project_title text,access_level text,permissions text[],inviter_username text,expires_at timestamptz,access_revision bigint)
language sql stable security definer set search_path=''
as $$ select kind,id,project_title,access_level,permissions,inviter_username,expires_at,access_revision from private.inbound_project_invitations() order by created_at desc,kind,id desc limit 100 $$;
revoke all on function public.my_project_invitations() from public,anon,authenticated,service_role;
grant execute on function public.my_project_invitations() to authenticated;
create function public.my_project_invitation_count() returns integer language sql stable security definer set search_path=''
as $$ select count(*)::int from private.inbound_project_invitations() $$;
revoke all on function public.my_project_invitation_count() from public,anon,authenticated,service_role;
grant execute on function public.my_project_invitation_count() to authenticated;

create or replace function public.project_invite_link_state(p_token text) returns jsonb language sql stable security definer set search_path=''
as $$ select jsonb_build_object('requires_confirmation',i.requires_confirmation,'id',i.id,'project_title',p.title,
 'access_level',coalesce(i.access_level,case when i.role='editor' then 'full_editor' else 'read_only' end),'permissions',i.permissions,'expires_at',i.expires_at,'access_revision',i.access_revision)
 from public.project_invites i join public.projects p on p.id=i.project_id
 where i.token=p_token and auth.uid() is not null and i.accepted_at is null and i.declined_at is null and i.expires_at>now()
 and not private.interaction_blocked(i.invited_by)
 and ((not i.requires_confirmation and i.email=lower(coalesce(auth.jwt()->>'email','')))
   or (i.requires_confirmation and i.email=private.invitation_verified_email(auth.uid()) and p.owner_id=i.invited_by
       and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')))
 $$;
revoke all on function public.project_invite_link_state(text) from public,anon,authenticated,service_role;
grant execute on function public.project_invite_link_state(text) to authenticated;

-- Old callers (three parameters) can only accept the original revision
-- zero. Once access changes they must load the fresh invitation and review
-- its role; declining remains safe. The new defaulted signature is
-- backward compatible with previously unchanged invitations.
drop function public.respond_project_invitation(text,bigint,boolean);
create function public.respond_project_invitation(p_kind text,p_id bigint,p_accept boolean,p_expected_revision bigint default null) returns text
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); project bigint; sender uuid; u private.direct_project_invites%rowtype; e public.project_invites%rowtype; slug text; begin
 if caller is null or p_accept is null or not private.invitation_confirmed_account(caller) or not public.has_current_legal_acceptance(caller) then
  raise exception 'Invitation unavailable' using errcode='42501';
 end if;
 if p_kind='username' then
  select project_id,invited_by into project,sender from private.direct_project_invites where id=p_id and recipient_id=caller;
 elsif p_kind='email' then
  select project_id,invited_by into project,sender from public.project_invites where id=p_id and requires_confirmation and email=private.invitation_verified_email(caller);
 else return null;end if;
 if project is null or not private.lock_invitation_project(project,sender) then return null;end if;
 perform private.lock_relationship_pair(caller,sender);
 if private.interaction_blocked(sender) or exists(select 1 from public.project_members where project_id=project and user_id=caller) then return null;end if;
 if p_kind='username' then
  select * into u from private.direct_project_invites where id=p_id and project_id=project and recipient_id=caller and invited_by=sender and state='pending' and expires_at>now() for update;
  if not found or (p_accept and u.access_revision<>coalesce(p_expected_revision,0)) then return null;end if;
  if p_accept then
   insert into public.project_members(project_id,user_id,role,access_level,permissions)
    values(project,caller,private.invitation_rank_role(u.access_level),u.access_level,u.permissions) on conflict do nothing;
   if not found then return null;end if;
  end if;
  update private.direct_project_invites set state=case when p_accept then 'accepted' else 'declined' end,responded_at=now() where id=p_id;
 else
  select * into e from public.project_invites where id=p_id and project_id=project and invited_by=sender and requires_confirmation
   and email=private.invitation_verified_email(caller) and accepted_at is null and declined_at is null and expires_at>now() for update;
  if not found or (p_accept and e.access_revision<>coalesce(p_expected_revision,0)) then return null;end if;
  if p_accept then
   insert into public.project_members(project_id,user_id,role,access_level,permissions)
   values(project,caller,e.role,e.access_level,e.permissions) on conflict do nothing;
   if not found then return null;end if;
   update public.project_invites set accepted_at=now() where id=p_id;
  else update public.project_invites set declined_at=now() where id=p_id;end if;
 end if;
 if not p_accept then return '';end if;
 select p.slug into slug from public.projects p where p.id=project;
 return slug;
end $$;
revoke all on function public.respond_project_invitation(text,bigint,boolean,bigint) from public,anon,authenticated,service_role;
grant execute on function public.respond_project_invitation(text,bigint,boolean,bigint) to authenticated;

commit;
