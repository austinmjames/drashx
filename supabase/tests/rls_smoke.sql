-- Membership and row-level security checks.
-- The migration already seeds works, translations, and books.

do $$
begin
  if (
    select count(*)
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in (
        'commentaries',
        'commentary_footnotes',
        'project_verse_translations',
        'articles',
        'article_footnotes',
        'chapter_introductions',
        'book_introductions'
      )
  ) <> 7 then
    raise exception 'realtime publication is missing a project table';
  end if;
  if (select count(*) from public.books where osis_code in ('Gen', 'Matt')) <> 2 then
    raise exception 'catalog seed is missing Genesis or Matthew';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'verse_tokens_verse_id_position_idx'
  ) then
    raise exception 'verse_tokens is missing the verse and position index';
  end if;
end $$;

insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('44444444-4444-4444-8444-444444444444'),
  ('55555555-5555-4555-8555-555555555555'),
  ('66666666-6666-4666-8666-666666666666');

set role service_role;

insert into public.chapters (book_id, number)
select id, 1 from public.books where osis_code = 'Gen';

insert into public.verses (chapter_id, number, osis_id, original_text)
select c.id, 1, 'Gen.1.1', 'בראשית'
from public.chapters c
join public.books b on b.id = c.book_id
where b.osis_code = 'Gen';

insert into public.verses (chapter_id, number, osis_id, original_text)
select c.id, 2, 'Gen.1.2', 'והארץ'
from public.chapters c
join public.books b on b.id = c.book_id
where b.osis_code = 'Gen';

insert into public.verse_translations (verse_id, translation_id, body)
select v.id, t.id, 'In the beginning God created the heaven and the earth.'
from public.verses v
cross join public.translations t
where v.osis_id = 'Gen.1.1' and t.slug = 'jps-1917';

insert into public.verse_translations (verse_id, translation_id, body)
select v.id, t.id, 'And the earth was waste and void.'
from public.verses v
cross join public.translations t
where v.osis_id = 'Gen.1.2' and t.slug = 'jps-1917';

insert into public.verse_tokens (verse_id, position, surface, lemma, gloss, morph_code)
select id, 0, 'בראשית', 'ראשית', 'beginning', 'HNcfsa'
from public.verses
where osis_id = 'Gen.1.1';

reset role;

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
select set_config('request.jwt.claims', '{"email":"owner@example.com"}', false);
set role authenticated;

insert into public.projects (slug, title, owner_id)
values ('numash', 'Numash', '11111111-1111-4111-8111-111111111111');

insert into public.project_books (project_id, book_id)
select p.id, b.id
from public.projects p
cross join public.books b
where p.slug = 'numash' and b.osis_code = 'Gen';

insert into public.project_invites (project_id, email, role, invited_by)
select id, 'editor@example.com', 'editor', '11111111-1111-4111-8111-111111111111'
from public.projects where slug = 'numash';

insert into public.project_invites (project_id, email, role, invited_by)
select id, 'viewer@example.com', 'viewer', '11111111-1111-4111-8111-111111111111'
from public.projects where slug = 'numash';

insert into public.project_invites (project_id, email, role, invited_by)
select id, 'stranger@example.com', 'viewer', '11111111-1111-4111-8111-111111111111'
from public.projects where slug = 'numash';

insert into public.project_invites (project_id, email, role, invited_by)
select id, 'auto@example.com', 'editor', '11111111-1111-4111-8111-111111111111'
from public.projects where slug = 'numash';

do $$
begin
  insert into public.project_invites (project_id, email, role, invited_by)
  select id, 'nope@example.com', 'commenter', '11111111-1111-4111-8111-111111111111'
  from public.projects where slug = 'numash';
  raise exception 'commenter invite was stored';
exception
  when check_violation then
    null;
end $$;

reset role;

-- An outside invite stays open until the current legal documents are accepted.
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"editor@example.com"}', false);
set role authenticated;

do $$
declare
  accepted integer;
