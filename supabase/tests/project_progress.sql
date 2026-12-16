-- Run after rls_smoke.sql so Genesis 1:1–2 and test actors already exist.
begin;

insert into public.chapters (book_id, number)
select id, 2 from public.books where osis_code = 'Gen'
union all
select id, 1 from public.books where osis_code = 'Matt';

insert into public.verses (chapter_id, number, suffix, osis_id, original_text)
select ch.id, v.number, v.suffix, v.osis_id, 'fixture'
from (values ('Gen', 1, 3, '', 'Gen.1.3'), ('Gen', 1, 3, 'a', 'Gen.1.3a'),
             ('Gen', 1, 4, '', 'Gen.1.4'), ('Gen', 2, 1, '', 'Gen.2.1'),
             ('Matt', 1, 1, '', 'Matt.1.1')) v(book, chapter, number, suffix, osis_id)
join public.books b on b.osis_code = v.book
join public.chapters ch on ch.book_id = b.id and ch.number = v.chapter;

insert into public.projects (slug, title, owner_id)
values ('progress-fixture', 'Progress fixture', '11111111-1111-4111-8111-111111111111'),
       ('progress-empty', 'Empty progress fixture', '22222222-2222-4222-8222-222222222222');
insert into public.project_members (project_id, user_id, role)
select id, '44444444-4444-4444-8444-444444444444', 'viewer' from public.projects where slug = 'progress-fixture';
select set_config('drashx.progress_fixture', id::text, true) from public.projects where slug = 'progress-fixture';
select set_config('drashx.progress_empty', id::text, true) from public.projects where slug = 'progress-empty';

insert into public.commentaries (project_id, verse_id, end_verse_id, author_id, sort_order, body)
select p.id, start_v.id, end_v.id, p.owner_id, n.ord, n.body
from (values
  (0, 'Gen.1.1', 'Gen.1.3', 'Valid span'),
  (1, 'Gen.1.2', 'Gen.1.3', 'Overlap'),
  (2, 'Gen.1.3', null, 'Duplicate'),
  (3, 'Gen.1.1', 'Gen.2.1', 'Invalid cross-chapter span'),
  (4, 'Gen.1.3', 'Gen.1.1', 'Invalid backwards span')
) n(ord, start_id, end_id, body)
join public.verses start_v on start_v.osis_id = n.start_id
left join public.verses end_v on end_v.osis_id = n.end_id
join public.projects p on p.slug = 'progress-fixture';

insert into public.project_commentary_discussions (commentary_id, author_id, body, resolved_at)
select c.id, c.author_id, 'Reply ' || n.ord, case when n.ord = 2 then now() end
from public.commentaries c cross join generate_series(0, 2) n(ord) where c.body = 'Valid span';

insert into public.project_verse_translations (project_id, verse_id, body, updated_by, is_edited)
select p.id, v.id, 'Fixture translation', p.owner_id, t.edited
from (values ('progress-fixture', 'Gen.1.1', true),
             ('progress-fixture', 'Gen.1.2', false),
             ('progress-fixture', 'Matt.1.1', true),
             ('progress-empty', 'Gen.1.2', true)) t(slug, osis_id, edited)
join public.verses v on v.osis_id = t.osis_id
join public.projects p on p.slug = t.slug;

set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
do $$
declare
  stats jsonb := public.project_progress(current_setting('drashx.progress_fixture')::bigint);
  genesis jsonb;
  matthew jsonb;
begin
  select b into genesis from jsonb_array_elements(stats->'books') b where b->>'slug' = 'genesis';
  select b into matthew from jsonb_array_elements(stats->'books') b where b->>'slug' = 'matthew';
  if stats->'commentaries' is distinct from '5'::jsonb
    or stats->'unresolvedReplies' is distinct from '2'::jsonb
    or genesis->'covered' is distinct from '3'::jsonb
    or genesis->'total' is distinct from '6'::jsonb
    or genesis->'translated' is distinct from '1'::jsonb
    or genesis->'worked' is distinct from '3'::jsonb
    or matthew->'covered' is distinct from '0'::jsonb
    or matthew->'total' is distinct from '1'::jsonb
    or matthew->'worked' is distinct from '1'::jsonb
    or matthew->'translated' is distinct from '1'::jsonb then
    raise exception 'Incorrect member coverage or replies: %', stats;
  end if;
  if public.project_progress(current_setting('drashx.progress_empty')::bigint) is not null then
    raise exception 'Viewer can fetch another project';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
declare stats jsonb := public.project_progress(current_setting('drashx.progress_empty')::bigint);
begin
  if stats->'commentaries' is distinct from '0'::jsonb
    or stats->'unresolvedReplies' is distinct from '0'::jsonb
    or jsonb_array_length(stats->'books') is distinct from 2 then
    raise exception 'Empty project should still show zero-coverage books: %', stats;
  end if;
end $$;
set local role anon;
do $$
begin
  if has_function_privilege(current_user, 'public.project_progress(bigint)', 'execute') then
    raise exception 'Anonymous requests can call project progress';
  end if;
end $$;

rollback;
