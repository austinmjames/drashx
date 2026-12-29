-- #237: only disposable fixtures. No account or real project deletion.
begin;
insert into auth.users(id) values
 ('23700000-0000-4000-8000-000000000001'),
 ('23700000-0000-4000-8000-000000000002');
insert into public.projects(slug,title,owner_id) values
 ('qa-delete-guard-shared','Shared fixture','23700000-0000-4000-8000-000000000001'),
 ('qa-delete-guard-solo','Solo fixture','23700000-0000-4000-8000-000000000001');
insert into public.project_members(project_id,user_id,role)
select id,'23700000-0000-4000-8000-000000000002','editor'
from public.projects where slug='qa-delete-guard-shared';

-- Revoke the API grant itself, not just a row policy that silently filters.
do $$ begin
  if has_table_privilege('anon','public.projects','DELETE')
    or has_table_privilege('authenticated','public.projects','DELETE') then
    raise exception 'Direct Data API project DELETE still granted';
  end if;
  if exists(select from pg_policies where schemaname='public' and tablename='projects' and cmd in ('DELETE','ALL')) then
    raise exception 'Project deletion policy remains';
  end if;
  if not has_table_privilege('service_role','public.projects','DELETE')
    or not has_table_privilege('authenticated','public.projects','INSERT')
    or not has_table_privilege('authenticated','public.projects','UPDATE')
    or not has_table_privilege('authenticated','public.projects','SELECT') then
    raise exception 'Unrelated grants were changed';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','23700000-0000-4000-8000-000000000001',true);
do $$ begin
  begin
    delete from public.projects where slug='qa-delete-guard-shared';
    raise exception 'Owner directly deleted shared project';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.projects where slug='qa-delete-guard-solo';
    raise exception 'Owner bypassed solo confirmation';
  exception when insufficient_privilege then null; end;
  -- Project creation, supported editing, and normal reads remain intact.
  insert into public.projects(slug,title,owner_id)
    values('qa-delete-guard-created','New project',auth.uid());
  update public.projects set title='New title' where slug='qa-delete-guard-created';
  if not exists(select from public.projects where slug='qa-delete-guard-created' and title='New title') then
    raise exception 'Normal project create/edit/read failed';
  end if;
end $$;
select set_config('request.jwt.claim.sub','23700000-0000-4000-8000-000000000002',true);
do $$ begin
  begin
    delete from public.projects where slug='qa-delete-guard-shared';
    raise exception 'Collaborator directly deleted shared project';
  exception when insufficient_privilege then null; end;
  if not exists(select from public.projects where slug='qa-delete-guard-shared') then
    raise exception 'Shared project disappeared';
  end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  begin
    delete from public.projects where slug='qa-delete-guard-shared';
    raise exception 'Guest directly deleted project';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if not exists(select from public.project_members m join public.projects p on p.id=m.project_id
    where p.slug='qa-delete-guard-shared' and m.user_id='23700000-0000-4000-8000-000000000002') then
    raise exception 'Shared membership was damaged';
  end if;
end $$;
-- Privileged maintenance can still clean up its known disposable row.
delete from public.projects where slug='qa-delete-guard-created';
do $$ begin
  if exists(select from public.projects where slug='qa-delete-guard-created')
    or not exists(select from public.projects where slug='qa-delete-guard-solo')
    or not exists(select from public.projects where slug='qa-delete-guard-shared') then
    raise exception 'Privileged fixture cleanup affected unintended projects';
  end if;
end $$;
rollback;
