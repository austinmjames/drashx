-- Run after rls_smoke.sql (reuses its users and Genesis fixtures).
begin;
insert into public.projects (slug, title, owner_id)
values ('english-test', 'Project English fixture', '11111111-1111-4111-8111-111111111111');
select set_config('drashx.fixture_project_id', (select id::text from public.projects where slug = 'english-test'), true);
insert into public.project_books (project_id, book_id)
select current_setting('drashx.fixture_project_id')::bigint, id from public.books where slug = 'genesis';
insert into public.project_members (project_id, user_id, role)
values (current_setting('drashx.fixture_project_id')::bigint, '22222222-2222-4222-8222-222222222222', 'editor'),
       (current_setting('drashx.fixture_project_id')::bigint, '44444444-4444-4444-8444-444444444444', 'viewer');
select set_config('drashx.fixture_verse_id', (select id::text from public.verses where osis_id = 'Gen.1.1'), true);
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
set local role authenticated;
select public.seed_project_book(current_setting('drashx.fixture_project_id')::bigint,
  (select id from public.books where slug = 'genesis'));
select public.save_project_english(current_setting('drashx.fixture_project_id')::bigint,
  'genesis', 1, current_setting('drashx.fixture_verse_id')::bigint, 'Project wording');

reset role;
set local role service_role;
update public.verse_translations t set body = 'Revised base ' || v.number
from public.verses v, public.translations l
where t.verse_id = v.id and t.translation_id = l.id
  and l.slug = 'jps-1917' and v.osis_id in ('Gen.1.1', 'Gen.1.2');
reset role;

set local role authenticated;
select public.seed_project_book(current_setting('drashx.fixture_project_id')::bigint,
  (select id from public.books where slug = 'genesis'));

do $$
declare
  p bigint := current_setting('drashx.fixture_project_id')::bigint;
begin
  if (select array_agg(english order by verse_number) from public.project_english_chapter(p, 'genesis', 1))
    is distinct from array['Project wording', 'Revised base 2'] then
    raise exception 'project override or unedited source text did not survive reseed';
  end if;
  if not exists (
    select 1 from public.project_verse_translations e join public.verses v on v.id = e.verse_id
    where project_id = p and v.osis_id = 'Gen.1.2' and not is_edited and body = 'Revised base 2'
  ) then
    raise exception 'unedited cached seed did not refresh';
  end if;
end;
$$;

-- Viewer reads the override but RLS prevents replacing or resetting it.
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
do $$
declare
  p bigint := current_setting('drashx.fixture_project_id')::bigint;
  v bigint := current_setting('drashx.fixture_verse_id')::bigint;
begin
  if (select english from public.project_english_chapter(p, 'genesis', 1) where verse_id = v)
    is distinct from 'Project wording' then
    raise exception 'viewer cannot see the override';
  end if;
  begin
    perform public.save_project_english(p, 'genesis', 1, v, null);
    raise exception 'viewer reset project English';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
declare
  p bigint := current_setting('drashx.fixture_project_id')::bigint;
  v bigint := current_setting('drashx.fixture_verse_id')::bigint;
begin
  perform public.save_project_english(p, 'genesis', 1, v, null);
  if not exists (
    select 1 from public.project_english_chapter(p, 'genesis', 1)
    where verse_id = v and not is_edited and english = 'Revised base 1'
  ) then
    raise exception 'reset did not return to current base English';
  end if;
end;
$$;
rollback;
