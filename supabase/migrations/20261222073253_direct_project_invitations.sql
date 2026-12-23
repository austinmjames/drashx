-- #229 explicit, identity-bound invitations. Legacy email links and
-- auto-acceptance remain compatible; newer email links require consent.
begin;
create table private.project_invitation_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 email_delivery_enabled boolean not null default false
);
insert into private.project_invitation_controls default values;
alter table private.project_invitation_controls enable row level security;
revoke all on private.project_invitation_controls from public,anon,authenticated,service_role;

alter table public.project_invites add column requires_confirmation boolean not null default false,
 add column declined_at timestamptz;
drop index public.project_invites_open_email_idx;
create unique index project_invites_open_email_idx on public.project_invites(project_id,email)
 where accepted_at is null and declined_at is null;

-- Request rows retain the typed label for both eligible and ineligible
-- usernames. No owner-facing result or list reveals recipient IDs or
-- whether a private username resolved. Only the actual recipient can act.
create table private.direct_project_invites(
 id bigint generated always as identity primary key,
 project_id bigint not null references public.projects(id) on delete cascade,
 invited_by uuid not null references auth.users(id) on delete cascade,
 requested_username text not null check(requested_username ~ '^[a-z][a-z0-9-]{2,29}$'),
 recipient_id uuid references auth.users(id) on delete set null,
 access_level text not null check(access_level in ('read_only','reply_only','full_editor','admin','custom')),
 permissions text[] not null default '{}' check(array_position(permissions,null) is null
  and cardinality(permissions)<=8 and permissions <@ array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
  and (access_level='custom' or permissions='{}')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '14 days',
 state text not null default 'pending' check(state in ('pending','accepted','declined','revoked','expired')),
 responded_at timestamptz,
 check(recipient_id is null or recipient_id<>invited_by)
);
create unique index direct_invite_open_label on private.direct_project_invites(project_id,requested_username) where state='pending';
create unique index direct_invite_open_recipient on private.direct_project_invites(project_id,recipient_id) where state='pending' and recipient_id is not null;
create index direct_invite_inbox on private.direct_project_invites(recipient_id,expires_at) where state='pending';
create index direct_invite_outbox on private.direct_project_invites(project_id,created_at desc);
alter table private.direct_project_invites enable row level security;
revoke all on private.direct_project_invites from public,anon,authenticated,service_role;

-- Abuse quotas count syntactically valid requests even if they can't
-- resolve an account. Not collaborator/seat caps (existing projects are
-- uncapped until a separately approved paid entitlement policy).
create table private.project_invite_attempts(
 id bigint generated always as identity primary key,
 sender_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create index project_invite_attempts_sender on private.project_invite_attempts(sender_id,created_at desc);
alter table private.project_invite_attempts enable row level security;
revoke all on private.project_invite_attempts from public,anon,authenticated,service_role;
create table private.project_invite_email_attempts(
 id uuid primary key default gen_random_uuid(),
 -- Keep spent quota when links are revoked or accounts removed.
 invite_id bigint not null,
 sender_id uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index invite_email_attempt_sender on private.project_invite_email_attempts(sender_id,created_at desc);
create index invite_email_attempt_created on private.project_invite_email_attempts(created_at desc);
create index invite_email_attempt_invite on private.project_invite_email_attempts(invite_id,created_at desc);
alter table private.project_invite_email_attempts enable row level security;
revoke all on private.project_invite_email_attempts from public,anon,authenticated,service_role;

create function private.project_invitation_enabled() returns boolean language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.project_invitation_controls where singleton),false) $$;
revoke all on function private.project_invitation_enabled() from public,anon,authenticated,service_role;
create function public.project_invitation_capability() returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and private.project_invitation_enabled() $$;
revoke all on function public.project_invitation_capability() from public,anon,authenticated,service_role;
grant execute on function public.project_invitation_capability() to authenticated;

create function private.valid_invite_access(p_access text,p_permissions text[]) returns boolean language sql immutable set search_path=''
as $$ select coalesce(p_access in ('read_only','reply_only','full_editor','admin','custom') and p_permissions is not null
 and array_position(p_permissions,null) is null and cardinality(p_permissions)<=8
 and cardinality(p_permissions)=(select count(distinct v) from unnest(p_permissions) v)
 and p_permissions <@ array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
 and (p_access='custom' or p_permissions='{}'),false) $$;
revoke all on function private.valid_invite_access(text,text[]) from public,anon,authenticated,service_role;
create function private.invitation_confirmed_account(p_user uuid) returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from auth.users u where u.id=p_user and (
 nullif(to_jsonb(u)->>'email_confirmed_at','') is not null or nullif(to_jsonb(u)->>'phone_confirmed_at','') is not null)
 and nullif(to_jsonb(u)->>'deleted_at','') is null
 and coalesce(nullif(to_jsonb(u)->>'banned_until','')::timestamptz,'-infinity'::timestamptz)<=now()) $$;
