-- Claude (#278): leave_project against synthetic users and fixtures only.
-- Runs after rls_smoke supplies the Genesis fixture; everything rolls back.
begin;

insert into auth.users(id) values
  ('a2780001-0000-4000-8000-000000000001'), -- owner
  ('a2780002-0000-4000-8000-000000000002'), -- leaver
  ('a2780003-0000-4000-8000-000000000003'), -- other collaborator
  ('a2780004-0000-4000-8000-000000000004'); -- outsider
insert into public.projects(slug, title, owner_id) values
  ('leave-fixture',  'Leave fixture',  'a2780001-0000-4000-8000-000000000001'),
  ('leave-keep',     'Keep fixture',   'a2780001-0000-4000-8000-000000000001'),
  ('leave-other',    'Other project',  'a2780001-0000-4000-8000-000000000001');
insert into public.project_members(project_id, user_id, role)
select p.id, u.id, 'editor' from public.projects p
cross join (values ('a2780002-0000-4000-8000-000000000002'::uuid), ('a2780003-0000-4000-8000-000000000003'::uuid)) u(id)
where p.slug in ('leave-fixture', 'leave-keep', 'leave-other');

select set_config('drashx.p_main',  (select id::text from public.projects where slug='leave-fixture'), true);
select set_config('drashx.p_keep',  (select id::text from public.projects where slug='leave-keep'), true);
select set_config('drashx.p_other', (select id::text from public.projects where slug='leave-other'), true);
select set_config('drashx.verse',   (select id::text from public.verses where osis_id='Gen.1.1'), true);

-- Commentary: C1 leaver, no replies; C2 leaver with a reply by the other
-- collaborator; C3 other collaborator with a reply by the leaver; C4 other only.
insert into public.commentaries(project_id, verse_id, author_id, sort_order, body)
select current_setting('drashx.p_main')::bigint, current_setting('drashx.verse')::bigint, a, s, b from (values
  ('a2780002-0000-4000-8000-000000000002'::uuid, 0, 'C1 leaver alone'),
  ('a2780002-0000-4000-8000-000000000002'::uuid, 1, 'C2 leaver with reply'),
  ('a2780003-0000-4000-8000-000000000003'::uuid, 2, 'C3 other with leaver reply'),
  ('a2780003-0000-4000-8000-000000000003'::uuid, 3, 'C4 other alone')) v(a, s, b);
insert into public.commentary_footnotes(commentary_id, sort_order, body)
select id, 1, 'Footnote on C2' from public.commentaries where body = 'C2 leaver with reply';
insert into public.project_commentary_discussions(commentary_id, author_id, body)
select id, 'a2780003-0000-4000-8000-000000000003', 'Reply by other on C2' from public.commentaries where body = 'C2 leaver with reply';
insert into public.project_commentary_discussions(commentary_id, author_id, body)
select id, 'a2780002-0000-4000-8000-000000000002', 'Reply by leaver on C3' from public.commentaries where body = 'C3 other with leaver reply';

-- Keep-mode fixture and an unrelated project that must never change.
insert into public.commentaries(project_id, verse_id, author_id, sort_order, body) values
  (current_setting('drashx.p_keep')::bigint,  current_setting('drashx.verse')::bigint, 'a2780002-0000-4000-8000-000000000002', 0, 'Keep mode note'),
  (current_setting('drashx.p_other')::bigint, current_setting('drashx.verse')::bigint, 'a2780002-0000-4000-8000-000000000002', 0, 'Other project note');

-- Introduction notes: N1 leaver leaf, N2 leaver with a reply by the other, N3 other.
insert into public.chapter_intro_articles(project_id, chapter_id, title, body)
select current_setting('drashx.p_main')::bigint, (select id from public.chapters order by id limit 1), 'Intro', 'Intro body';
insert into public.chapter_intro_notes(article_id, author_id, body)
select a.id, v.a, v.b from public.chapter_intro_articles a
cross join (values ('a2780002-0000-4000-8000-000000000002'::uuid, 'N1 leaver leaf'),
                   ('a2780002-0000-4000-8000-000000000002'::uuid, 'N2 leaver with reply'),
                   ('a2780003-0000-4000-8000-000000000003'::uuid, 'N3 other')) v(a, b)
where a.project_id = current_setting('drashx.p_main')::bigint;
insert into public.chapter_intro_notes(article_id, parent_id, author_id, body)
select article_id, id, 'a2780003-0000-4000-8000-000000000003', 'Reply by other on N2' from public.chapter_intro_notes where body = 'N2 leaver with reply';

-- Translation text last edited by the leaver: cannot be attributed, so it stays.
insert into public.project_verse_translations(project_id, verse_id, body, updated_by)
values (current_setting('drashx.p_main')::bigint, current_setting('drashx.verse')::bigint, 'Edited translation', 'a2780002-0000-4000-8000-000000000002');

set local role authenticated;

-- An owner cannot leave, and a non-member cannot call it.
select set_config('request.jwt.claim.sub', 'a2780001-0000-4000-8000-000000000001', true);
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint, false);
  raise exception 'Owner was allowed to leave';
