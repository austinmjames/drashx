-- Claude (#278): let an accepted non-owner member leave a shared project.
-- Not applied to any hosted database from this change; release review applies it.
--
-- Leaving only revokes the member's access. It keeps every contribution and its
-- attribution, and the function deliberately has no option to remove work:
-- removal is a separate change that waits on the policy wording (#281) and on
-- recording authorship for articles and translations.
--
-- Owners cannot leave. Ownership must first be transferred and accepted (#236),
-- so a project is never left without an owner.
create or replace function public.leave_project(p_project_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  member_role text;
begin
  if me is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;

  -- Lock the membership so a concurrent role change or removal is seen below.
  select m.role into member_role
  from public.project_members m
  where m.project_id = p_project_id and m.user_id = me
  for update;
  if member_role is null then
    raise exception 'not a project member' using errcode = '42501';
  end if;
  if member_role = 'owner' then
    raise exception 'owners must transfer ownership before leaving' using errcode = '42501';
  end if;

  delete from public.project_members
  where project_id = p_project_id and user_id = me and role <> 'owner';
  if not found then
    raise exception 'membership changed; try again' using errcode = '40001';
  end if;

  return jsonb_build_object('left', true);
end;
$$;

revoke all on function public.leave_project(bigint) from public, anon;
grant execute on function public.leave_project(bigint) to authenticated;
