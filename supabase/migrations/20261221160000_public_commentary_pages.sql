-- Owner-published commentary and introductions. Anonymous readers see only the snapshot.
begin;

create table public.published_commentary (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('commentary', 'introduction')),
  source_id bigint not null,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  book_slug text not null check (book_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  chapter integer not null check (chapter >= 1),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 50000),
  reference text not null check (char_length(btrim(reference)) between 1 and 120),
  author_id uuid references auth.users(id) on delete set null,
  published_by uuid not null references auth.users(id) on delete restrict,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unpublished_at timestamptz,
  unique (project_id, slug),
  unique (project_id, kind, source_id)
);

create index published_commentary_chapter_idx
  on public.published_commentary (book_slug, chapter)
  where unpublished_at is null;

alter table public.published_commentary enable row level security;
revoke all on public.published_commentary from public, anon, authenticated;
grant select on public.published_commentary to authenticated;
create policy published_commentary_member_read on public.published_commentary
  for select to authenticated
  using (private.can_read(project_id));

create function private.published_commentary_snapshot(p_project bigint, p_kind text, p_source bigint, p_book text, p_chapter integer)
returns table(title text, body text, reference text, author_id uuid, book_slug text, chapter integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  note public.commentaries%rowtype;
  article public.chapter_intro_articles%rowtype;
  verse_number integer;
  book_title text;
  footnote text;
begin
  if p_kind = 'commentary' then
    select c.* into note from public.commentaries c where c.id = p_source and c.project_id = p_project;
    if not found then return; end if;
    select v.number, b.title, b.slug into verse_number, book_title, book_slug
    from public.verses v
    join public.chapters ch on ch.id = v.chapter_id
    join public.books b on b.id = ch.book_id
    where v.id = note.verse_id and b.slug = p_book and ch.number = p_chapter;
    if not found then return; end if;
    title := coalesce(nullif(btrim(note.title), ''), nullif(btrim(note.lemma), ''), book_title || ' ' || verse_number);
    body := btrim(note.body);
    select string_agg(f.body, E'\n' order by f.sort_order) into footnote
    from public.commentary_footnotes f where f.commentary_id = note.id;
    if footnote is not null then body := body || E'\n\n' || footnote; end if;
    reference := book_title || ' ' || verse_number;
    author_id := note.author_id;
    chapter := p_chapter;
    return next;
    return;
  end if;

  if p_kind <> 'introduction' then return; end if;
  select a.* into article from public.chapter_intro_articles a where a.id = p_source and a.project_id = p_project;
  if not found then return; end if;
  if article.scope = 'chapter' then
    if not exists (
      select 1 from public.chapters ch join public.books b on b.id = ch.book_id
      where ch.id = article.chapter_id and b.slug = p_book and ch.number = p_chapter
    ) then return; end if;
  elsif article.scope = 'book' then
    if not exists (select 1 from public.books b where b.id = article.book_id and b.slug = p_book) then return; end if;
  elsif article.scope = 'parashah' then
    if not exists (
      select 1 from public.sections s
      join public.books b on b.work_id = s.work_id
      where s.id = article.section_id and b.slug = p_book
    ) then return; end if;
  end if;
  select b.title into book_title from public.books b where b.slug = p_book;
  if book_title is null then return; end if;
  if not exists (
    select 1 from public.chapters ch join public.books b on b.id = ch.book_id
    where b.slug = p_book and ch.number = p_chapter
  ) then return; end if;
  title := coalesce(nullif(btrim(article.title), ''), 'Introduction');
  body := btrim(article.body);
  reference := book_title || ' ' || p_chapter;
  author_id := null;
  book_slug := p_book;
  chapter := p_chapter;
  return next;
end;
$$;
revoke all on function private.published_commentary_snapshot(bigint, text, bigint, text, integer) from public, anon, authenticated;

create function public.publish_commentary_page(p_project bigint, p_kind text, p_source bigint, p_book text, p_chapter integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  snap record;
  page_slug text;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.project_members m
    where m.project_id = p_project and m.user_id = (select auth.uid()) and m.role = 'owner'
  ) then
    raise exception 'Only the project owner can publish commentary' using errcode = '42501';
  end if;
  if not public.has_current_legal_acceptance((select auth.uid())) then
    raise exception 'Current terms acceptance is required' using errcode = '42501';
  end if;
  select * into snap from private.published_commentary_snapshot(p_project, p_kind, p_source, p_book, p_chapter);
  if snap.title is null then
    raise exception 'That commentary cannot be published from this chapter' using errcode = '22023';
  end if;
  page_slug := case when p_kind = 'commentary' then 'note-' else 'intro-' end || p_source::text;
  insert into public.published_commentary (
    project_id, kind, source_id, slug, book_slug, chapter, title, body, reference, author_id, published_by, published_at, updated_at, unpublished_at
  ) values (
    p_project, p_kind, p_source, page_slug, snap.book_slug, snap.chapter, snap.title, left(snap.body, 50000), snap.reference, snap.author_id, (select auth.uid()), now(), now(), null
  )
  on conflict (project_id, kind, source_id) do update set
    slug = excluded.slug,
    book_slug = excluded.book_slug,
    chapter = excluded.chapter,
    title = excluded.title,
    body = excluded.body,
    reference = excluded.reference,
    author_id = excluded.author_id,
    published_by = excluded.published_by,
    updated_at = now(),
    unpublished_at = null;
  return page_slug;
end;
$$;

create function public.unpublish_commentary_page(p_project bigint, p_kind text, p_source bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.project_members m
    where m.project_id = p_project and m.user_id = (select auth.uid()) and m.role = 'owner'
  ) then
    raise exception 'Only the project owner can unpublish commentary' using errcode = '42501';
  end if;
  update public.published_commentary
    set unpublished_at = now(), updated_at = now()
    where project_id = p_project and kind = p_kind and source_id = p_source and unpublished_at is null;
end;
$$;

create function public.read_published_commentary(p_project text, p_book text, p_chapter integer, p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'project_slug', p.slug,
    'project_title', p.title,
    'book_slug', c.book_slug,
    'chapter', c.chapter,
    'slug', c.slug,
    'kind', c.kind,
    'title', c.title,
    'body', c.body,
    'reference', c.reference,
    'author_name', (
      select d.public_name from public.public_profile_drafts d
      where d.user_id = c.author_id and d.published and d.publication_consent_at is not null
        and char_length(btrim(d.public_name)) > 0
    ),
    'published_at', c.published_at,
    'updated_at', c.updated_at
  )
  from public.published_commentary c
  join public.projects p on p.id = c.project_id
  where p.slug = p_project and c.book_slug = p_book and c.chapter = p_chapter and c.slug = p_slug
    and c.unpublished_at is null
    and (
      (c.kind = 'commentary' and exists (select 1 from public.commentaries n where n.id = c.source_id and n.project_id = c.project_id))
      or (c.kind = 'introduction' and exists (select 1 from public.chapter_intro_articles a where a.id = c.source_id and a.project_id = c.project_id))
    );
$$;

create function public.list_published_commentary_for_chapter(p_book text, p_chapter integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'project_slug', p.slug,
    'book_slug', c.book_slug,
    'chapter', c.chapter,
    'slug', c.slug,
    'title', c.title,
    'reference', c.reference
  ) order by c.published_at, c.id), '[]'::jsonb)
  from public.published_commentary c
  join public.projects p on p.id = c.project_id
  where c.book_slug = p_book and c.chapter = p_chapter and c.unpublished_at is null
    and (
      (c.kind = 'commentary' and exists (select 1 from public.commentaries n where n.id = c.source_id and n.project_id = c.project_id))
      or (c.kind = 'introduction' and exists (select 1 from public.chapter_intro_articles a where a.id = c.source_id and a.project_id = c.project_id))
    );
