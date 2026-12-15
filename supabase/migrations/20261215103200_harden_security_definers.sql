-- Pin all effective application SECURITY DEFINER routines to the empty
-- search path. Their application relations and routine calls are qualified.
-- Replace no routine bodies and leave the auth schema and its triggers alone.
alter function private.can_read(bigint) set search_path = '';
alter function private.can_edit(bigint) set search_path = '';
alter function private.is_owner(bigint) set search_path = '';
alter function private.can_write_commentary(bigint) set search_path = '';
alter function private.can_read_commentary(bigint) set search_path = '';
alter function private.can_write_article(bigint) set search_path = '';
alter function private.can_read_article(bigint) set search_path = '';
alter function public.accept_project_invite(text) set search_path = '';
alter function public.accept_my_invites() set search_path = '';
alter function public.seed_project_book(bigint, bigint) set search_path = '';
alter function public.has_current_legal_acceptance(uuid) set search_path = '';
alter function private.project_role(bigint) set search_path = '';
alter function private.add_project_owner() set search_path = '';
alter function private.guard_last_owner() set search_path = '';
alter function private.insert_profile_for_user() set search_path = '';

-- RLS policy entry points and signed-in RPCs retain authenticated EXECUTE.
-- Revoke explicit grants as well as the implicit PUBLIC default (hosted
-- installations may give the API roles direct default grants).
revoke execute on function private.can_read(bigint) from public, anon, service_role;
revoke execute on function private.can_edit(bigint) from public, anon, service_role;
revoke execute on function private.is_owner(bigint) from public, anon, service_role;
revoke execute on function private.can_write_commentary(bigint) from public, anon, service_role;
revoke execute on function private.can_read_commentary(bigint) from public, anon, service_role;
revoke execute on function private.can_write_article(bigint) from public, anon, service_role;
revoke execute on function private.can_read_article(bigint) from public, anon, service_role;
revoke execute on function public.accept_project_invite(text) from public, anon, service_role;
revoke execute on function public.accept_my_invites() from public, anon, service_role;
revoke execute on function public.seed_project_book(bigint, bigint) from public, anon, service_role;
revoke execute on function public.has_current_legal_acceptance(uuid) from public, anon, service_role;

-- Nested and trigger-only functions need no direct API-role invocation.
-- Leave the existing supabase_auth_admin profile-hook grant intact.
revoke execute on function private.project_role(bigint) from public, anon, authenticated, service_role;
revoke execute on function private.add_project_owner() from public, anon, authenticated, service_role;
revoke execute on function private.guard_last_owner() from public, anon, authenticated, service_role;
revoke execute on function private.insert_profile_for_user() from public, anon, authenticated, service_role;
