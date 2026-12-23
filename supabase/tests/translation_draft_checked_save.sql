-- Disposable fixtures only; requires users and verse from rls_smoke.sql.
begin;
insert into public.projects(slug,title,owner_id)
values ('checked-draft-fixture','Checked draft fixture','11111111-1111-4111-8111-111111111111');
select set_config('drashx.fixture_project_id',(select id::text from public.projects where slug='checked-draft-fixture'),true);
select set_config('drashx.fixture_verse_id',(select id::text from public.verses where osis_id='Gen.1.1'),true);
insert into public.project_members(project_id,user_id,role,access_level,permissions)
values(current_setting('drashx.fixture_project_id')::bigint,'22222222-2222-4222-8222-222222222222','viewer','custom',array['edit_translation']),
(current_setting('drashx.fixture_project_id')::bigint,'44444444-4444-4444-8444-444444444444','viewer','read_only','{}');

do $$
declare sig text := 'public.studio_save_translation_checked(bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb)';
begin
  if has_function_privilege('anon',sig,'EXECUTE') or has_function_privilege('service_role',sig,'EXECUTE')
    or not has_function_privilege('authenticated',sig,'EXECUTE') then raise exception 'Unexpected checked save grants'; end if;
  if (select prosecdef from pg_proc where oid=sig::regprocedure) then raise exception 'Checked save must remain invoker';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$
declare p bigint:=current_setting('drashx.fixture_project_id')::bigint;v bigint:=current_setting('drashx.fixture_verse_id')::bigint;
begin
  begin
    perform public.studio_save_translation_checked(p,'genesis',1,v,'Not allowed','[]','standard',null,'[]');
    raise exception 'Viewer was allowed to save';
  exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare p bigint:=current_setting('drashx.fixture_project_id')::bigint;v bigint:=current_setting('drashx.fixture_verse_id')::bigint;r timestamptz;
begin
  perform public.studio_save_translation_checked(p,'genesis',1,v,'New {{fn:1}}','[{"sort_order":1,"body":"Source"}]','standard',null,'[]');
  select updated_at into r from public.project_verse_translations where project_id=p and verse_id=v;
  begin
    perform public.studio_save_translation_checked(p,'genesis',1,v,'Stale first edit','[]','standard',null,'[]');
    raise exception 'Stale first save was accepted';
  exception when serialization_failure then null;end;
  begin
    perform public.studio_save_translation_checked(p,'genesis',1,v,'Stale notes','[]','standard',r,'[]');
    raise exception 'Stale note snapshot was accepted';
  exception when serialization_failure then null;end;
  if (select body from public.project_verse_translations where project_id=p and verse_id=v) is distinct from 'New {{fn:1}}' then raise exception 'Rejected save changed translation';end if;
  perform public.studio_save_translation_checked(p,'genesis',1,v,null,'[]','standard',r,'[{"sort_order":1,"body":"Source"}]');
  if exists(select 1 from public.project_verse_translation_footnotes where project_id=p and verse_id=v) then raise exception 'Reset retained omitted notes';end if;
  if (select is_edited from public.project_verse_translations where project_id=p and verse_id=v) then raise exception 'Reset did not clear edit';end if;
end $$;
rollback;
