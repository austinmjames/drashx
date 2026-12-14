-- Legal documents and the record of who accepted which version.
-- DRAFT copy for a lawyer to review before paid tiers. Not legal advice.
-- The page text lives in lib/legal.ts. This seed must match those bodies.
-- Placeholders in the body are unknown facts. Do not fill them in here.
-- Do not apply this file from the app. Austin applies it.

create table public.legal_documents (
  slug text not null,
  version text not null,
  published_at timestamptz not null,
  title text not null,
  body text not null,
  requires_acceptance boolean not null,
  primary key (slug, version),
  constraint legal_documents_slug_check check (
    slug in ('terms', 'privacy', 'acceptable-use', 'attributions')
  ),
  constraint legal_documents_version_check check (char_length(version) > 0),
  constraint legal_documents_title_check check (char_length(title) > 0),
  constraint legal_documents_body_check check (char_length(body) > 0)
);

create table public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  version text not null,
  accepted_at timestamptz not null default now(),
  constraint legal_acceptances_document_fkey
    foreign key (slug, version) references public.legal_documents (slug, version),
  constraint legal_acceptances_user_slug_version_key unique (user_id, slug, version)
);

create index legal_acceptances_user_id_idx on public.legal_acceptances (user_id);

revoke all on table public.legal_documents from public, anon, authenticated;
grant select on table public.legal_documents to anon, authenticated;
grant all on table public.legal_documents to service_role;

revoke all on table public.legal_acceptances from public, anon, authenticated;
grant select, insert on table public.legal_acceptances to authenticated;
grant all on table public.legal_acceptances to service_role;

alter table public.legal_documents enable row level security;
alter table public.legal_documents force row level security;
alter table public.legal_acceptances enable row level security;
alter table public.legal_acceptances force row level security;

create policy legal_documents_select on public.legal_documents
  for select to anon, authenticated
  using (true);

create policy legal_acceptances_select on public.legal_acceptances
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy legal_acceptances_insert on public.legal_acceptances
  for insert to authenticated
  with check (user_id = (select auth.uid()));

