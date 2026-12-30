-- AUS-268: close five redundant service-role EXECUTE grants observed in the
-- hosted catalog. Signed-in project owner checks and the deliberately public
-- preview list are unchanged. No table/data changes or public-role revocation.
revoke execute on function
  public.list_project_previews(uuid),
  public.my_project_previews(bigint),
  public.preview_member_cleanup(bigint, uuid),
  public.remove_member_with_cleanup(bigint, uuid, jsonb, boolean, boolean, boolean),
  public.save_project_previews(bigint, bigint, uuid[])
from service_role;