revoke all on function private.invitation_confirmed_account(uuid) from public,anon,authenticated,service_role;
create function private.invitation_verified_email(p_user uuid) returns text language sql stable security definer set search_path=''
as $$ select lower(to_jsonb(u)->>'email') from auth.users u where u.id=p_user and nullif(to_jsonb(u)->>'email_confirmed_at','') is not null and private.invitation_confirmed_account(p_user) $$;
revoke all on function private.invitation_verified_email(uuid) from public,anon,authenticated,service_role;
create function private.invitation_rank_role(p_access text) returns text language sql immutable set search_path=''
as $$ select case when p_access='full_editor' then 'editor' else 'viewer' end $$;
revoke all on function private.invitation_rank_role(text) from public,anon,authenticated,service_role;

-- Shared lock order: per-sender attempt quota, per-project row, then invite.
-- Acceptance and revocation lock project first; concurrent membership
-- writes are covered by project_members' composite uniqueness.
create function private.consume_invitation_attempt(p_sender uuid) returns void language plpgsql security definer set search_path=''
as $$ begin
 perform pg_advisory_xact_lock(hashtextextended('drashx-invite-request:'||p_sender::text,0));
 delete from private.project_invite_attempts where sender_id=p_sender and created_at<now()-interval '2 days';
 if (select count(*) from private.project_invite_attempts where sender_id=p_sender and created_at>now()-interval '1 day')>=30 then
  raise exception 'Invitation request limit reached' using errcode='54000';
 end if;
 insert into private.project_invite_attempts(sender_id) values(p_sender);
end $$;
revoke all on function private.consume_invitation_attempt(uuid) from public,anon,authenticated,service_role;
create function private.lock_invitation_project(p_project bigint,p_owner uuid) returns boolean language plpgsql security definer set search_path=''
as $$ begin
 perform 1 from public.projects where id=p_project and owner_id=p_owner for no key update;
 return found and exists(select 1 from public.project_members where project_id=p_project and user_id=p_owner and role='owner');
end $$;
revoke all on function private.lock_invitation_project(bigint,uuid) from public,anon,authenticated,service_role;