insert into public.legal_documents (
  slug,
  version,
  published_at,
  title,
  body,
  requires_acceptance
)
values
  (
    'terms',
    '2026-12-14',
    timestamptz '2026-12-14T00:00:00.000Z',
    'Terms of Service',
    $legal_terms$
Terms of Service

Who runs this site

DrashX is a small collaborative Bible commentary site at https://www.drashx.com. It is run by Austin James.

[Placeholder: legal entity name, if different from Austin James]. [Placeholder: postal address].

The agreement

These terms are the rules for using DrashX. Creating an account means you agree to these terms, the Privacy Policy at https://www.drashx.com/legal/privacy, and the Acceptable Use policy at https://www.drashx.com/legal/acceptable-use. If you do not agree, do not create an account.

Each document has a version. We record the version you accepted and the time you accepted it.

Age

You must be at least 13 years old. If you live in the European Union, you must be at least 16. DrashX is not directed at children under those ages.

Your content

You own the commentary, notes, and translation edits you write. DrashX does not take ownership of them.

You give DrashX a license to host that content, to store it, and to display it to you and to the collaborators on the same project. The license is only so we can run the project, including a print export the project produces. It is not a license to sell your commentary, and it is not a license to show the project to the public.

You can delete your own notes. When a note is deleted from the site, this license ends for that note, except for a copy a collaborator has already printed.

Collaborators and invites

A project has an owner. The owner invites a person by email and grants View or Edit. An invite cannot make another person an owner. View can read the project. Edit can change the translation, the commentary, and the order of notes, where those tools exist.

Accepting an invite adds you to that project with the role the owner chose. The owner controls who has access and can remove a member. A project keeps at least one owner.

People on the project can read the content the owner shared with them. Do not invite someone unless you are willing for them to read the project. An invite is accepted only after that person has accepted the current terms and privacy policy.

Print export

A Kindle Direct Publishing (KDP) export, or any other print file the project makes, is your own publication. DrashX is not the publisher. DrashX does not submit the book to Amazon, does not set the price, and does not claim copyright in the book.

You are responsible for the book you publish. That includes your commentary and your use of the biblical texts under their licenses. The licenses are on https://www.drashx.com/legal/attributions.

Scripture, translations, and lexicon data

The Hebrew and Greek texts, the English translations, and the lexicon glosses come from the sources named on the attributions page. Some are in the public domain. Some are used under a Creative Commons license.

DrashX does not warrant that a translation, a lexicon entry, or the original text is complete or free of errors. There is no warranty on the translations or the lexicon data. Check a passage yourself before you publish it.

Acceptable use

You also agree to the Acceptable Use policy. Commentary on the site is user content. You are responsible for what you write.

Deleting your account and a copy of your data

You can ask us to delete your account and to send you a copy of the personal data and commentary we hold for you. Write to [Placeholder: contact email]. We will delete the login and the profile. We will delete or detach the commentary tied to your account, and we will tell the project owner that those notes were removed.

We may keep a record the law requires us to keep, such as a note of the deletion request. [Placeholder: postal address].

Copyright complaints

If you believe something on DrashX infringes a copyright you hold, write to [Placeholder: contact email] and [Placeholder: postal address]. Include the page address, what the work is, and a way to reach you. This is the contact for a DMCA notice. [Placeholder: name of the designated agent, if one is appointed].

No warranty

The site is provided as-is. We do not promise that it will always be available, or that an export will meet a printer's rules. To the extent the law allows, we are not liable for loss from your use of the site or from a book you publish from it.

Changes

If a document's version changes, we ask you to accept the new version the next time you sign in. Until you do, the site will not accept a project invite for you.

Contact

Questions about these terms: [Placeholder: contact email]. [Placeholder: governing law and courts].
$legal_terms$,
    true
  ),
  (
    'privacy',
    '2026-12-14',
    timestamptz '2026-12-14T00:00:00.000Z',
    'Privacy Policy',
    $legal_privacy$
Privacy Policy

Who we are

This policy says what DrashX collects. The site is https://www.drashx.com and it is run by Austin James. [Placeholder: legal entity name, if different from Austin James]. [Placeholder: postal address].

What we collect

We collect only what we need to run an account, a project, and the legal record of what you accepted.

- Your email address and your password. Supabase Auth stores them. Do not send us your password by email.

- Your name, if you choose to give it.

- Your religion, if you choose to give it. You can leave it unset.

- The legal documents you accept, the version, and the time.

- Project membership, the email addresses you invite, commentary, and translation edits saved in a project.

- Ordinary host logs, such as a request time and an IP address, that Vercel keeps to run and protect the site.

Religion

Religion is optional. It is sensitive personal data. If you provide it, we use it only to set the default library of books on your account. We do not use it for advertising, and we do not sell it.

You can leave religion blank and still use the site. You can ask us to delete a religion you already stored.

Why we collect it

We use this information to create your account, to keep you signed in, to show a project to the people the owner invited, to remember which terms you accepted, and, if you gave a religion, to choose the starting library.

Who processes it

Supabase processes sign-in and stores the database. Vercel hosts the application. They process the data so the site can run. We do not sell personal data. We do not share it with a data broker.

Members of a project can see that project's content and membership. That is what an invite is for.

Cookies and analytics

A Supabase cookie is necessary to keep you signed in. We do not set analytics cookies unless you consent.

This version of the site does not load Google Analytics or any other analytics. If analytics are added later, they stay off until you agree, and this policy's version will change to name the tool.

Invites

When you invite someone, we store that email address and the role until they accept or the invite expires. They can accept the invite only after they have accepted the current terms and privacy policy.

Deletion and a copy of your data

To delete your account, or to ask for a copy of your data, write to [Placeholder: contact email]. Name the email address on the account. We will delete the login, the profile (including religion, if you provided it), and the acceptance records, except for a note the law requires us to keep.

Commentary you wrote is deleted or detached from shared projects, and the project owner is told the notes were removed. [Placeholder: postal address].

Children

The site is not for children under 13, or under 16 in the European Union. If you believe a child has given us personal data, write to [Placeholder: contact email] and we will delete it.

Changes

If this policy's version changes, we ask you to accept the new version the next time you sign in.

Contact

Privacy questions, deletion requests, and copy requests: [Placeholder: contact email]. [Placeholder: postal address]. [Placeholder: EU representative, if one is appointed].
$legal_privacy$,
    true
  ),
  (
    'acceptable-use',
    '2026-12-14',
    timestamptz '2026-12-14T00:00:00.000Z',
    'Acceptable Use',
    $legal_acceptable_use$
Acceptable Use

Your commentary is your content

Notes, comments, and translation edits you submit are user content. You are responsible for them. DrashX does not adopt them as its own statements.

Invites

Invite only people you mean to share the project with. Do not pass a private project's text to someone who was not given access. Do not try to open a project, an invite link, or an account that is not yours.

What is not allowed

Do not use DrashX to break the law. Do not upload material you do not have the right to use. Do not harass, threaten, or publish another person's private contact details. Do not attempt to disrupt the service, probe it without permission, or take data from an account or project you were not invited to.

The biblical text and the lexicon data stay under the licenses on the attributions page. Do not strip those credits from a book you export.

What we may do

We may remove content or close an account that breaks this policy. A project owner controls access to that project and can remove a member. Removing a member does not give DrashX ownership of that member's commentary.

Contact

Report a problem to [Placeholder: contact email].
$legal_acceptable_use$,
    true
  ),
  (
    'attributions',
    '2026-12-14',
    timestamptz '2026-12-14T00:00:00.000Z',
    'Attributions',
    $legal_attributions$
Attributions

Reading text

Hebrew. The Hebrew text is the Open Scriptures Hebrew Bible, used under CC BY 4.0. Original work of the Open Scriptures Hebrew Bible is available at https://github.com/openscriptures/morphhb. The underlying Westminster Leningrad Codex is in the public domain. The reading text uses qere where the source marks a ketiv/qere pair, and it joins prefixed morphemes.

English of the Hebrew Bible. The Holy Scriptures: A New Translation (JPS 1917) is in the public domain. It was retrieved from Sefaria at https://www.sefaria.org.

Greek. The Greek text is the SBL Greek New Testament, copyright 2010 Society of Biblical Literature and Logos Bible Software, used under CC BY 4.0. The source is https://github.com/LogosBible/SBLGNT.

English of the New Testament. The World English Bible is in the public domain. The JSON text is from https://github.com/TehShrike/world-english-bible.

Word study

Hebrew morphology. The Open Scriptures Hebrew Bible morphology supplies the Hebrew morph codes, prefixes, suffixes, and Strong's numbers. It is CC BY 4.0, the same release as the reading text.

Strong's Hebrew. The dictionary of James Strong (1894) is in the public domain. The transcription is lexicon.xml from the Open Scriptures Hebrew Lexicon, CC BY 4.0. Credit the Open Scriptures Hebrew Bible project. The popover uses this transcription for the lemma, the gloss, and the root when the entry names one.

Brown-Driver-Briggs is in the public domain. The popover does not copy the full Brown-Driver-Briggs article. It uses Strong's Hebrew for the short gloss because that transcription is paired with the Strong's number on the word.

Greek morphology. MorphGNT supplies the part of speech, the parsing code, and the lemma for the SBL Greek New Testament. Morphological parsing and lemmatization are CC BY-SA 3.0. Tauber, J. K., ed. (2017) MorphGNT: SBLGNT Edition, version 6.12, https://github.com/morphgnt/sblgnt, DOI: https://doi.org/10.5281/zenodo.376200. The SBLGNT wording itself stays under CC BY 4.0. The share-alike terms stay on the morphological data. The application code and the SBLGNT text are separate.

Dodson. Greek glosses and Strong's numbers, matched from the MorphGNT lemma, are from the lexicon John Jeffrey Dodson released into the public domain in 2010. The XML used here is the biblicalhumanities conversion, dedicated CC0 1.0, at https://github.com/biblicalhumanities/Dodson-Greek-Lexicon. Where a lemma matches more than one Dodson entry, the gloss is left empty.

Project record

The same credits are kept in the project record at https://github.com/austinmjames/drashx/blob/main/docs/ATTRIBUTION.md and in https://github.com/austinmjames/drashx/blob/main/data/texts/NOTICE.md.
$legal_attributions$,
    false
  );