begin
  accepted := public.accept_my_invites();
  if accepted <> 0 then
    raise exception 'accept_my_invites ran before legal acceptance: %', accepted;
  end if;

  begin
    perform public.accept_project_invite(i.token)
    from public.project_invites i
    where i.email = 'editor@example.com';
    raise exception 'invite accepted before legal acceptance';
  exception
    when others then
      if sqlerrm = 'invite accepted before legal acceptance'
        or sqlerrm not like '%legal acceptance required%' then
        raise;
      end if;
  end;

  if (
    select i.accepted_at
    from public.project_invites i
    where i.email = 'editor@example.com'
  ) is not null then
    raise exception 'editor invite was marked accepted before legal acceptance';
  end if;
end $$;

reset role;
set role service_role;

insert into public.legal_acceptances (user_id, slug, version)
select u.id, d.slug, d.version
from (
  values
    ('22222222-2222-4222-8222-222222222222'::uuid),
    ('44444444-4444-4444-8444-444444444444'::uuid),
    ('66666666-6666-4666-8666-666666666666'::uuid)
) as u(id)
cross join public.legal_documents d
where d.requires_acceptance
  and (d.slug, d.published_at) in (
    select latest.slug, max(latest.published_at)
    from public.legal_documents latest
    where latest.requires_acceptance
    group by latest.slug
  );

reset role;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"editor@example.com"}', false);
set role authenticated;
select public.accept_project_invite(token)
from public.project_invites
where email = 'editor@example.com';
reset role;

select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', false);
select set_config('request.jwt.claims', '{"email":"viewer@example.com"}', false);
set role authenticated;
select public.accept_project_invite(token)
from public.project_invites
where email = 'viewer@example.com';
reset role;

select set_config(
  'smoke.stranger_token',
  (select token from public.project_invites where email = 'stranger@example.com'),
  false
);
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
select set_config('request.jwt.claims', '{"email":"outsider@example.com"}', false);
set role authenticated;

do $$
begin
  perform public.accept_project_invite(current_setting('smoke.stranger_token'));
  raise exception 'outsider accepted a stranger invite';
exception
  when others then
    if sqlerrm = 'outsider accepted a stranger invite'
      or sqlerrm not like '%invite email does not match%' then
      raise;
    end if;
end $$;

do $$
begin
  if (select count(*) from public.projects) <> 0 then
    raise exception 'outsider can see projects';
  end if;
  if (select count(*) from public.verses) <> 2 then
    raise exception 'reference verses should stay public';
  end if;
end $$;

reset role;

select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', false);
select set_config('request.jwt.claims', '{"email":"auto@example.com"}', false);
set role authenticated;

do $$
declare
  accepted integer;
begin
  accepted := public.accept_my_invites();
  if accepted <> 1 then
    raise exception 'accept_my_invites returned %', accepted;
  end if;
  if (
    select role from public.project_members
    where user_id = '66666666-6666-4666-8666-666666666666'
  ) <> 'editor' then
    raise exception 'automatic invite did not grant edit access';
  end if;
end $$;

reset role;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"editor@example.com"}', false);
set role authenticated;

do $$
declare
  inserted integer;
  updated integer;
begin
  inserted := public.seed_project_book(
    (select id from public.projects where slug = 'numash'),
    (select id from public.books where osis_code = 'Gen')
  );
  if inserted <> 2 then
    raise exception 'seed inserted % verses', inserted;
  end if;
  inserted := public.seed_project_book(
    (select id from public.projects where slug = 'numash'),
    (select id from public.books where osis_code = 'Gen')
  );
  if inserted <> 0 then
    raise exception 'second seed inserted % verses', inserted;
  end if;

  update public.projects
  set description = 'Edited by an editor'
  where slug = 'numash';
  get diagnostics updated = row_count;
  if updated <> 1 then
    raise exception 'editor could not update the project';
  end if;
end $$;

insert into public.commentaries (
  project_id, verse_id, author_id, sort_order, kind, lemma, body
)
select p.id, v.id, '22222222-2222-4222-8222-222222222222', 0, 'lemma', 'In the beginning',
  'The opening words.{{fn:1}}'
from public.projects p
cross join public.verses v
where p.slug = 'numash' and v.osis_id = 'Gen.1.1';

insert into public.commentary_footnotes (commentary_id, sort_order, body)
select c.id, 1, 'Genesis 1:1'
from public.commentaries c
where c.lemma = 'In the beginning';

