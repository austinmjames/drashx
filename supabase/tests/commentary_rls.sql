-- Run after rls_smoke.sql has created the scripture and auth fixtures.
begin;
insert into public.projects (slug, title, owner_id)
values ('commentary-fixture', 'Commentary fixture', '11111111-1111-4111-8111-111111111111');
insert into public.project_members (project_id, user_id, role, access_level)
select id, member_id, role, level from public.projects
cross join (values
  ('22222222-2222-4222-8222-222222222222'::uuid, 'editor', null::text),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'viewer', 'reply_only')
) as actors(member_id, role, level)
where slug = 'commentary-fixture';
select set_config('drashx.commentary_fixture', id::text, true)
from public.projects where slug = 'commentary-fixture';

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
insert into public.project_introductions (project_id, body, body_doc)
values (current_setting('drashx.commentary_fixture')::bigint, 'Introduction', '{"type":"doc"}');
insert into public.project_verse_translation_footnotes (project_id, verse_id, sort_order, body)
select current_setting('drashx.commentary_fixture')::bigint, id, 1, 'Translation footnote'
from public.verses where osis_id = 'Gen.1.1';
update public.project_introductions set body = 'Updated introduction';

-- A real two-note reorder and a consultant posting/updating their own reply.
insert into public.commentaries(project_id, verse_id, author_id, sort_order, kind, title, body)
select current_setting('drashx.commentary_fixture')::bigint, id, auth.uid(), n.ordinal, 'lemma', n.title, n.title
from public.verses cross join (values (0, 'First note'), (1, 'Second note')) n(ordinal, title)
where osis_id = 'Gen.1.1';
do $$
declare ids bigint[]; vid bigint; pid bigint := current_setting('drashx.commentary_fixture')::bigint;
begin
  select id into vid from public.verses where osis_id='Gen.1.1';
  select array_agg(id order by sort_order) into ids from public.commentaries where project_id=pid and verse_id=vid;
  perform public.studio_reorder_commentary(pid, vid, array[ids[2],ids[1]]);
  if (select array_agg(id order by sort_order) from public.commentaries where project_id=pid and verse_id=vid)
    <> array[ids[2],ids[1]] then raise exception 'commentary reordering did not persist'; end if;
end $$;


select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
insert into public.project_commentary_discussions(commentary_id, author_id, body)
select id,auth.uid(),'Fixture reply' from public.commentaries
where project_id=current_setting('drashx.commentary_fixture')::bigint and title='First note';
update public.project_commentary_discussions set body='Edited fixture reply' where author_id=auth.uid() and body='Fixture reply';
do $$
begin
  if not exists (select 1 from public.project_commentary_discussions where author_id=auth.uid() and body='Edited fixture reply') then
    raise exception 'consultant could not edit their own reply';
  end if;
end $$;

do $$
begin
  if (select count(*) from public.project_introductions where body = 'Updated introduction') <> 1
    or (select count(*) from public.project_verse_translation_footnotes where body = 'Translation footnote') <> 1 then
    raise exception 'viewer cannot see project commentary content';
  end if;
  update public.project_introductions set body = 'Unauthorized change';
  if found then raise exception 'viewer could update introduction'; end if;
  delete from public.project_verse_translation_footnotes;
  if found then raise exception 'viewer could delete footnotes'; end if;
  begin
    insert into public.project_verse_translation_footnotes (project_id, verse_id, sort_order, body)
    select current_setting('drashx.commentary_fixture')::bigint, id, 2, 'Unauthorized addition'
    from public.verses where osis_id = 'Gen.1.1';
    raise exception 'viewer could add footnotes';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
do $$
begin
  if exists (select from public.project_introductions)
    or exists (select from public.project_verse_translation_footnotes) then
    raise exception 'non-member can see project commentary content';
  end if;
end $$;
rollback;
