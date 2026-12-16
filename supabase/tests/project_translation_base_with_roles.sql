-- Requires the disposable users and Genesis fixtures from rls_smoke.sql.
begin;
insert into public.projects(slug,title,owner_id)
values ('first-translation','First translation','11111111-1111-4111-8111-111111111111'),
       ('other-translation','Other translation','11111111-1111-4111-8111-111111111111');
select set_config('drashx.fixture_project_id',(select id::text from public.projects where slug='first-translation'),true);
select set_config('drashx.fixture_other_id',(select id::text from public.projects where slug='other-translation'),true);
select set_config('drashx.fixture_verse_id',(select id::text from public.verses where osis_id='Gen.1.1'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions)
values (current_setting('drashx.fixture_project_id')::bigint,'22222222-2222-4222-8222-222222222222','viewer','custom',array['edit_translation']),
       (current_setting('drashx.fixture_project_id')::bigint,'44444444-4444-4444-8444-444444444444','viewer',null,'{}');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint := current_setting('drashx.fixture_project_id')::bigint;
begin
  if public.choose_project_translation(p,'asv-1901') is distinct from true then raise exception 'initial choice failed'; end if;
  if (select locked_at from public.project_translation_settings where project_id=p) is not null then
    raise exception 'selecting an edition locked the project before a save';
  end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare p bigint := current_setting('drashx.fixture_project_id')::bigint;
        v bigint := current_setting('drashx.fixture_verse_id')::bigint;
begin
  begin
    perform public.studio_save_translation_base(p,'genesis',1,v,'Stale draft','[]','standard');
    raise exception 'stale edition accepted';
  exception when serialization_failure then null; end;
  if (select locked_at from public.project_translation_settings where project_id=p) is not null then raise exception 'stale save locked the base'; end if;
  perform public.studio_save_translation_base(p,'genesis',1,v,'Project edit','[]','asv-1901');
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$
declare p bigint := current_setting('drashx.fixture_project_id')::bigint;
        v bigint := current_setting('drashx.fixture_verse_id')::bigint;
begin
  if not exists(select 1 from public.project_translation_settings where project_id=p and edition='asv-1901' and locked_at is not null) then
    raise exception 'viewer did not see saved project lock';
  end if;
  if not exists(select 1 from public.project_verse_translations where project_id=p and verse_id=v and body='Project edit' and is_edited) then
    raise exception 'viewer did not see project text';
  end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare p bigint := current_setting('drashx.fixture_project_id')::bigint;
        other bigint := current_setting('drashx.fixture_other_id')::bigint;
        v bigint := current_setting('drashx.fixture_verse_id')::bigint;
begin
  if public.choose_project_translation(p,'standard') is distinct from false then raise exception 'locked project changed bases'; end if;
  perform public.studio_save_translation_base(p,'genesis',1,v,null,'[]','asv-1901');
  if public.choose_project_translation(p,'standard') is distinct from false then raise exception 'reset unlocked project'; end if;
  if public.choose_project_translation(other,'standard') is distinct from true then raise exception 'another project inherited this lock'; end if;
  if exists(select 1 from public.project_verse_translations where project_id=other and verse_id=v) then raise exception 'project edit crossed into another project'; end if;
end $$;
rollback;
