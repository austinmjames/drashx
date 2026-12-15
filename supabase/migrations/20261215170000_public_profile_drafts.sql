-- Private drafts and an explicit, field-limited public projection.
create table public.public_profile_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_name text not null default '' check (char_length(public_name) <= 80),
  handle text check (handle is null or handle ~ '^[a-z][a-z0-9-]{2,29}$'),
  bio text not null default '' check (char_length(bio) <= 2000),
  status text not null default '' check (char_length(status) <= 160),
  religion text not null default '' check (char_length(religion) <= 80),
  show_religion boolean not null default false,
  denomination text not null default '' check (char_length(denomination) <= 100),
  show_denomination boolean not null default false,
  primary_language text not null default '' check (primary_language = '' or primary_language ~ '^[a-z]{2}$'),
  interests text[] not null default '{}' check (cardinality(interests) <= 18 and interests <@ array[
    'history','culture','peshat','drash','remez','sod','interfaith','languages','textual-criticism','archaeology',
    'ancient-near-east','second-temple','rabbinic-literature','literary-analysis','theology','ethics','liturgy-practice','translation'
  ]::text[]),
  published boolean not null default false,
  publication_consent_at timestamptz,
  constraint publication_requires_consent check (not published or (publication_consent_at is not null and handle is not null and char_length(btrim(public_name)) > 0)),
  author_url text not null default '' check (author_url = '' or (left(author_url,8) = 'https://' and char_length(author_url) <= 300)),
  organization_name text not null default '' check (char_length(organization_name) <= 120),
  organization_url text not null default '' check (organization_url = '' or (left(organization_url,8) = 'https://' and char_length(organization_url) <= 300)),
  project_titles text[] not null default '{}' check (cardinality(project_titles) <= 6),
  show_projects boolean not null default false,
  image_data text check (image_data is null or (left(image_data,23) = 'data:image/webp;base64,' and char_length(image_data) <= 180000)),
  updated_at timestamptz not null default now()
);
create unique index public_profile_published_handle on public.public_profile_drafts(handle) where published;
create trigger public_profile_drafts_touch before update on public.public_profile_drafts
for each row execute function private.touch_updated_at();
alter table public.public_profile_drafts enable row level security;
revoke all on public.public_profile_drafts from public,anon,authenticated;
grant select,insert,update,delete on public.public_profile_drafts to authenticated;
create policy public_profile_drafts_owner on public.public_profile_drafts for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));


-- Direct reads of drafts remain owner-only. This publishes only the listed fields,
-- only when the author opted in and accepted the matching Privacy version.
create function public.read_public_profile(p_handle text)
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
      and a.slug='privacy' and a.version='2026-12-15.1');
$$;
revoke all on function public.read_public_profile(text) from public, anon, authenticated;
grant execute on function public.read_public_profile(text) to anon, authenticated;

-- Preserve the old legal record and advance only the Privacy Policy.
insert into public.legal_documents(slug,version,published_at,title,body,requires_acceptance)
values ('privacy','2026-12-15.1',timestamptz '2026-12-15T15:37:00.000Z','Privacy Policy',$legal_privacy$
Privacy Policy

Who we are

This policy says what DrashX collects. The site is https://www.drashx.com. DrashX operates it.

What we collect

We collect information to operate your account and projects, provide optional public profiles, and record what you accepted.

- Your sign-in email and a protected password hash held by Supabase Auth. These aren’t part of your public profile. Do not send us your password by email.

- Your name, if you choose to give it.

- Optional profile details you choose to enter, such as a public name, profile image, bio, status, language, websites, interests, religion, denomination, and selected project titles.

- The legal documents you accept, the version, and the time.

- Project membership, the email addresses you invite, commentary, and translation edits saved in a project.

- Ordinary host logs, such as a request time and an IP address, that Vercel keeps to run and protect the site.

Public profiles and optional beliefs

Your profile is private until you choose to publish it. Anyone with a published profile link can see its public details. Your sign-in email and private account name are not included; choose a separate public display name.

Religion and denomination are optional and can be sensitive personal data. We show either only if you publish your profile and explicitly turn on its own visibility setting. We do not copy religion you previously supplied for your private account, use these beliefs for advertising, or sell them.

Only project titles you select and choose to display appear; the profile does not grant access to project contents, member lists, or private project links.

You can turn off fields or unpublish at any time in Profile. That removes them from the public DrashX page, but we cannot recall copies other people have made.

Why we collect it

We use this information to create your account, keep you signed in, show projects to their members, record your acceptances, and display the public profile details you choose to publish.

Who processes it

Supabase processes sign-in and stores the database. Vercel hosts the application. They process the data so the site can run. We do not sell personal data. We do not share it with a data broker.

Members of a project can see that project's content and membership. That is what an invite is for.

Cookies and analytics

A Supabase cookie is necessary to keep you signed in. We do not set analytics cookies unless you consent.

This version of the site does not load Google Analytics or any other analytics. If analytics are added later, they stay off until you agree, and this policy's version will change to name the tool.

Invites

When you invite someone, we store that email address and the role until they accept or the invite expires. They can accept the invite only after they have accepted the current terms and privacy policy.

Deletion and a copy of your data

To delete your account, or to ask for a copy of your data, email admin@drashx.com. Name the email address on the account. We will delete the login, the profile (including drafts, uploaded profile image, and optional religion or denomination), and the acceptance records, except for a note the law requires us to keep.

Commentary you wrote is deleted or detached from shared projects, and the project owner is told the notes were removed.

Children

The site is not for children under 13, or under 16 in the European Union. If you believe a child has given us personal data, write to admin@drashx.com and we will delete it.

Changes

If this policy's version changes, we ask you to accept the new version the next time you sign in.

Contact

Privacy questions, deletion requests, and copy requests: email admin@drashx.com.
$legal_privacy$,true);