-- True only when the signed-in user has the latest required version of each document.
create or replace function public.has_current_legal_acceptance(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null
    and p_user = (select auth.uid())
    and not exists (
      select 1
      from (
        select distinct on (d.slug) d.slug, d.version
        from public.legal_documents d
        where d.requires_acceptance
        order by d.slug, d.published_at desc, d.version desc
      ) current_doc
      where not exists (
        select 1
        from public.legal_acceptances a
        where a.user_id = p_user
          and a.slug = current_doc.slug
          and a.version = current_doc.version
      )
    );
$$;

revoke all on function public.has_current_legal_acceptance(uuid) from public;
revoke execute on function public.has_current_legal_acceptance(uuid) from anon;
grant execute on function public.has_current_legal_acceptance(uuid) to authenticated;

-- Invites stay open until the caller has accepted the current legal documents.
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
  if inv.accepted_at is not null then
    raise exception 'invite already accepted';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;
  if caller_email = '' or caller_email <> inv.email then
    raise exception 'invite email does not match this account';
  end if;
  if not public.has_current_legal_acceptance(caller) then
    raise exception 'legal acceptance required';
  end if;

  insert into public.project_members (project_id, user_id, role)
  values (inv.project_id, caller, inv.role)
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
      and accepted_at is null
      and expires_at >= now()
    for update
  loop
    insert into public.project_members (project_id, user_id, role)
    values (inv.project_id, caller, inv.role)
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
