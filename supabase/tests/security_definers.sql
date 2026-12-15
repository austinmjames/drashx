-- Verify effective search paths and privileges, not only migration source text.
do $$
declare
  routine record;
  api_callable boolean;
begin
  for routine in
    select p.oid, n.nspname, p.proname, p.proconfig, p.proacl, p.proowner,
      pg_get_function_identity_arguments(p.oid) as arguments
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.prosecdef and n.nspname in ('public', 'private')
  loop
    if not exists (
      select 1 from pg_options_to_table(routine.proconfig)
      where option_name = 'search_path' and option_value = '""'
    ) then
      raise exception 'Unsafe search path for %.%(%)',
        routine.nspname, routine.proname, routine.arguments;
    end if;

    if exists (
      select 1 from aclexplode(coalesce(routine.proacl, acldefault('f', routine.proowner)))
      where grantee = 0 and privilege_type = 'EXECUTE'
    ) or has_function_privilege('anon', routine.oid, 'EXECUTE')
      or has_function_privilege('service_role', routine.oid, 'EXECUTE') then
      raise exception 'Unexpected API grant on %.%(%)',
        routine.nspname, routine.proname, routine.arguments;
    end if;

    api_callable := routine.proname not in (
      'project_role', 'add_project_owner', 'guard_last_owner', 'insert_profile_for_user'
    );
    if has_function_privilege('authenticated', routine.oid, 'EXECUTE') <> api_callable then
      raise exception 'Incorrect authenticated EXECUTE on %.%(%)',
        routine.nspname, routine.proname, routine.arguments;
    end if;

    if routine.proname = 'insert_profile_for_user'
      and exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
      if not has_function_privilege('supabase_auth_admin', routine.oid, 'EXECUTE') then
        raise exception 'Profile trigger lost auth admin EXECUTE';
      end if;
    end if;
  end loop;
end;
$$;