update public.project_verse_translations
set body = 'In the beginning God created the sky and the earth.'
where verse_id = (select id from public.verses where osis_id = 'Gen.1.1');

insert into public.articles (project_id, author_id, title, sort_order, body)
select id, '22222222-2222-4222-8222-222222222222', 'The Birth of Jesus', 0, 'Section one.{{fn:1}}'
from public.projects where slug = 'numash';

reset role;

select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', false);
select set_config('request.jwt.claims', '{"email":"viewer@example.com"}', false);
set role authenticated;

do $$
declare
  updated integer;
begin
  if (select count(*) from public.commentaries) <> 1 then
    raise exception 'viewer cannot read the commentary';
  end if;
  if (select count(*) from public.verse_tokens) <> 1 then
    raise exception 'viewer cannot read word study tokens';
  end if;
  if (select description from public.projects where slug = 'numash') <> 'Edited by an editor' then
    raise exception 'viewer cannot read the project';
  end if;

  update public.projects set description = 'viewer rewrite' where slug = 'numash';
  get diagnostics updated = row_count;
  if updated <> 0 then
    raise exception 'viewer edited the project';
  end if;

  update public.project_verse_translations
  set body = 'changed by a viewer'
  where project_id = (select id from public.projects where slug = 'numash');
  get diagnostics updated = row_count;
  if updated <> 0 then
    raise exception 'viewer edited the translation';
  end if;

  update public.commentaries set body = 'taken over' where lemma = 'In the beginning';
  get diagnostics updated = row_count;
  if updated <> 0 then
    raise exception 'viewer rewrote a commentary';
  end if;

  begin
    insert into public.verse_tokens (verse_id, position, surface)
    select id, 2, 'א'
    from public.verses
    where osis_id = 'Gen.1.1';
    raise exception 'viewer inserted a word study token';
  exception
    when insufficient_privilege then
      null;
  end;
end $$;

do $$
begin
  perform public.seed_project_book(
    (select id from public.projects where slug = 'numash'),
    (select id from public.books where osis_code = 'Gen')
  );
  raise exception 'viewer was allowed to seed';
exception
  when others then
    if sqlerrm = 'viewer was allowed to seed'
      or sqlerrm not like '%not allowed%' then
      raise;
    end if;
end $$;

do $$
begin
  insert into public.commentaries (
    project_id, verse_id, author_id, sort_order, kind, body
  )
  select p.id, v.id, '44444444-4444-4444-8444-444444444444', 1, 'note', 'A viewer note.'
  from public.projects p
  cross join public.verses v
  where p.slug = 'numash' and v.osis_id = 'Gen.1.1';
  raise exception 'viewer created a commentary';
exception
  when insufficient_privilege then
    null;
end $$;

do $$
begin
  insert into public.articles (project_id, author_id, title, sort_order, body)
  select id, '44444444-4444-4444-8444-444444444444', 'Not allowed', 0, 'A viewer wrote an article.'
  from public.projects where slug = 'numash';
  raise exception 'viewer created an article';
exception
  when insufficient_privilege then
    null;
end $$;

reset role;

set role anon;

do $$
begin
  if (select count(*) from public.verses) <> 2 then
    raise exception 'anon cannot read scripture';
  end if;
  if (select gloss from public.verse_tokens where surface = 'בראשית') <> 'beginning' then
    raise exception 'anon cannot read word study tokens';
  end if;
  begin
    insert into public.verse_tokens (verse_id, position, surface)
    select id, 1, 'ב'
    from public.verses
    where osis_id = 'Gen.1.1';
    raise exception 'anon inserted a word study token';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform 1 from public.commentaries;
    raise exception 'anon can read project notes';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform public.accept_my_invites();
    raise exception 'anon executed accept_my_invites';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform public.accept_project_invite('not-a-real-token');
    raise exception 'anon executed accept_project_invite';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform public.seed_project_book(1, 1);
    raise exception 'anon executed seed_project_book';
  exception
    when insufficient_privilege then
      null;
  end;
end $$;

reset role;

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
select set_config('request.jwt.claims', '{"email":"owner@example.com"}', false);
set role authenticated;

