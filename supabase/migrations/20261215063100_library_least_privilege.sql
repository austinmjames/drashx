-- Catalogs are public-read, service-managed. Explicitly remove any client
-- write grants inherited from deployment defaults without changing reads.
revoke insert, update, delete on table public.categories, public.category_religions
  from public, anon, authenticated;

revoke insert, update, delete on table public.user_library_items, public.user_library_prefs
  from public, anon, authenticated;

-- These app writes are active, not blocked by RLS. Grant only the columns
-- submitted by Library actions; the existing own-row RLS still applies.
grant insert (user_id, category_id, book_id, action),
  update (action), delete on table public.user_library_items to authenticated;
grant insert (user_id, basis_religion),
  update (basis_religion, dismissed_religion) on table public.user_library_prefs to authenticated;
