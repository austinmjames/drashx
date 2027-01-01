-- #278, AUS-240: leave_project keeps all work and offers no removal.
-- Runs after rls_smoke supplies the Genesis fixture. Synthetic data only; rolls back.
begin;

-- Regression: the database must not expose any way to remove work while leaving.
-- There is one exposed leave function and its private implementation, each with one argument, and no function
-- whose name suggests removing a member's work.
do $$
begin
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.proname ilike '%leave%') <> 2 then
    raise exception 'Expected one exposed wrapper and one private leave function';
  end if;
  if (select pronargs from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'leave_project') <> 1 then
    raise exception 'leave_project must take only the project id';
  end if;
  if (select prosecdef from pg_proc where oid='public.leave_project(bigint)'::regprocedure)
     or not (select prosecdef from pg_proc where oid='private.leave_project(bigint)'::regprocedure)
     or has_function_privilege('anon','public.leave_project(bigint)','execute')
     or has_function_privilege('anon','private.leave_project(bigint)','execute')
     or has_function_privilege('service_role','public.leave_project(bigint)','execute')
     or has_function_privilege('service_role','private.leave_project(bigint)','execute')
     or not has_function_privilege('authenticated','public.leave_project(bigint)','execute')
     or not has_function_privilege('authenticated','private.leave_project(bigint)','execute') then
    raise exception 'Unsafe leave privileges';
  end if;
  if exists (select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public', 'private')
               and (p.proname ilike '%remove%work%' or p.proname ilike '%purge%' or p.proname ilike '%erase%')) then
    raise exception 'A work-removal function exists; removal belongs to a later, separately reviewed change';
  end if;
end $$;

insert into auth.users(id) values
  ('a2780001-0000-4000-8000-000000000001'), -- owner
  ('a2780002-0000-4000-8000-000000000002'), -- leaver
  ('a2780003-0000-4000-8000-000000000003'), -- other collaborator
  ('a2780004-0000-4000-8000-000000000004'); -- outsider
insert into public.projects(slug, title, owner_id) values
  ('leave-fixture', 'Leave fixture', 'a2780001-0000-4000-8000-000000000001'),
  ('leave-other',   'Other project', 'a2780001-0000-4000-8000-000000000001');
insert into public.project_members(project_id, user_id, role)
select p.id, u.id, 'editor' from public.projects p
cross join (values ('a2780002-0000-4000-8000-000000000002'::uuid), ('a2780003-0000-4000-8000-000000000003'::uuid)) u(id)
where p.slug in ('leave-fixture', 'leave-other');

select set_config('drashx.p_main',  (select id::text from public.projects where slug='leave-fixture'), true);
select set_config('drashx.p_other', (select id::text from public.projects where slug='leave-other'), true);
select set_config('drashx.verse',   (select id::text from public.verses where osis_id='Gen.1.1'), true);

-- Work by the leaver and by another collaborator, including replies and notes.
insert into public.commentaries(project_id, verse_id, author_id, sort_order, body)
select current_setting('drashx.p_main')::bigint, current_setting('drashx.verse')::bigint, a, s, b from (values
  ('a2780002-0000-4000-8000-000000000002'::uuid, 0, 'Leaver note alone'),
  ('a2780002-0000-4000-8000-000000000002'::uuid, 1, 'Leaver note with reply'),
  ('a2780003-0000-4000-8000-000000000003'::uuid, 2, 'Other note')) v(a, s, b);
