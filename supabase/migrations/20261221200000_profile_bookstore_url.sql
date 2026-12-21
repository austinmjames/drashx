-- Bookstore link on the public profile, and HTTP or HTTPS for profile websites.
alter table public.public_profile_drafts
  drop constraint if exists public_profile_drafts_author_url_check,
  drop constraint if exists public_profile_drafts_organization_url_check;

alter table public.public_profile_drafts
  add constraint public_profile_drafts_author_url_check
    check (author_url = '' or ((left(author_url, 7) = 'http://' or left(author_url, 8) = 'https://') and char_length(author_url) <= 300)),
  add constraint public_profile_drafts_organization_url_check
    check (organization_url = '' or ((left(organization_url, 7) = 'http://' or left(organization_url, 8) = 'https://') and char_length(organization_url) <= 300)),
  add column bookstore_url text not null default ''
    check (bookstore_url = '' or ((left(bookstore_url, 7) = 'http://' or left(bookstore_url, 8) = 'https://') and char_length(bookstore_url) <= 300));

create or replace function public.read_public_profile(p_handle text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'public_name', d.public_name, 'handle', d.handle, 'bio', d.bio, 'status', d.status,
    'image_data', d.image_data, 'author_url', d.author_url,
    'organization_name', d.organization_name, 'organization_url', d.organization_url,
    'bookstore_url', d.bookstore_url,
    'religion', case when d.show_religion then d.religion else '' end,
    'denomination', case when d.show_denomination then d.denomination else '' end,
    'project_titles', case when d.show_projects then d.project_titles else '{}'::text[] end,
    'interests', d.interests, 'primary_language', d.primary_language
  )
  from public.public_profile_drafts d
  where d.published and d.publication_consent_at is not null and d.handle = p_handle
    and exists (select 1 from public.legal_acceptances a where a.user_id=d.user_id
      and a.slug='privacy' and a.version=d.publication_privacy_version);
$$;