$$;

create function public.list_published_commentary_sitemap()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'project_slug', p.slug,
    'book_slug', c.book_slug,
    'chapter', c.chapter,
    'slug', c.slug,
    'updated_at', c.updated_at
  ) order by c.updated_at, c.id), '[]'::jsonb)
  from public.published_commentary c
  join public.projects p on p.id = c.project_id
  where c.unpublished_at is null
    and (
      (c.kind = 'commentary' and exists (select 1 from public.commentaries n where n.id = c.source_id and n.project_id = c.project_id))
      or (c.kind = 'introduction' and exists (select 1 from public.chapter_intro_articles a where a.id = c.source_id and a.project_id = c.project_id))
    );
$$;

revoke all on function public.publish_commentary_page(bigint, text, bigint, text, integer) from public, anon;
revoke all on function public.unpublish_commentary_page(bigint, text, bigint) from public, anon;
revoke all on function public.read_published_commentary(text, text, integer, text) from public;
revoke all on function public.list_published_commentary_for_chapter(text, integer) from public;
revoke all on function public.list_published_commentary_sitemap() from public;
grant execute on function public.publish_commentary_page(bigint, text, bigint, text, integer) to authenticated;
grant execute on function public.unpublish_commentary_page(bigint, text, bigint) to authenticated;
grant execute on function public.read_published_commentary(text, text, integer, text) to anon, authenticated;
grant execute on function public.list_published_commentary_for_chapter(text, integer) to anon, authenticated;
grant execute on function public.list_published_commentary_sitemap() to anon, authenticated;


insert into public.legal_documents (slug, version, published_at, title, body, requires_acceptance)
values (
  'terms',
  '2026-12-21.1',
  timestamptz '2026-12-21T16:00:00.000Z',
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

You give DrashX a license to host that content, to store it, and to display it to you and to the collaborators on the same project. The license is also so we can run the project, including a print export the project produces, and so we can show a commentary note or introduction on a public page after the project owner publishes that item. It is not a license to sell your commentary. Unpublished project writing stays limited to the project.

You can delete your own notes. When a note is deleted from the site, this license ends for that note, except for a copy a collaborator has already printed. The owner can unpublish a public commentary page. Unpublishing removes the DrashX page, but we cannot recall copies other people have made.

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

You can ask us to delete your account and to send you a copy of the personal data and commentary we hold for you. Email support@drashx.com. We will delete the login and the profile. We will delete or detach the commentary tied to your account, and we will tell the project owner that those notes were removed. We may keep a record the law requires us to keep, such as a note of the deletion request.

Copyright complaints

If you believe something on DrashX infringes a copyright you hold, email support@drashx.com. Include the link to the page, what the work is, and a way to reach you. This is the contact for a DMCA notice.

No warranty

The site is provided as-is. We do not promise that it will always be available, or that an export will meet a printer's rules. To the extent the law allows, we are not liable for loss from your use of the site or from a book you publish from it.

Changes

If a document's version changes, we ask you to accept the new version the next time you sign in. Until you do, the site will not accept a project invite for you.

Contact

Questions about these terms: email support@drashx.com. These terms are governed by the law of the State of Texas, United States. Disputes are heard in the courts located in Texas.
$legal_terms$,
  true
);

commit;