exception when insufficient_privilege then
  if sqlerrm <> 'owners must transfer ownership before leaving' then raise; end if;
end $$;
select set_config('request.jwt.claim.sub', 'a2780004-0000-4000-8000-000000000004', true);
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint, false);
  raise exception 'Non-member was allowed to leave';
exception when insufficient_privilege then
  if sqlerrm <> 'not a project member' then raise; end if;
end $$;

-- A dry run previews the removal and changes nothing.
select set_config('request.jwt.claim.sub', 'a2780002-0000-4000-8000-000000000002', true);
do $$
declare r jsonb;
begin
  r := public.leave_project(current_setting('drashx.p_main')::bigint, true, true);
  if (r->>'left')::boolean or not (r->>'dry_run')::boolean then raise exception 'Dry run reported a change: %', r; end if;
  if (r->>'commentaries_removed')::int <> 1 or (r->>'commentaries_placeholdered')::int <> 1
     or (r->>'replies_removed')::int <> 1 or (r->>'intro_notes_removed')::int <> 1
     or (r->>'intro_notes_placeholdered')::int <> 1 or (r->>'translations_not_removed')::int <> 1 then
    raise exception 'Unexpected preview: %', r;
  end if;
  if (select count(*) from public.commentaries where project_id = current_setting('drashx.p_main')::bigint) <> 4
     or not exists (select from public.project_members where project_id = current_setting('drashx.p_main')::bigint and user_id = auth.uid()) then
    raise exception 'Dry run changed data or membership';
  end if;
end $$;

-- Default leave keeps all work and attribution; access is revoked.
do $$
declare r jsonb;
begin
  r := public.leave_project(current_setting('drashx.p_keep')::bigint, false);
  if not (r->>'left')::boolean then raise exception 'Leave did not report success: %', r; end if;
end $$;
reset role;
do $$ begin
  if not exists (select from public.commentaries where body = 'Keep mode note' and author_id = 'a2780002-0000-4000-8000-000000000002') then
    raise exception 'Default leave removed or reattributed contributions';
  end if;
  if exists (select from public.project_members where project_id = current_setting('drashx.p_keep')::bigint and user_id = 'a2780002-0000-4000-8000-000000000002') then
    raise exception 'Membership survived leaving';
  end if;
end $$;

-- Leave and remove my work.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2780002-0000-4000-8000-000000000002', true);
select public.leave_project(current_setting('drashx.p_main')::bigint, true);
reset role;
do $$
declare p bigint := current_setting('drashx.p_main')::bigint;
begin
  if exists (select from public.commentaries where body = 'C1 leaver alone') then raise exception 'Unreplied note was kept'; end if;
  if not exists (select from public.commentaries where project_id = p and body = 'This note was removed by its author.') then
    raise exception 'Replied-to note was not replaced by a placeholder';
  end if;
  if exists (select from public.commentary_footnotes f join public.commentaries c on c.id = f.commentary_id
             where c.body = 'This note was removed by its author.') then
    raise exception 'Placeholder kept the removed footnotes';
  end if;
  if not exists (select from public.project_commentary_discussions where body = 'Reply by other on C2') then
    raise exception 'Another collaborator''s reply was removed';
  end if;
  if exists (select from public.project_commentary_discussions where body = 'Reply by leaver on C3') then
    raise exception 'Leaver''s own reply was kept';
  end if;
  if not exists (select from public.commentaries where body in ('C3 other with leaver reply', 'C4 other alone') group by () having count(*) = 2) then
    raise exception 'Another collaborator''s note changed';
  end if;
  if exists (select from public.chapter_intro_notes where body = 'N1 leaver leaf') then raise exception 'Leaf intro note was kept'; end if;
  if not exists (select from public.chapter_intro_notes where body = 'This note was removed by its author.' and author_id is null)
     or not exists (select from public.chapter_intro_notes where body = 'Reply by other on N2')
     or not exists (select from public.chapter_intro_notes where body = 'N3 other') then
    raise exception 'Intro notes were not handled conservatively';
  end if;
  if not exists (select from public.project_verse_translations where project_id = p and body = 'Edited translation')
     or not exists (select from public.chapter_intro_articles where project_id = p and body = 'Intro body') then
    raise exception 'Translation or article text was removed without reliable authorship';
  end if;
  if exists (select from public.project_members where project_id = p and user_id = 'a2780002-0000-4000-8000-000000000002') then
    raise exception 'Membership survived leaving';
  end if;
  if not exists (select from public.commentaries where project_id = current_setting('drashx.p_other')::bigint and body = 'Other project note')
     or not exists (select from public.project_members where project_id = current_setting('drashx.p_other')::bigint and user_id = 'a2780002-0000-4000-8000-000000000002') then
    raise exception 'Another project changed';
  end if;
end $$;

-- After leaving, access is gone.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2780002-0000-4000-8000-000000000002', true);
do $$ begin
  if exists (select from public.projects where id = current_setting('drashx.p_main')::bigint)
     or exists (select from public.commentaries where project_id = current_setting('drashx.p_main')::bigint) then
    raise exception 'A former member retained read access';
  end if;
end $$;

rollback;
