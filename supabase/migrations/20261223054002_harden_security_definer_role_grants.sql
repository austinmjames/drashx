-- Existing Supabase projects may explicitly grant EXECUTE to service_role on
-- newly created public functions. Routine definitions and every intended
-- anonymous, authenticated, auth-admin and metrics grant remain unchanged.
-- These five functions are user-session operations or an already public
-- lookup; none is a service-role API. Remove only the surplus inherited defaults.
begin;
revoke execute on function public.accept_my_invites(),
  public.accept_project_invite(text),
  public.has_current_legal_acceptance(uuid),
  public.search_public_profiles(text),
  public.seed_project_book(bigint,bigint)
from service_role;
commit;
