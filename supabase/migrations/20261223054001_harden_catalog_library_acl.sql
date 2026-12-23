-- Catalog discovery is read-only. The former personal-library management UI
-- is no longer routed; retain existing preference records and SELECT policies.
-- Supabase projects may have explicit per-role default privileges, independent
-- of RLS. Whole-table and sequence operations must be removed as well.
begin;
revoke insert, update, delete, truncate, references, trigger
  on table public.categories, public.category_religions, public.user_library_items, public.user_library_prefs
  from public, anon, authenticated;
-- MAINTAIN became a separate table grant in PostgreSQL 17.
do $$ begin
  if current_setting('server_version_num')::integer >= 170000 then
    execute 'revoke maintain on table public.categories, public.category_religions, public.user_library_items, public.user_library_prefs from public, anon, authenticated';
  end if;
end $$;
revoke usage, update on sequence public.categories_id_seq, public.user_library_items_id_seq
  from public, anon, authenticated;
-- Service-role import privileges and all existing SELECT grants stay intact.
commit;