insert into public.commentary_footnotes(commentary_id, sort_order, body)
select id, 1, 'Leaver footnote' from public.commentaries where body = 'Leaver note with reply';
insert into public.project_commentary_discussions(commentary_id, author_id, body)
select id, 'a2780003-0000-4000-8000-000000000003', 'Other reply' from public.commentaries where body = 'Leaver note with reply';
insert into public.project_commentary_discussions(commentary_id, author_id, body)
select id, 'a2780002-0000-4000-8000-000000000002', 'Leaver reply' from public.commentaries where body = 'Other note';
insert into public.chapter_intro_articles(project_id, chapter_id, title, body)
select current_setting('drashx.p_main')::bigint, (select id from public.chapters order by id limit 1), 'Intro', 'Intro body';
insert into public.chapter_intro_notes(article_id, author_id, body)
select a.id, 'a2780002-0000-4000-8000-000000000002', 'Leaver intro note' from public.chapter_intro_articles a
where a.project_id = current_setting('drashx.p_main')::bigint;
insert into public.project_verse_translations(project_id, verse_id, body, updated_by)
values (current_setting('drashx.p_main')::bigint, current_setting('drashx.verse')::bigint, 'Edited translation', 'a2780002-0000-4000-8000-000000000002');
insert into public.commentaries(project_id, verse_id, author_id, sort_order, body)
values (current_setting('drashx.p_other')::bigint, current_setting('drashx.verse')::bigint, 'a2780002-0000-4000-8000-000000000002', 0, 'Other project note');

-- Snapshot of everything contributed, to compare after leaving.
create temp table before_leave as
select 'commentary' k, id::text i, author_id::text a, body from public.commentaries
union all select 'footnote', id::text, commentary_id::text, body from public.commentary_footnotes
union all select 'reply', id::text, author_id::text, body from public.project_commentary_discussions
union all select 'article', id::text, project_id::text, body from public.chapter_intro_articles
union all select 'intro note', id::text, author_id::text, body from public.chapter_intro_notes
union all select 'translation', verse_id::text, updated_by::text, body from public.project_verse_translations;
grant select on before_leave to authenticated;

set local role authenticated;

-- An owner cannot leave, and a non-member cannot call it.
select set_config('request.jwt.claim.sub', 'a2780001-0000-4000-8000-000000000001', true);
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint);
  raise exception 'Owner was allowed to leave';
exception when insufficient_privilege then
  if sqlerrm <> 'owners must transfer ownership before leaving' then raise; end if;
end $$;
-- A legacy/mismatched owner record may still have a non-owner membership. It must not leave.
reset role;
update public.project_members set role='owner' where project_id=current_setting('drashx.p_other')::bigint and user_id='a2780003-0000-4000-8000-000000000003';
update public.project_members set role='editor' where project_id=current_setting('drashx.p_other')::bigint and user_id='a2780001-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  perform public.leave_project(current_setting('drashx.p_other')::bigint);
  raise exception 'Canonical owner was allowed to leave with mismatched role';
exception when insufficient_privilege then
  if sqlerrm <> 'owners must transfer ownership before leaving' then raise; end if;
end $$;
reset role;
do $$ begin
  if not exists(select 1 from public.project_members where project_id=current_setting('drashx.p_other')::bigint and user_id='a2780001-0000-4000-8000-000000000001') then
    raise exception 'Canonical owner membership was removed';
  end if;
end $$;
update public.project_members set role='owner' where project_id=current_setting('drashx.p_other')::bigint and user_id='a2780001-0000-4000-8000-000000000001';
update public.project_members set role='editor' where project_id=current_setting('drashx.p_other')::bigint and user_id='a2780003-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2780004-0000-4000-8000-000000000004', true);
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint);
  raise exception 'Non-member was allowed to leave';
exception when insufficient_privilege then
  if sqlerrm <> 'not a project member' then raise; end if;
end $$;

-- Regression: removal is unavailable. Neither a positional nor a named remove
-- flag is accepted, and a failed attempt leaves the member and all work in place.
select set_config('request.jwt.claim.sub', 'a2780002-0000-4000-8000-000000000002', true);
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint, true);
  raise exception 'leave_project accepted a remove flag';
exception when undefined_function then null;
end $$;
do $$ begin
  perform public.leave_project(p_project_id => current_setting('drashx.p_main')::bigint, p_remove_work => true);
  raise exception 'leave_project accepted p_remove_work';
