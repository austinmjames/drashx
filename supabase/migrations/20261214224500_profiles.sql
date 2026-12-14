-- Account profiles.
-- Apply this migration before the account pages read or write profiles.
-- full_name is the display name. religion is optional and sensitive: a blank
-- value means the Tanakh-only starting library. It is not readable by other
-- accounts. Collaborator display names stay off this table until they can be
-- exposed without the religion column.
-- Sign-up writes full_name, religion, and profile_details_seen into auth
-- metadata. The insert trigger copies them here.

-- The local auth stub has no metadata column. Supabase already has this one.
alter table auth.users add column if not exists raw_user_meta_data jsonb;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  religion text,
  reader_prefs jsonb,
  details_prompted_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_check check (
    full_name is null
    or (
      char_length(btrim(full_name)) between 1 and 80
      and full_name = btrim(full_name)
    )
  ),
  constraint profiles_religion_check check (
    religion is null
    or religion in (
      'Jewish',
      'Catholic',
      'Protestant',
      'Muslim',
      'Latter-day Saint',
      'None',
      'Other'
    )
  ),
  constraint profiles_reader_prefs_check check (
    reader_prefs is null or jsonb_typeof(reader_prefs) = 'object'
  )
);

revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create or replace function private.profile_from_metadata(meta jsonb)
returns table (
  full_name text,
  religion text,
  details_prompted_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  with cleaned as (
    select
      nullif(
        btrim(regexp_replace(coalesce(meta->>'full_name', ''), '[[:space:]]+', ' ', 'g')),
        ''
      ) as raw_name,
      nullif(btrim(coalesce(meta->>'religion', '')), '') as raw_religion,
      coalesce(meta->>'profile_details_seen', '') = 'true' as seen
  )
  select
    case
      when cleaned.raw_name is not null and char_length(cleaned.raw_name) <= 80 then cleaned.raw_name
      else null
    end,
    case
      when cleaned.raw_religion in (
        'Jewish',
        'Catholic',
        'Protestant',
        'Muslim',
        'Latter-day Saint',
        'None',
        'Other'
      ) then cleaned.raw_religion
      else null
    end,
    case when cleaned.seen then now() else null end
  from cleaned;
$$;

create or replace function private.insert_profile_for_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, religion, details_prompted_at)
  select new.id, parsed.full_name, parsed.religion, parsed.details_prompted_at
  from private.profile_from_metadata(new.raw_user_meta_data) as parsed
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function private.protect_profile_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'profile id cannot be changed';
  end if;
  return new;
end;
$$;

revoke all on function private.profile_from_metadata(jsonb) from public, anon, authenticated, service_role;
revoke all on function private.insert_profile_for_user() from public, anon, authenticated, service_role;
revoke all on function private.protect_profile_id() from public, anon, service_role;

-- Trigger functions run as the role that wrote the row. Authenticated updates
-- need execute on the id guard. Sign-up is performed by the auth admin.
grant execute on function private.protect_profile_id() to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.insert_profile_for_user() to supabase_auth_admin;
    grant execute on function private.profile_from_metadata(jsonb) to supabase_auth_admin;
  end if;
end $$;

create trigger profiles_protect_id
  before update on public.profiles
  for each row execute function private.protect_profile_id();

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.insert_profile_for_user();

insert into public.profiles (id, full_name, religion, details_prompted_at)
select u.id, parsed.full_name, parsed.religion, parsed.details_prompted_at
from auth.users as u
cross join lateral private.profile_from_metadata(u.raw_user_meta_data) as parsed
on conflict (id) do nothing;
