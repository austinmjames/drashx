-- Compatibility before privacy cutover: preserve saved publication choices. No policy change or analytics activation.
begin;
set local lock_timeout = '2s';
lock table public.legal_documents in share mode;
-- Refuse pre-cutover installation against a different required notice;
-- the legacy visibility backfill must match the exact accepted archive.
do $precondition$
declare
  active public.legal_documents%rowtype;
begin
  select d.* into active from public.legal_documents d
    where d.slug='privacy' and d.requires_acceptance
    order by d.published_at desc, d.version desc limit 1;
  if active.version is distinct from '2026-12-15.1'
      or active.published_at is distinct from '2026-12-15T15:37:00Z'::timestamptz
      or active.title is distinct from 'Privacy Policy'
      or encode(sha256(convert_to(active.body,'UTF8')),'hex') is distinct from
        '5cd45f358e51be27c8d8c7c85dc6d44c1486f3fee8f6458602edcccd400f55fa'
      or (select count(*) from public.legal_documents d where d.slug='privacy'
        and d.requires_acceptance and d.published_at=active.published_at) <> 1
  then
    raise exception using errcode='55000', message='Profile compatibility requires the verified legacy privacy notice';
  end if;
end;
$precondition$;
alter table public.public_profile_drafts add column publication_privacy_version text;
create table private.profile_publication_policies (
  version text primary key, reviewed_published_at timestamptz not null,
  reviewed_title text not null, reviewed_body_sha256 text not null
);
revoke all on private.profile_publication_policies from public, anon, authenticated;
insert into private.profile_publication_policies values ('2026-12-15.1','2026-12-15T15:37:00Z','Privacy Policy','5cd45f358e51be27c8d8c7c85dc6d44c1486f3fee8f6458602edcccd400f55fa');
alter table public.public_profile_drafts
  add constraint profile_publication_reviewed_version
    foreign key(publication_privacy_version) references private.profile_publication_policies(version),
  add constraint profile_publication_private_has_no_version
    check (published or publication_privacy_version is null);

-- Preserve prior dates and choices; never backfill drafts or ineligible rows.
alter table public.public_profile_drafts disable trigger public_profile_drafts_touch;
update public.public_profile_drafts d set publication_privacy_version='2026-12-15.1'
where d.published and d.publication_consent_at is not null
  and exists (select 1 from public.legal_acceptances a where a.user_id=d.user_id
    and a.slug='privacy' and a.version='2026-12-15.1');
alter table public.public_profile_drafts enable trigger public_profile_drafts_touch;

create function private.guard_profile_publication_version()
returns trigger language plpgsql security definer set search_path = '' as $fn$
declare
  effective public.legal_documents%rowtype;
  explicitly_published boolean := false;
begin
  if not new.published then
    new.publication_privacy_version := null;
    new.publication_consent_at := null;
    new.search_discoverable := false;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    explicitly_published := old.published;
    if old.published and not (new.search_discoverable and not old.search_discoverable) then
      -- Editing, hiding from search, or resaving cannot attest new publication.
      new.publication_privacy_version := old.publication_privacy_version;
      new.publication_consent_at := old.publication_consent_at;
      return new;
    end if;
  end if;
  if (select auth.uid()) is distinct from new.user_id then
    raise exception using errcode='42501', message='Profile publication consent is required';
  end if;
  select d.* into effective from public.legal_documents d
    where d.slug='privacy' and d.requires_acceptance
    order by d.published_at desc, d.version desc limit 1;
  if new.publication_consent_at is null
    or (effective.version <> '2026-12-15.1' and new.publication_privacy_version is distinct from effective.version)
    or effective.published_at > statement_timestamp()
    or (select count(*) from public.legal_documents d where d.slug='privacy'
      and d.requires_acceptance and d.published_at=effective.published_at) <> 1
    or not exists (select 1 from private.profile_publication_policies p where p.version=effective.version
      and p.reviewed_published_at=effective.published_at and p.reviewed_title=effective.title
      and p.reviewed_body_sha256=encode(sha256(convert_to(effective.body,'UTF8')),'hex'))
    or not exists (select 1 from public.legal_acceptances a where a.user_id=new.user_id
      and a.slug='privacy' and a.version=effective.version)
  then
    raise exception using errcode='42501', message='Profile publication consent is required';
  end if;
  if explicitly_published then
    if old.publication_privacy_version is null then
      raise exception using errcode='42501', message='Fresh profile publication consent is required';
    end if;
    new.publication_privacy_version := old.publication_privacy_version;
    new.publication_consent_at := old.publication_consent_at;
  else
    new.publication_privacy_version := effective.version;
    new.publication_consent_at := statement_timestamp();
  end if;
  return new;
end;
$fn$;
revoke all on function private.guard_profile_publication_version() from public, anon, authenticated;
create trigger profile_publication_version_guard before insert or update
on public.public_profile_drafts for each row execute function private.guard_profile_publication_version();

create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'public_name', d.public_name, 'handle', d.handle, 'bio', d.bio, 'status', d.status,
    'image_data', d.image_data, 'author_url', d.author_url,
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
create or replace function public.search_public_profiles(p_query text)
returns table(handle text, public_name text)
language sql stable security definer set search_path = '' as $$
  select d.handle, d.public_name
  from public.public_profile_drafts d
  where char_length(btrim(p_query)) between 2 and 80
    and d.published and d.publication_consent_at is not null and d.search_discoverable
    and coalesce(to_jsonb(d)->>'visibility','public') = 'public'
    and exists (select 1 from public.legal_acceptances a where a.user_id=d.user_id
      and a.slug='privacy' and a.version=d.publication_privacy_version)
    and (strpos(lower(d.handle), lower(ltrim(btrim(p_query),'@'))) > 0
      or strpos(lower(d.public_name), lower(btrim(p_query))) > 0)
    and char_length(ltrim(btrim(p_query),'@')) >= 2
  order by (lower(d.handle)=lower(ltrim(btrim(p_query),'@'))) desc,
    (strpos(lower(d.handle),lower(ltrim(btrim(p_query),'@')))=1) desc,
    lower(d.public_name), d.handle
  limit 4;
$$;
commit;
