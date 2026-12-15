-- Check grants in addition to the ownership checks in rls_smoke.sql.
do $$
declare
  client text;
  catalog text;
  privilege text;
begin
  foreach client in array array['anon', 'authenticated'] loop
    foreach catalog in array array['public.categories', 'public.category_religions'] loop
      if not has_table_privilege(client, catalog, 'SELECT') then
        raise exception '% lost select on %', client, catalog;
      end if;
      foreach privilege in array array['INSERT', 'UPDATE', 'DELETE'] loop
        if has_table_privilege(client, catalog, privilege) then
          raise exception '% retains % on %', client, privilege, catalog;
        end if;
      end loop;
    end loop;
  end loop;
  if has_table_privilege('anon', 'public.user_library_items', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('anon', 'public.user_library_prefs', 'SELECT,INSERT,UPDATE,DELETE')
    or has_any_column_privilege('anon', 'public.user_library_items', 'INSERT,UPDATE')
    or has_any_column_privilege('anon', 'public.user_library_prefs', 'INSERT,UPDATE') then
    raise exception 'anonymous client has library access';
  end if;
  if has_table_privilege('authenticated', 'public.user_library_items', 'INSERT,UPDATE')
    or has_table_privilege('authenticated', 'public.user_library_prefs', 'INSERT,UPDATE,DELETE')
    or has_column_privilege('authenticated', 'public.user_library_items', 'user_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.user_library_items', 'book_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.user_library_items', 'category_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.user_library_items', 'created_at', 'INSERT,UPDATE')
    or has_column_privilege('authenticated', 'public.user_library_prefs', 'user_id', 'UPDATE')
    or has_column_privilege('authenticated', 'public.user_library_prefs', 'dismissed_religion', 'INSERT') then
    raise exception 'authenticated client has unnecessary library write grants';
  end if;
  foreach catalog in array array['public.categories', 'public.category_religions', 'public.user_library_items', 'public.user_library_prefs'] loop
    foreach privilege in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if not has_table_privilege('service_role', catalog, privilege) then
        raise exception 'service_role lost % on %', privilege, catalog;
      end if;
    end loop;
  end loop;
end $$;

-- Exercise the column lists used by sign-in, toggle and reset. The existing
-- smoke test checks both row isolation and the anon/auth read boundary.
begin;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
set local role authenticated;
insert into public.user_library_prefs (user_id, basis_religion)
values (auth.uid(), 'None') on conflict (user_id) do nothing;
insert into public.user_library_items (user_id, book_id, action)
select auth.uid(), id, 'include' from public.books where osis_code = 'Matt';

do $$
begin
  update public.user_library_items set action = 'exclude' where user_id = auth.uid();
  if not found then raise exception 'library toggle update did not succeed'; end if;
  delete from public.user_library_items where user_id = auth.uid();
  if not found then raise exception 'library reset delete did not succeed'; end if;
  update public.user_library_prefs set dismissed_religion = 'Jewish' where user_id = auth.uid();
  if not found then raise exception 'keep library did not update preferences'; end if;
  update public.user_library_prefs set basis_religion = 'Jewish', dismissed_religion = null where user_id = auth.uid();
  if not found then raise exception 'library reset did not update preferences'; end if;
end $$;
rollback;