do $$
begin
  if (
    select body from public.project_verse_translations pvt
    join public.verses v on v.id = pvt.verse_id
    where v.osis_id = 'Gen.1.1'
  ) <> 'In the beginning God created the sky and the earth.' then
    raise exception 'editor translation edit did not stick';
  end if;
  if (select count(*) from public.commentary_footnotes) <> 1 then
    raise exception 'editor footnote is missing';
  end if;

  delete from public.project_members
  where user_id = '11111111-1111-4111-8111-111111111111';
  raise exception 'last owner was removed';
exception
  when others then
    if sqlerrm = 'last owner was removed'
      or sqlerrm not like '%project must keep an owner%' then
      raise;
    end if;
end $$;

-- #237: authenticated owners cannot directly delete an existing shared project.
do $$ begin
  begin
    delete from public.projects where slug = 'numash';
    raise exception 'owner was allowed to directly delete a shared project';
  exception when insufficient_privilege then null;
  end;
  if not exists (select 1 from public.projects where slug = 'numash') then
    raise exception 'shared project disappeared';
  end if;
end $$;

-- Disposable maintenance cleanup is still possible with privileged access.
reset role;
delete from public.projects where slug = 'numash';

do $$
begin
  if (select count(*) from public.projects) <> 0 then
    raise exception 'project delete left a project row';
  end if;
  if (select count(*) from public.commentaries) <> 0 then
    raise exception 'project delete left commentaries';
  end if;
  if (select count(*) from public.verses) <> 2 then
    raise exception 'project delete removed scripture';
  end if;
  if (select count(*) from public.books) < 66 then
    raise exception 'project delete removed the book catalog';
  end if;
end $$;

-- Talmud-shaped outline: edition → order → tractate → chapter → mishnah → line.
-- This has to work without a book, chapter, or verse row.
set role service_role;

insert into public.works (
  slug, title, language_code, direction, license, source_url, attribution, sort_order
) values (
  'bavli',
  'Babylonian Talmud',
  'he',
  'rtl',
  'pending',
  'https://example.com/bavli',
  'Outline fixture only. No Talmud text is imported.',
  3
);

do $$
declare
  work bigint;
  edition bigint;
  seder bigint;
  tractate bigint;
  chapter bigint;
  mishnah bigint;
  line bigint;
  levels integer;
begin
  select id into work from public.works where slug = 'bavli';

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, null, 'edition', 'vilna', 'Vilna', 1)
  returning id into edition;

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, edition, 'order', 'moed', 'Moed', 1)
  returning id into seder;

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, seder, 'tractate', 'shabbat', 'Shabbat', 1)
  returning id into tractate;

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, tractate, 'chapter', '1', 'Chapter 1', 1)
  returning id into chapter;

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, chapter, 'mishnah', '1', 'Mishnah 1', 1)
  returning id into mishnah;

  insert into public.sections (work_id, parent_id, kind, slug, title, sort_order)
  values (work, mishnah, 'line', '1', 'Line 1', 1)
  returning id into line;

  with recursive chain as (
    select id, parent_id, 1 as depth
    from public.sections
    where id = line
    union all
    select s.id, s.parent_id, chain.depth + 1
    from public.sections s
    join chain on s.id = chain.parent_id
  )
  select max(chain.depth) into levels from chain;

  if levels <> 6 then
    raise exception 'section tree depth was %, expected 6', levels;
  end if;

  insert into public.section_texts (section_id, language_code, direction, body)
  values (line, 'he', 'rtl', 'טקסט לדוגמה'), (line, 'en', 'ltr', 'Fixture section text');

  begin
    update public.sections set work_id = (select id from public.works where slug = 'tanakh'), sort_order = 9000
    where id = edition;
    raise exception 'moving a parent orphaned a section in its old work';
  exception
    when foreign_key_violation then null;
  end;

  begin
    update public.sections set parent_id = line where id = edition;
    raise exception 'section cycle was accepted';
  exception
    when others then
      if sqlerrm = 'section cycle was accepted'
        or sqlerrm not like '%section parent cycle%' then
        raise;
      end if;
  end;

  begin
    update public.sections
    set work_id = (select id from public.works where slug = 'tanakh')
    where id = line;
    raise exception 'cross-work section was accepted';
  exception
    when others then
      if sqlerrm = 'cross-work section was accepted'
        or sqlerrm not like '%another work%' then
        raise;
      end if;
  end;
