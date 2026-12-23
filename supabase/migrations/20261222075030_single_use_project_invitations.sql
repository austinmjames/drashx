-- #418 distinct bearer invitations. Default off; no recipient identity,
-- email or automatic membership. Tokens are HMAC-derived from a private
-- database key and random nonce, with a separate indexed digest.
begin;
alter table private.project_invitation_controls add column single_use_enabled boolean not null default false;

create table private.single_invite_key(
 singleton boolean primary key check(singleton) default true,
 secret bytea not null check(octet_length(secret)=32)
);
insert into private.single_invite_key(secret) values(decode(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),'hex'));
alter table private.single_invite_key enable row level security;
revoke all on private.single_invite_key from public,anon,authenticated,service_role;

create table private.single_use_project_invites(
 id bigint generated always as identity primary key,
 nonce uuid unique not null,
 token_digest bytea unique not null check(octet_length(token_digest)=32),
 project_id bigint not null references public.projects(id) on delete cascade,
 invited_by uuid not null references auth.users(id) on delete cascade,
 access_level text not null check(access_level in ('read_only','reply_only','full_editor','admin','custom')),
 permissions text[] not null default '{}' check(array_position(permissions,null) is null
  and cardinality(permissions)<=8 and permissions <@ array['add_commentary','edit_commentary','delete_commentary','add_replies','edit_replies','delete_replies','resolve_replies','edit_translation']::text[]
  and (access_level='custom' or permissions='{}')),
 access_revision bigint not null default 0 check(access_revision>=0),
 state text not null default 'pending' check(state in ('pending','claimed','revoked')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '14 days',
 claimed_by uuid references auth.users(id) on delete set null,
 claimed_at timestamptz,
 revoked_at timestamptz
);
create index single_invite_project on private.single_use_project_invites(project_id,created_at desc);
alter table private.single_use_project_invites enable row level security;
revoke all on private.single_use_project_invites from public,anon,authenticated,service_role;

-- RFC 2104 HMAC-SHA256, using PostgreSQL's built-in SHA-256 and the
-- 64-byte SHA-256 block/pads. No token strings are persisted. The separate
-- key is privileged data and must never be exposed, logged or rotated
-- without invalidating outstanding links. Verified against Node HMAC.
create function private.single_invite_token(p_nonce uuid) returns text
language plpgsql stable security definer set search_path=''
as $$ declare block bytea; inner_pad bytea; outer_pad bytea; begin
 select secret||decode(repeat('00',32),'hex') into block from private.single_invite_key where singleton;
 if block is null or p_nonce is null then return null;end if;
 inner_pad:=block;outer_pad:=block;
 for i in 0..63 loop
  inner_pad:=set_byte(inner_pad,i,get_byte(block,i)#54);
  outer_pad:=set_byte(outer_pad,i,get_byte(block,i)#92);
 end loop;
 return encode(sha256(outer_pad||sha256(inner_pad||convert_to('drashx:single-invite:v1:'||p_nonce::text,'UTF8'))),'hex');
end $$;
revoke all on function private.single_invite_token(uuid) from public,anon,authenticated,service_role;

create function public.single_use_invite_capability() returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and private.project_invitation_enabled()
 and coalesce((select single_use_enabled from private.project_invitation_controls where singleton),false) $$;
revoke all on function public.single_use_invite_capability() from public,anon,authenticated,service_role;
grant execute on function public.single_use_invite_capability() to authenticated;

create function public.create_single_use_project_invite(p_project bigint,p_access text,p_permissions text[]) returns boolean
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); random_nonce uuid; raw_token text; begin
 if caller is null or not public.single_use_invite_capability() or not private.invitation_confirmed_account(caller)
 or not public.has_current_legal_acceptance(caller) or not private.valid_invite_access(p_access,p_permissions) then return false;end if;
 perform private.consume_invitation_attempt(caller);
 if not private.lock_invitation_project(p_project,caller) then return false;end if;
 if (select count(*) from private.single_use_project_invites where project_id=p_project and state='pending' and expires_at>now())>=10 then
  raise exception 'Active single-use invitation limit reached' using errcode='54000';
 end if;
 random_nonce:=gen_random_uuid(); raw_token:=private.single_invite_token(random_nonce);
 if raw_token is null then return false;end if;
 insert into private.single_use_project_invites(nonce,token_digest,project_id,invited_by,access_level,permissions)
 values(random_nonce,sha256(convert_to(raw_token,'UTF8')),p_project,caller,p_access,p_permissions);
 return true;
end $$;
revoke all on function public.create_single_use_project_invite(bigint,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.create_single_use_project_invite(bigint,text,text[]) to authenticated;

-- Only the current owner may copy a still-live bearer link. Terminal and
-- expired rows carry no token or recipient private data.
create function public.my_single_use_project_invites(p_project bigint)
returns table(id bigint,access_level text,permissions text[],expires_at timestamptz,state text,access_revision bigint,token text)
language sql stable security definer set search_path=''
as $$ select i.id,i.access_level,i.permissions,i.expires_at,
 case when i.state='pending' and i.expires_at<=now() then 'expired' else i.state end,i.access_revision,
 case when i.state='pending' and i.expires_at>now() and i.invited_by=auth.uid() then private.single_invite_token(i.nonce) else null end
 from private.single_use_project_invites i
 where i.project_id=p_project and auth.uid() is not null and private.is_owner(p_project)
 order by i.created_at desc,i.id desc limit 100 $$;
revoke all on function public.my_single_use_project_invites(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_single_use_project_invites(bigint) to authenticated;

create function public.revoke_single_use_project_invite(p_project bigint,p_invite bigint) returns boolean
language plpgsql security definer set search_path=''
as $$ begin
 if not private.lock_invitation_project(p_project,auth.uid()) then return false;end if;
 update private.single_use_project_invites set state='revoked',revoked_at=now() where id=p_invite and project_id=p_project
 and state='pending' and expires_at>now();
 return found;
end $$;
revoke all on function public.revoke_single_use_project_invite(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.revoke_single_use_project_invite(bigint,bigint) to authenticated;

-- Only a confirmed, legally current signed-in nonmember can read a live
-- invitation. No token, project ID, member list, contents or email included.
create function public.preview_single_use_project_invite(p_token text) returns jsonb
language sql stable security definer set search_path=''
as $$ select jsonb_build_object('project_title',p.title,'access_level',i.access_level,'permissions',i.permissions,
 'expires_at',i.expires_at,'access_revision',i.access_revision,'inviter_username','@'||n.handle)
 from private.single_use_project_invites i join public.projects p on p.id=i.project_id and p.owner_id=i.invited_by
 join private.usernames n on n.user_id=i.invited_by
 where p_token ~ '^[a-f0-9]{64}$' and i.token_digest=sha256(convert_to(p_token,'UTF8'))
 and auth.uid() is not null and private.invitation_confirmed_account(auth.uid()) and public.has_current_legal_acceptance(auth.uid())
 and i.state='pending' and i.expires_at>now() and not private.interaction_blocked(i.invited_by)
 and exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=i.invited_by and m.role='owner')
 and not exists(select 1 from public.project_members m where m.project_id=i.project_id and m.user_id=auth.uid()) $$;
revoke all on function public.preview_single_use_project_invite(text) from public,anon,authenticated,service_role;
grant execute on function public.preview_single_use_project_invite(text) to authenticated;

-- Redemption uses the same project, pair and row lock order as #229/#234.
-- The row changes to claimed only after a new membership was inserted.
-- A current member, stale revision, expired/revoked link, or replay cannot
-- consume it. Two competing transactions cannot both claim it.
create function public.redeem_single_use_project_invite(p_token text,p_expected_revision bigint) returns text
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); i private.single_use_project_invites%rowtype; pid bigint; sender uuid; answer text; begin
 if caller is null or not private.invitation_confirmed_account(caller) or not public.has_current_legal_acceptance(caller)
 or p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_expected_revision is null or p_expected_revision<0 then return null;end if;
 select project_id,invited_by into pid,sender from private.single_use_project_invites where token_digest=sha256(convert_to(p_token,'UTF8'));
 if pid is null or not private.lock_invitation_project(pid,sender) then return null;end if;
 perform private.lock_relationship_pair(caller,sender);
 if private.interaction_blocked(sender) or exists(select 1 from public.project_members where project_id=pid and user_id=caller) then return null;end if;
 select * into i from private.single_use_project_invites where token_digest=sha256(convert_to(p_token,'UTF8')) and project_id=pid and invited_by=sender
 and state='pending' and expires_at>now() for update;
 if not found or i.access_revision<>p_expected_revision then return null;end if;
 insert into public.project_members(project_id,user_id,role,access_level,permissions)
 values(pid,caller,private.invitation_rank_role(i.access_level),i.access_level,i.permissions) on conflict do nothing;
 if not found then return null;end if;
 update private.single_use_project_invites set state='claimed',claimed_by=caller,claimed_at=now() where id=i.id;
 select slug into answer from public.projects where id=pid;
 return answer;
end $$;
revoke all on function public.redeem_single_use_project_invite(text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.redeem_single_use_project_invite(text,bigint) to authenticated;

-- Extend the same #234 edit action and revision without changing identity
-- links, secret, recipient binding, or existing email/username paths.
create or replace function public.change_pending_project_invite_access(p_project bigint,p_kind text,p_invite bigint,p_expected_revision bigint,p_access text,p_permissions text[]) returns boolean
language plpgsql security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); u private.direct_project_invites%rowtype; e public.project_invites%rowtype; one private.single_use_project_invites%rowtype; begin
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
 elsif p_kind='single' then
  select * into one from private.single_use_project_invites where id=p_invite and project_id=p_project and invited_by=caller
   and state='pending' and expires_at>now() for update;
  if not found or one.access_revision<>p_expected_revision then return false;end if;
  if one.access_level=p_access and one.permissions=p_permissions then return true;end if;
  update private.single_use_project_invites set access_level=p_access,permissions=p_permissions,access_revision=access_revision+1 where id=one.id;
  return true;
 end if;
 return false;
end $$;
revoke all on function public.change_pending_project_invite_access(bigint,text,bigint,bigint,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.change_pending_project_invite_access(bigint,text,bigint,bigint,text,text[]) to authenticated;

commit;
