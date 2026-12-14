-- Current terms, privacy policy, and acceptable use after the operator details.
-- Version 2026-12-14.2 is later than 2026-12-14, so acceptance is asked again.
-- The page text lives in lib/legal.ts. These bodies must match documentBody().
-- Do not apply this file from the app.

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
    '2026-12-14.2',
    timestamptz '2026-12-14T18:00:00.000Z',
    'Terms of Service',
    $legal_terms$
Terms of Service

Who runs this site

DrashX is a small collaborative Bible commentary site at https://www.drashx.com. DrashX operates the site.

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

You can ask us to delete your account and to send you a copy of the personal data and commentary we hold for you. Email admin@drashx.com. We will delete the login and the profile. We will delete or detach the commentary tied to your account, and we will tell the project owner that those notes were removed. We may keep a record the law requires us to keep, such as a note of the deletion request.

Copyright complaints

If you believe something on DrashX infringes a copyright you hold, email admin@drashx.com. Include the link to the page, what the work is, and a way to reach you. This is the contact for a DMCA notice.

No warranty

The site is provided as-is. We do not promise that it will always be available, or that an export will meet a printer's rules. To the extent the law allows, we are not liable for loss from your use of the site or from a book you publish from it.

Changes

If a document's version changes, we ask you to accept the new version the next time you sign in. Until you do, the site will not accept a project invite for you.

Contact

Questions about these terms: email admin@drashx.com. These terms are governed by the law of the State of Texas, United States. Disputes are heard in the courts located in Texas.
$legal_terms$,
    true
  ),
  (
    'privacy',
    '2026-12-14.2',
    timestamptz '2026-12-14T18:00:00.000Z',
    'Privacy Policy',
    $legal_privacy$
Privacy Policy

Who we are

This policy says what DrashX collects. The site is https://www.drashx.com. DrashX operates it.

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

To delete your account, or to ask for a copy of your data, email admin@drashx.com. Name the email address on the account. We will delete the login, the profile (including religion, if you provided it), and the acceptance records, except for a note the law requires us to keep.

Commentary you wrote is deleted or detached from shared projects, and the project owner is told the notes were removed.

Children

The site is not for children under 13, or under 16 in the European Union. If you believe a child has given us personal data, write to admin@drashx.com and we will delete it.

Changes

If this policy's version changes, we ask you to accept the new version the next time you sign in.

Contact

Privacy questions, deletion requests, and copy requests: email admin@drashx.com.
$legal_privacy$,
    true
  ),
  (
    'acceptable-use',
    '2026-12-14.2',
    timestamptz '2026-12-14T18:00:00.000Z',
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

Report a problem to admin@drashx.com.
$legal_acceptable_use$,
    true
  );
