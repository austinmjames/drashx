-- Single-use collaborator links stay separate from email-bound invites.
-- The raw token is stored only while the link is pending, then cleared.

alter table auth.users add column if not exists email_confirmed_at timestamptz;

alter table public.project_invites
  alter column email drop not null,
  alter column token drop not null,
  add column if not exists invite_kind text not null default 'email',
  add column if not exists token_hash text,
  add column if not exists revoked_at timestamptz,
  add column if not exists accepted_by uuid references auth.users (id) on delete set null;

alter table public.project_invites
  drop constraint if exists project_invites_email_lower,
  drop constraint if exists project_invites_email_shape,
  drop constraint if exists project_invites_kind_check,
  drop constraint if exists project_invites_link_token_check;

alter table public.project_invites
  add constraint project_invites_kind_check check (invite_kind in ('email', 'link')),
  add constraint project_invites_email_lower check (email is null or email = lower(email)),
  add constraint project_invites_email_shape check (
    email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  add constraint project_invites_link_token_check check (
    (
      invite_kind = 'email'
      and email is not null
      and token is not null
      and token_hash is null
      and revoked_at is null
    )
    or (
      invite_kind = 'link'
      and email is null
      and token_hash is not null
      and (
        (accepted_at is null and revoked_at is null and token is not null)
        or ((accepted_at is not null or revoked_at is not null) and token is null)
      )
    )
  );

create unique index if not exists project_invites_token_hash_idx
  on public.project_invites (token_hash)
  where token_hash is not null;

create table if not exists private.invite_link_attempts (
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);

create index if not exists invite_link_attempts_user_idx
  on private.invite_link_attempts (user_id, attempted_at desc);

revoke all on table private.invite_link_attempts from public, anon, authenticated;

create or replace function private.invite_token_hash(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create or replace function private.note_invite_link_attempt(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  insert into private.invite_link_attempts (user_id) values (p_user);
  select count(*) into recent
  from private.invite_link_attempts
  where user_id = p_user
    and attempted_at > now() - interval '15 minutes';
  if recent > 20 then
    raise exception 'invite rate limited';
  end if;
end;
$$;

create or replace function public.create_project_invite_link(
  p_project_id bigint,
  p_role text,
  p_access_level text default null,
  p_permissions text[] default '{}'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  raw_token text;
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  if not private.is_owner(p_project_id) then
    raise exception 'not allowed';
  end if;
  if p_role not in ('editor', 'viewer') then
    raise exception 'invite role is not allowed';
  end if;

  raw_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.project_invites (
    project_id, email, role, token, token_hash, invite_kind, invited_by, access_level, permissions
  ) values (
    p_project_id,
    null,
    p_role,
    raw_token,
    private.invite_token_hash(raw_token),
    'link',
    caller,
    p_access_level,
    coalesce(p_permissions, '{}')
  );

  return raw_token;
end;
$$;

create or replace function public.preview_project_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  inv public.project_invites%rowtype;
  project_title text;
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  perform private.note_invite_link_attempt(caller);
  if p_token is null or char_length(p_token) < 16 then
    raise exception 'invite not found';
  end if;

  select * into inv
  from public.project_invites
  where token_hash = private.invite_token_hash(p_token)
     or (invite_kind = 'email' and token = p_token);

  if not found then
    raise exception 'invite not found';
  end if;

  select title into project_title from public.projects where id = inv.project_id;

  return jsonb_build_object(
    'kind', inv.invite_kind,
    'projectTitle', project_title,
    'role', inv.role,
    'accessLevel', inv.access_level,
    'expiresAt', inv.expires_at,
    'accepted', inv.accepted_at is not null,
    'revoked', inv.revoked_at is not null,
    'expired', inv.expires_at < now()
  );
end;
$$;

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
  confirmed timestamptz;
  claimed integer;
begin
  if caller is null then
    raise exception 'sign in required';
  end if;
  if p_token is null or char_length(p_token) < 16 then
    raise exception 'invite not found';
  end if;

  select * into inv
  from public.project_invites
  where token_hash = private.invite_token_hash(p_token)
     or (invite_kind = 'email' and token = p_token)
  for update;

  if not found then
    raise exception 'invite not found';
  end if;

  if inv.invite_kind = 'link' then
    perform private.note_invite_link_attempt(caller);
  end if;

  if inv.revoked_at is not null then
    raise exception 'invite revoked';
  end if;
  if inv.accepted_at is not null then
    raise exception 'invite already accepted';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;

  if inv.invite_kind = 'email' then
    if caller_email = '' or caller_email <> inv.email then
      raise exception 'invite email does not match this account';
    end if;
  else
    select email_confirmed_at into confirmed from auth.users where id = caller;
    if confirmed is null then
      raise exception 'confirmed account required';
    end if;
    if exists (
      select 1 from public.project_members
      where project_id = inv.project_id and user_id = caller
    ) then
      raise exception 'already a project member';
    end if;
  end if;

  if not public.has_current_legal_acceptance(caller) then
    raise exception 'legal acceptance required';
  end if;

  insert into public.project_members (project_id, user_id, role, access_level, permissions)
  values (inv.project_id, caller, inv.role, inv.access_level, inv.permissions)
  on conflict (project_id, user_id) do nothing;

  if inv.invite_kind = 'link' then
    update public.project_invites
    set accepted_at = now(),
        accepted_by = caller,
        token = null
    where id = inv.id
      and accepted_at is null
      and revoked_at is null;
    get diagnostics claimed = row_count;
    if claimed <> 1 then
      raise exception 'invite already accepted';
    end if;
  else
    update public.project_invites
    set accepted_at = now()
    where id = inv.id
      and accepted_at is null;
  end if;

  return inv.project_id;
end;
$$;

create or replace function public.revoke_project_invite_link(p_invite_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.project_invites%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'sign in required';
  end if;

  select * into inv
  from public.project_invites
  where id = p_invite_id
  for update;

  if not found or inv.invite_kind <> 'link' or not private.is_owner(inv.project_id) then
    raise exception 'invite not found';
  end if;
  if inv.accepted_at is not null or inv.revoked_at is not null then
    raise exception 'invite not found';
  end if;

  update public.project_invites
  set revoked_at = now(), token = null
  where id = inv.id
    and accepted_at is null
    and revoked_at is null;
end;
$$;

revoke all on function private.invite_token_hash(text) from public, anon, authenticated;
revoke all on function private.note_invite_link_attempt(uuid) from public, anon, authenticated;
revoke all on function public.create_project_invite_link(bigint, text, text, text[]) from public, anon;
revoke all on function public.preview_project_invite(text) from public, anon;
revoke all on function public.revoke_project_invite_link(bigint) from public, anon;
revoke all on function public.accept_project_invite(text) from public, anon;

grant execute on function public.create_project_invite_link(bigint, text, text, text[]) to authenticated;
grant execute on function public.preview_project_invite(text) to authenticated;
grant execute on function public.revoke_project_invite_link(bigint) to authenticated;
grant execute on function public.accept_project_invite(text) to authenticated;