create function public.request_username_project_invite(p_project bigint,p_username text,p_access text,p_permissions text[]) returns boolean
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; normalized text:=lower(ltrim(p_username,'@')); begin
 if caller is null or not private.project_invitation_enabled() or not private.invitation_confirmed_account(caller)
  or not public.has_current_legal_acceptance(caller) or not private.valid_invite_access(p_access,p_permissions)
  or p_username is null or p_username !~ '^@?[a-zA-Z][a-zA-Z0-9-]{2,29}$' then
  raise exception 'Invitation unavailable' using errcode='42501';
 end if;
 perform private.consume_invitation_attempt(caller);
 if not private.lock_invitation_project(p_project,caller) then raise exception 'Invitation unavailable' using errcode='42501';end if;
 update private.direct_project_invites set state='expired' where project_id=p_project and state='pending' and expires_at<=now();
 if exists(select 1 from private.direct_project_invites where project_id=p_project and requested_username=normalized and state='pending') then return true;end if;
 select user_id into target from private.usernames where handle=normalized;
 if target is not null then perform pg_advisory_xact_lock(hashtextextended('drashx-invite-receiver:'||target::text,0));end if;
 if target=caller or not private.invitation_confirmed_account(target) or private.interaction_blocked(target)
 or exists(select 1 from public.project_members where project_id=p_project and user_id=target)
 or exists(select 1 from private.direct_project_invites where project_id=p_project and recipient_id=target and state='pending')
 or (select count(*) from private.direct_project_invites where recipient_id=target and created_at>now()-interval '1 day')>=20 then target:=null;end if;
 insert into private.direct_project_invites(project_id,invited_by,requested_username,recipient_id,access_level,permissions)
 values(p_project,caller,normalized,target,p_access,p_permissions);
 return true;
end $$;
revoke all on function public.request_username_project_invite(bigint,text,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.request_username_project_invite(bigint,text,text,text[]) to authenticated;

create function public.create_email_project_invite(p_project bigint,p_email text,p_access text,p_permissions text[]) returns bigint
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); normalized text:=lower(p_email); existing bigint; begin
 if caller is null or not private.project_invitation_enabled() or not private.invitation_confirmed_account(caller)
 or not public.has_current_legal_acceptance(caller) or not private.valid_invite_access(p_access,p_permissions)
 or p_email is null or length(p_email)>254
 or p_email !~* '^[a-z0-9.!#$%&''*+/=?^_{}|~-]{1,64}@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
 or split_part(p_email,'@',1) ~ '(^\.|\.$|\.\.)' or p_email ~ '[[:cntrl:]]' then raise exception 'Invitation unavailable' using errcode='42501';end if;
 perform private.consume_invitation_attempt(caller);
 if not private.lock_invitation_project(p_project,caller) then raise exception 'Invitation unavailable' using errcode='42501';end if;
 -- Existing valid links are never modified, even when their chosen role
 -- differs from the requested role (the owner may revoke and recreate).
 delete from public.project_invites where project_id=p_project and email=normalized and accepted_at is null and declined_at is null and expires_at<=now();
 select id into existing from public.project_invites where project_id=p_project and email=normalized and accepted_at is null and declined_at is null;
 if found then return existing;end if;
 insert into public.project_invites(project_id,email,invited_by,role,access_level,permissions,requires_confirmation)
 values(p_project,normalized,caller,private.invitation_rank_role(p_access),p_access,p_permissions,true) returning id into existing;
 return existing;
