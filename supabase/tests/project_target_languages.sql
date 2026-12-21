begin;
insert into auth.users (id) values
  ('19211111-1111-4111-8111-111111111111'),
  ('19222222-2222-4222-8222-222222222222')
on conflict do nothing;
insert into public.projects (slug, title, owner_id)
values ('language-fixture', 'Language fixture', '19211111-1111-4111-8111-111111111111');
insert into public.project_members (project_id, user_id, role)
select id, '19222222-2222-4222-8222-222222222222', 'editor' from public.projects where slug = 'language-fixture';

select set_config('request.jwt.claim.sub', '19211111-1111-4111-8111-111111111111', true);
set local role authenticated;
insert into public.project_target_languages (project_id, locale, label, direction, created_by)
select id, 'es', 'Spanish', 'ltr', '19211111-1111-4111-8111-111111111111'
from public.projects where slug = 'language-fixture';
reset role;

select set_config('request.jwt.claim.sub', '19222222-2222-4222-8222-222222222222', true);
set local role authenticated;
insert into public.project_language_verses (project_id, locale, verse_id, body, updated_by)
select p.id, 'es', v.id, 'En el principio', '19222222-2222-4222-8222-222222222222'
from public.projects p, public.verses v
where p.slug = 'language-fixture' and v.osis_id = 'Gen.1.1';
do $$
begin
  begin
    insert into public.project_target_languages (project_id, locale, label, direction, created_by)
    select id, 'fr', 'French', 'ltr', '19222222-2222-4222-8222-222222222222'
    from public.projects where slug = 'language-fixture';
    raise exception 'editor added a project language';
  exception
    when others then
      if sqlerrm = 'editor added a project language' then raise; end if;
  end;
  if not exists (select 1 from public.project_language_verses where locale = 'es' and body = 'En el principio') then
    raise exception 'editor translation was not saved';
  end if;
end $$;
rollback;