exception when undefined_function then null;
end $$;
do $$ begin
  if not exists (select from public.project_members where project_id = current_setting('drashx.p_main')::bigint and user_id = auth.uid()) then
    raise exception 'A rejected removal attempt changed membership';
  end if;
end $$;

-- A reply to the leaver's note is in their notifications until they leave.
do $$ begin
  if not exists (select from jsonb_array_elements(public.my_notifications(null,null,false,false,null,null,null,null,50)->'items') n
      where (n->>'project_id')::bigint = current_setting('drashx.p_main')::bigint) then
    raise exception 'The fixture has no notification to lose';
  end if;
end $$;

-- Leaving succeeds and reports only that the member left.
do $$
declare r jsonb;
begin
  r := public.leave_project(current_setting('drashx.p_main')::bigint);
  if r <> '{"left": true}'::jsonb then raise exception 'Unexpected result: %', r; end if;
end $$;

-- Trying again after a lost answer is refused, changes nothing, and the former member can see they are out.
do $$ begin
  perform public.leave_project(current_setting('drashx.p_main')::bigint);
  raise exception 'Left twice';
exception when insufficient_privilege then
  if sqlerrm <> 'not a project member' then raise; end if;
end $$;
do $$ begin
  if exists (select from public.project_members where project_id = current_setting('drashx.p_main')::bigint and user_id = auth.uid()) then
    raise exception 'A former member still reads a membership';
  end if;
  if exists (select from jsonb_array_elements(public.my_notifications(null,null,false,false,null,null,null,null,50)->'items') n
      where (n->>'project_id')::bigint = current_setting('drashx.p_main')::bigint) then
    raise exception 'A former member kept notifications from the project';
  end if;
end $$;

-- Access is gone: the former member can no longer read the project.
do $$ begin
  if exists (select from public.projects where id = current_setting('drashx.p_main')::bigint)
     or exists (select from public.commentaries where project_id = current_setting('drashx.p_main')::bigint) then
    raise exception 'A former member retained read access';
  end if;
  begin
    insert into public.commentaries(project_id, verse_id, author_id, sort_order, body)
    values (current_setting('drashx.p_main')::bigint, current_setting('drashx.verse')::bigint, auth.uid(), 9, 'Denied');
    raise exception 'A former member retained write access';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
do $$
begin
  -- Every contribution and its attribution is exactly as it was.
  if exists (
    (select * from before_leave where k = 'commentary' except select 'commentary', id::text, author_id::text, body from public.commentaries)
    union all (select * from before_leave where k = 'footnote' except select 'footnote', id::text, commentary_id::text, body from public.commentary_footnotes)
    union all (select * from before_leave where k = 'reply' except select 'reply', id::text, author_id::text, body from public.project_commentary_discussions)
    union all (select * from before_leave where k = 'article' except select 'article', id::text, project_id::text, body from public.chapter_intro_articles)
    union all (select * from before_leave where k = 'intro note' except select 'intro note', id::text, author_id::text, body from public.chapter_intro_notes)
    union all (select * from before_leave where k = 'translation' except select 'translation', verse_id::text, updated_by::text, body from public.project_verse_translations)
  ) then
    raise exception 'Leaving removed or changed contributions';
  end if;
  if (select count(*) from before_leave where k = 'commentary') <> (select count(*) from public.commentaries) then
    raise exception 'Commentary count changed';
  end if;
  if exists (select from public.project_members where project_id = current_setting('drashx.p_main')::bigint
             and user_id = 'a2780002-0000-4000-8000-000000000002') then
    raise exception 'Membership survived leaving';
  end if;
  -- Other projects and other collaborators are untouched.
  if not exists (select from public.project_members where project_id = current_setting('drashx.p_other')::bigint
                 and user_id = 'a2780002-0000-4000-8000-000000000002')
     or not exists (select from public.project_members where project_id = current_setting('drashx.p_main')::bigint
                    and user_id = 'a2780003-0000-4000-8000-000000000003') then
    raise exception 'Another membership changed';
  end if;
end $$;

rollback;
