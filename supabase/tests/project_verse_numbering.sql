begin;

insert into auth.users (id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222'), ('33333333-3333-4333-8333-333333333333'), ('44444444-4444-4444-8444-444444444444') on conflict do nothing;

insert into public.projects (slug, title, owner_id) values
  ('numbering-fixture', 'Numbering fixture', '11111111-1111-4111-8111-111111111111'),
  ('other-numbering-fixture', 'Other fixture', '22222222-2222-4222-8222-222222222222');

select set_config('drashx.numbering.project', id::text, true) from public.projects where slug = 'numbering-fixture';
select set_config('drashx.numbering.other', id::text, true) from public.projects where slug = 'other-numbering-fixture';
insert into public.project_members (project_id, user_id, role)
select id, '33333333-3333-4333-8333-333333333333'::uuid, 'editor' from public.projects where slug = 'numbering-fixture'
union all
select id, '44444444-4444-4444-8444-444444444444'::uuid, 'viewer' from public.projects where slug = 'numbering-fixture';

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
insert into public.project_verse_numbering values (current_setting('drashx.numbering.project')::bigint, 'english')
on conflict (project_id) do update set numbering = excluded.numbering;

do $$
begin
  begin
    update public.project_verse_numbering set numbering = 'unverified' where project_id = current_setting('drashx.numbering.project')::bigint;
    raise exception 'Invalid versification value was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.project_verse_numbering set project_id = current_setting('drashx.numbering.other')::bigint;
    raise exception 'Owner moved their setting to a different project';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $$
begin
  if (select numbering from public.project_verse_numbering) is distinct from 'english' then
    raise exception 'Editor could not read project numbering';
  end if;
  update public.project_verse_numbering set numbering = 'hebrew';
  if found then raise exception 'Editor rewrote project numbering'; end if;
  begin
    insert into public.project_verse_numbering values(current_setting('drashx.numbering.project')::bigint, 'hebrew')
    on conflict (project_id) do update set numbering = excluded.numbering;
    raise exception 'Editor upsert succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
do $$begin
  if (select numbering from public.project_verse_numbering) is distinct from 'english' then
    raise exception 'Viewer could not read project numbering';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$begin
  if exists(select 1 from public.project_verse_numbering) then
    raise exception 'Nonmember saw foreign project numbering';
  end if;
end $$;

set local role anon;
do $$begin
  begin
    perform 1 from public.project_verse_numbering;
    raise exception 'Anonymous read succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