end $$;
revoke all on function public.create_email_project_invite(bigint,text,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.create_email_project_invite(bigint,text,text,text[]) to authenticated;

create function public.my_project_invite_outbox(p_project bigint) returns table(id bigint,requested_username text,access_level text,expires_at timestamptz,state text)
language sql stable security definer set search_path=''
as $$ select i.id,i.requested_username,i.access_level,i.expires_at,
 case when i.state='pending' and i.expires_at<=now() then 'expired' else i.state end
 from private.direct_project_invites i where i.project_id=p_project and auth.uid() is not null and private.is_owner(p_project)
 order by i.created_at desc,i.id desc limit 100 $$;
revoke all on function public.my_project_invite_outbox(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_invite_outbox(bigint) to authenticated;
-- Server-classified email outbox, with copyable tokens only for pending
-- unexpired invitations. Do not serialize expired or declined tokens.
create function public.my_project_email_invites(p_project bigint) returns table(id bigint,email text,role text,access_level text,token text,expires_at timestamptz,state text)
language sql stable security definer set search_path=''
as $$ select i.id,i.email,i.role,i.access_level,
 case when i.declined_at is null and i.expires_at>now() then i.token else null end,
 i.expires_at,case when i.declined_at is not null then 'declined' when i.expires_at<=now() then 'expired' else 'pending' end
 from public.project_invites i where i.project_id=p_project and i.accepted_at is null
 and auth.uid() is not null and private.is_owner(p_project)
 order by i.created_at desc,i.id desc limit 100 $$;
revoke all on function public.my_project_email_invites(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_email_invites(bigint) to authenticated;

create function public.revoke_username_project_invite(p_project bigint,p_invite bigint) returns boolean
language plpgsql security definer set search_path=''
as $$ begin
 if not private.lock_invitation_project(p_project,auth.uid()) then return false;end if;
 update private.direct_project_invites set state='revoked',responded_at=now() where id=p_invite and project_id=p_project and state='pending' and expires_at>now();
 return found;
end $$;
revoke all on function public.revoke_username_project_invite(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.revoke_username_project_invite(bigint,bigint) to authenticated;

-- Inbound records contain only the title, role and owner's canonical
-- collaboration username already offered to this exact verified account.
create function private.inbound_project_invitations() returns table(kind text,id bigint,project_title text,access_level text,permissions text[],inviter_username text,expires_at timestamptz,created_at timestamptz)
language sql stable security definer set search_path=''
as $$
  select 'username'::text,i.id,p.title,i.access_level,i.permissions,'@'||n.handle,i.expires_at,i.created_at
  from private.direct_project_invites i join public.projects p on p.id=i.project_id and p.owner_id=i.invited_by
  join private.usernames n on n.user_id=i.invited_by
  where i.recipient_id=auth.uid() and private.invitation_confirmed_account(auth.uid()) and i.state='pending' and i.expires_at>now()
  and not private.interaction_blocked(i.invited_by) and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')
  and not exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=auth.uid())
  union all
  select 'email'::text,i.id,p.title,coalesce(i.access_level,case when i.role='editor' then 'full_editor' else 'read_only' end),i.permissions,'@'||n.handle,i.expires_at,i.created_at
  from public.project_invites i join public.projects p on p.id=i.project_id and p.owner_id=i.invited_by
  join private.usernames n on n.user_id=i.invited_by
  where i.requires_confirmation and i.email=private.invitation_verified_email(auth.uid()) and i.accepted_at is null and i.declined_at is null and i.expires_at>now()
  and not private.interaction_blocked(i.invited_by) and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')
  and not exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=auth.uid())
$$;
revoke all on function private.inbound_project_invitations() from public,anon,authenticated,service_role;
create function public.my_project_invitations() returns table(kind text,id bigint,project_title text,access_level text,permissions text[],inviter_username text,expires_at timestamptz)
language sql stable security definer set search_path=''
as $$ select kind,id,project_title,access_level,permissions,inviter_username,expires_at from private.inbound_project_invitations() order by created_at desc,kind,id desc limit 100 $$;
revoke all on function public.my_project_invitations() from public,anon,authenticated,service_role;
grant execute on function public.my_project_invitations() to authenticated;
create function public.my_project_invitation_count() returns integer language sql stable security definer set search_path=''
as $$ select count(*)::int from private.inbound_project_invitations() $$;
revoke all on function public.my_project_invitation_count() from public,anon,authenticated,service_role;
grant execute on function public.my_project_invitation_count() to authenticated;

-- A matching account may inspect a new email link without accepting it.
-- A legacy token can still use the legacy path, but no token/account
-- details are returned to an unrelated account.
create function public.project_invite_link_state(p_token text) returns jsonb language sql stable security definer set search_path=''
as $$ select jsonb_build_object('requires_confirmation',i.requires_confirmation,'id',i.id,'project_title',p.title,
 'access_level',coalesce(i.access_level,case when i.role='editor' then 'full_editor' else 'read_only' end),'permissions',i.permissions,'expires_at',i.expires_at)
 from public.project_invites i join public.projects p on p.id=i.project_id
 where i.token=p_token and auth.uid() is not null and i.accepted_at is null and i.declined_at is null and i.expires_at>now()
 and not private.interaction_blocked(i.invited_by)
 and ((not i.requires_confirmation and i.email=lower(coalesce(auth.jwt()->>'email','')))
   or (i.requires_confirmation and i.email=private.invitation_verified_email(auth.uid()) and p.owner_id=i.invited_by
       and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')))
 $$;
revoke all on function public.project_invite_link_state(text) from public,anon,authenticated,service_role;
grant execute on function public.project_invite_link_state(text) to authenticated;

create function public.respond_project_invitation(p_kind text,p_id bigint,p_accept boolean) returns text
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
  if not found then return null;end if;
  if p_accept then
   insert into public.project_members(project_id,user_id,role,access_level,permissions)
    values(project,caller,private.invitation_rank_role(u.access_level),u.access_level,u.permissions) on conflict do nothing;
   if not found then return null;end if;
  end if;
  update private.direct_project_invites set state=case when p_accept then 'accepted' else 'declined' end,responded_at=now() where id=p_id;
 else
  select * into e from public.project_invites where id=p_id and project_id=project and invited_by=sender and requires_confirmation
   and email=private.invitation_verified_email(caller) and accepted_at is null and declined_at is null and expires_at>now() for update;
  if not found then return null;end if;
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
revoke all on function public.respond_project_invitation(text,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.respond_project_invitation(text,bigint,boolean) to authenticated;

-- Delivery reservation: no API token is stored in SQL or sent to browser.
-- Owner-only, confirmed, current project, valid pending link, private
-- block checks and conservative owner/site quotas. The app transport has
-- its own off switch. No automatic retry, so uncertainty costs quota.
create function public.reserve_project_invitation_email(p_project bigint,p_invite bigint) returns jsonb
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); i public.project_invites%rowtype; attempt uuid; target uuid; begin
 if caller is null or not private.project_invitation_enabled() or not private.invitation_confirmed_account(caller)
 or not public.has_current_legal_acceptance(caller) or not coalesce((select email_delivery_enabled from private.project_invitation_controls where singleton),false) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx-invite-mail-global',0));
 delete from private.project_invite_email_attempts where created_at<now()-interval '31 days';
 if not private.lock_invitation_project(p_project,caller) then return null;end if;
 select * into i from public.project_invites where id=p_invite and project_id=p_project and invited_by=caller and accepted_at is null and declined_at is null and expires_at>now() for update;
 if not found then return null;end if;
 select u.id into target from auth.users u where lower(to_jsonb(u)->>'email')=i.email and nullif(to_jsonb(u)->>'email_confirmed_at','') is not null limit 1;
 if target is not null and target<>caller then perform private.lock_relationship_pair(caller,target);end if;
 if target=caller or (target is not null and not private.invitation_confirmed_account(target)) or private.interaction_blocked(target) or exists(select 1 from public.project_members where project_id=p_project and user_id=target) then return null;end if;
 if (select count(*) from private.project_invite_email_attempts where created_at>now()-interval '1 day')>=25
 or (select count(*) from private.project_invite_email_attempts where created_at>now()-interval '30 days')>=500
 or (select count(*) from private.project_invite_email_attempts where sender_id=caller and created_at>now()-interval '1 day')>=5
 or (select count(*) from private.project_invite_email_attempts where invite_id=p_invite)>=3
 or exists(select 1 from private.project_invite_email_attempts where invite_id=p_invite and created_at>now()-interval '1 hour') then return null;end if;
 insert into private.project_invite_email_attempts(invite_id,sender_id) values(p_invite,caller) returning id into attempt;
 return jsonb_build_object('attempt',attempt,'email',i.email,'token',i.token);
end $$;
revoke all on function public.reserve_project_invitation_email(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.reserve_project_invitation_email(bigint,bigint) to authenticated;

-- Newly activated invitations must go through the reviewed RPCs, not
-- owner-side direct inserts. Keep rollback compatibility while off.
drop policy project_invites_insert on public.project_invites;
create policy project_invites_insert on public.project_invites for insert to authenticated with check (
 (select private.is_owner(project_id)) and invited_by=(select auth.uid())
 and not requires_confirmation and declined_at is null and accepted_at is null
 and not public.project_invitation_capability()
);
drop policy project_invites_delete on public.project_invites;
create policy project_invites_delete on public.project_invites for delete to authenticated using (
 (select private.is_owner(project_id)) and (not requires_confirmation or (accepted_at is null and declined_at is null))
);
drop policy project_members_insert on public.project_members;
create policy project_members_insert on public.project_members for insert to authenticated with check (
 (select private.is_owner(project_id)) and not public.project_invitation_capability()
);
create function private.my_verified_invite_email() returns text language sql stable security definer set search_path=''
as $$ select private.invitation_verified_email(auth.uid()) $$;
revoke all on function private.my_verified_invite_email() from public,anon,authenticated,service_role;
grant execute on function private.my_verified_invite_email() to authenticated;
drop policy project_invites_select on public.project_invites;
create policy project_invites_select on public.project_invites for select to authenticated using (
 (select private.is_owner(project_id)) or
 (not private.interaction_blocked(invited_by) and
  ((not requires_confirmation and email=lower(coalesce((select auth.jwt())->>'email','')))
  or (requires_confirmation and email=private.my_verified_invite_email())))
);

-- Legacy acceptance paths cannot consume new confirmation-required links.
-- Copy the reviewed legacy implementation unchanged except the new guards.
create or replace function public.accept_project_invite(p_token text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.project_invites%rowtype;
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  if p_token is null or char_length(p_token) < 16 then
    raise exception 'invite not found';
  end if;

  select * into inv
  from public.project_invites
  where token = p_token
  for update;

  if not found then
    raise exception 'invite not found';
  end if;
  if inv.requires_confirmation then
    if inv.accepted_at is not null or inv.declined_at is not null or inv.expires_at<=now()
      or private.invitation_verified_email(caller) is distinct from inv.email
      or private.interaction_blocked(inv.invited_by) then
      raise exception 'invite not found';
    end if;
    raise exception 'explicit invitation response required';
  end if;
  if inv.declined_at is not null then raise exception 'invite not found'; end if;
  if inv.accepted_at is not null then
    raise exception 'invite already accepted';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;
  if caller_email = '' or caller_email <> inv.email then
    raise exception 'invite email does not match this account';
  end if;
  if private.interaction_blocked(inv.invited_by) then
    raise exception 'invite not found';
  end if;
  if not public.has_current_legal_acceptance(caller) then
    raise exception 'legal acceptance required';
  end if;

  insert into public.project_members (project_id, user_id, role, access_level, permissions)
  values (inv.project_id, caller, inv.role, inv.access_level, inv.permissions)
  on conflict (project_id, user_id) do nothing;

  update public.project_invites
  set accepted_at = now()
  where id = inv.id
    and accepted_at is null;

  return inv.project_id;
end;
$$;
create or replace function public.accept_my_invites()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  caller_email text := lower(coalesce((select auth.jwt() ->> 'email'), ''));
  accepted integer := 0;
  inv public.project_invites%rowtype;
begin
  if caller is null or caller_email = '' then
    return 0;
  end if;
  if not public.has_current_legal_acceptance(caller) then
    return 0;
  end if;

  for inv in
    select *
    from public.project_invites
    where email = caller_email
      and not requires_confirmation
      and declined_at is null
      and accepted_at is null
      and expires_at >= now()
      and not private.interaction_blocked(invited_by)
    for update
  loop
    insert into public.project_members (project_id, user_id, role, access_level, permissions)
    values (inv.project_id, caller, inv.role, inv.access_level, inv.permissions)
    on conflict (project_id, user_id) do nothing;

    update public.project_invites
    set accepted_at = now()
    where id = inv.id
      and accepted_at is null;

    accepted := accepted + 1;
  end loop;

  return accepted;
end;
$$;

commit;