end $$;

reset role;
set role anon;

do $$
begin
  -- The migration also seeds the 54 parashot. The six rows here are the test tree.
  if (select count(*) from public.sections where kind <> 'parashah') <> 6 then
    raise exception 'anonymous client cannot read the section tree';
  end if;
  if jsonb_array_length(public.read_section_path(
    (select id from public.works where slug = 'bavli'), array['vilna','moed','shabbat','1','1','1']
  )) <> 6 then
    raise exception 'anonymous section breadcrumb path lost levels';
  end if;
  if public.read_section_path(
    (select id from public.works where slug = 'bavli'), array['vilna','shabbat','1']
  ) <> '[]'::jsonb then
    raise exception 'partial or nonparent section path was accepted';
  end if;
  if (select count(*) from public.section_texts) <> 2 then
    raise exception 'anonymous client cannot read both section languages';
  end if;
  begin
    update public.section_texts set body = 'Invalid anonymous write';
    raise exception 'anonymous client modified section content';
  exception
    when insufficient_privilege then null;
  end;
  if (select count(*) from public.categories where parent_id is null) <> 12 then
    raise exception 'anonymous client cannot read categories';
  end if;
  if (select count(*) from public.category_religions) <> 17 then
    raise exception 'anonymous client cannot read category religions';
  end if;
  if exists (select 1 from public.books where category_id is null) then
    raise exception 'a book is missing its category';
  end if;
end $$;

do $$
begin
  perform 1 from public.user_library_items;
  raise exception 'anonymous client read library items';
exception
  when insufficient_privilege then
    null;
end $$;

reset role;
set role service_role;

insert into public.user_library_items (user_id, book_id, action)
select '22222222-2222-4222-8222-222222222222', id, 'include'
from public.books
where slug = 'exodus';

-- Retired library preferences are now client-read-only; create both legacy rows
-- as service_role, then confirm existing per-user reads remain isolated.
insert into public.user_library_items (user_id, book_id, action)
select '11111111-1111-4111-8111-111111111111', id, 'exclude'
from public.books
where slug = 'genesis';

reset role;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
set role authenticated;

do $$
begin
  if (select count(*) from public.user_library_items) <> 1 then
    raise exception 'library rows leaked across users';
  end if;
  if (select action from public.user_library_items) <> 'exclude' then
    raise exception 'library row was not the caller''s own exclude';
  end if;
end $$;

do $$
begin
  insert into public.user_library_items (user_id, book_id, action)
  select '22222222-2222-4222-8222-222222222222', id, 'include'
  from public.books
  where slug = 'leviticus';
  raise exception 'cross-user library insert was accepted';
exception
  when insufficient_privilege then null;
end $$;

reset role;

-- Legal pages are public. Acceptance rows are visible only to the person who accepted.
set role anon;

do $$
begin
  if (select count(distinct slug) from public.legal_documents) <> 4 or not exists (
    select 1 from public.legal_documents where slug = 'privacy' and version = '2026-12-15.1'
  ) then
    raise exception 'anonymous client cannot read the public legal documents';
  end if;
  begin
    perform 1 from public.legal_acceptances;
    raise exception 'anonymous client can read legal acceptances';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    insert into public.legal_acceptances (user_id, slug, version)
    select '22222222-2222-4222-8222-222222222222', slug, version
    from public.legal_documents
    where slug = 'terms';
    raise exception 'anonymous client inserted an acceptance';
  exception
    when insufficient_privilege then
      null;
    when others then
      if sqlerrm = 'anonymous client inserted an acceptance' then
        raise;
      end if;
  end;
end $$;

reset role;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"editor@example.com"}', false);
set role authenticated;

