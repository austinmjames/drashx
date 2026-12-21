begin;
insert into auth.users (id) values
  ('19011111-1111-4111-8111-111111111111'),
  ('19022222-2222-4222-8222-222222222222'),
  ('19033333-3333-4333-8333-333333333333')
on conflict do nothing;

insert into public.projects (slug, title, owner_id)
values ('back-translation-fixture', 'Back translation fixture', '19011111-1111-4111-8111-111111111111');

insert into public.project_members (project_id, user_id, role)
select id, '19022222-2222-4222-8222-222222222222', 'editor' from public.projects where slug = 'back-translation-fixture';
insert into public.project_members (project_id, user_id, role)
select id, '19033333-3333-4333-8333-333333333333', 'viewer' from public.projects where slug = 'back-translation-fixture';

select set_config('request.jwt.claim.sub', '19022222-2222-4222-8222-222222222222', true);
set local role authenticated;
insert into public.project_back_translations (project_id, verse_id, body, updated_by)
select p.id, v.id, 'In the beginning', '19022222-2222-4222-8222-222222222222'
from public.projects p, public.verses v
where p.slug = 'back-translation-fixture' and v.osis_id = 'Gen.1.1';

reset role;
select set_config('request.jwt.claim.sub', '19033333-3333-4333-8333-333333333333', true);
set local role authenticated;
do $$
begin
  if not exists (select 1 from public.project_back_translations where body = 'In the beginning') then
    raise exception 'viewer could not read a back-translation';
  end if;
  begin
    insert into public.project_back_translations (project_id, verse_id, body, updated_by)
    select p.id, v.id, 'Viewer rewrite', '19033333-3333-4333-8333-333333333333'
    from public.projects p, public.verses v
    where p.slug = 'back-translation-fixture' and v.osis_id = 'Gen.1.1';
    raise exception 'viewer wrote a back-translation';
  exception
    when insufficient_privilege then null;
    when check_violation then null;
    when others then
      if sqlerrm = 'viewer wrote a back-translation' then raise; end if;
      if sqlerrm not like '%row-level security%' and sqlerrm not like '%permission denied%' then raise; end if;
  end;
end $$;
rollback;