do $$
begin
  if (select count(*) from public.legal_acceptances) <> 3 then
    raise exception 'editor acceptance visibility was %', (select count(*) from public.legal_acceptances);
  end if;
  if (
    select count(*)
    from public.legal_acceptances
    where user_id <> (select auth.uid())
  ) <> 0 then
    raise exception 'editor read another user acceptance';
  end if;
  begin
    insert into public.legal_acceptances (user_id, slug, version)
    select '66666666-6666-4666-8666-666666666666', slug, version
    from public.legal_documents
    where slug = 'terms';
    raise exception 'editor inserted another user acceptance';
  exception
    when others then
      if sqlerrm = 'editor inserted another user acceptance'
        or sqlerrm not like '%row-level security%' then
        raise;
      end if;
  end;
end $$;

reset role;

-- Profiles are visible and writable only by the account that owns the row.
-- Religion on another account must stay hidden.

insert into auth.users (id, raw_user_meta_data) values
  (
    '77777777-7777-4777-8777-777777777777',
    '{"full_name":"  Rivka   Cohen  ","religion":"Jewish","profile_details_seen":"true"}'::jsonb
  ),
  (
    '88888888-8888-4888-8888-888888888888',
    '{"full_name":"   ","religion":"Jedi"}'::jsonb
  );

do $$
declare
  row public.profiles%rowtype;
begin
  select * into row from public.profiles where id = '77777777-7777-4777-8777-777777777777';
  if row.full_name is distinct from 'Rivka Cohen' then
    raise exception 'trigger did not copy the display name, got %', row.full_name;
  end if;
  if row.religion is distinct from 'Jewish' then
    raise exception 'trigger did not copy religion, got %', row.religion;
  end if;
  if row.details_prompted_at is null then
    raise exception 'signup should mark the profile prompt seen';
  end if;

  select * into row from public.profiles where id = '88888888-8888-4888-8888-888888888888';
  if row.full_name is not null or row.religion is not null then
    raise exception 'invalid signup metadata was stored';
  end if;
  if row.details_prompted_at is not null then
    raise exception 'a blank signup should still be prompted';
  end if;

  if (select count(*) from public.profiles where id = '22222222-2222-4222-8222-222222222222') <> 1 then
    raise exception 'an existing account did not get a profile row';
  end if;
end $$;

set role anon;

do $$
begin
  begin
    perform 1 from public.profiles;
    raise exception 'anonymous client can read profiles';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    insert into public.profiles (id) values ('77777777-7777-4777-8777-777777777777');
    raise exception 'anonymous client inserted a profile';
  exception
    when insufficient_privilege then
      null;
    when others then
      if sqlerrm = 'anonymous client inserted a profile' then
        raise;
      end if;
  end;
end $$;

reset role;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"editor@example.com"}', false);
set role authenticated;

do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'profile visibility was %', (select count(*) from public.profiles);
  end if;
  if (select count(*) from public.profiles where religion = 'Jewish') <> 0 then
    raise exception 'another account religion was visible';
  end if;
  if (select count(*) from public.profiles where id <> (select auth.uid())) <> 0 then
    raise exception 'editor read another profile';
  end if;

  update public.profiles
  set full_name = 'Editor Name'
  where id = (select auth.uid());
  if not found then
    raise exception 'could not update own profile';
  end if;

  update public.profiles
  set full_name = 'Stolen'
  where id = '77777777-7777-4777-8777-777777777777';
  if found then
    raise exception 'updated another profile';
  end if;

  begin
    update public.profiles
    set religion = 'Jedi'
    where id = (select auth.uid());
    raise exception 'invalid religion was stored';
  exception
    when check_violation then
      null;
  end;

  begin
    update public.profiles
    set reader_prefs = '[]'::jsonb
    where id = (select auth.uid());
    raise exception 'array prefs were stored';
  exception
    when check_violation then
      null;
  end;

  update public.profiles
  set reader_prefs = '{"theme":"dark"}'::jsonb
  where id = (select auth.uid());
  if not found then
    raise exception 'could not store reader prefs';
  end if;

  begin
    update public.profiles
    set id = '77777777-7777-4777-8777-777777777777'
    where id = (select auth.uid());
    raise exception 'profile id change was accepted';
  exception
    when others then
      if sqlerrm = 'profile id change was accepted'
        or sqlerrm not like '%profile id cannot be changed%' then
        raise;
      end if;
  end;
end $$;

reset role;
