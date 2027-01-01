-- #71: the projects an owner can still invite a public profile to. Read only; the invitation itself goes
-- through request_username_project_invite, which checks everything again.
create function public.profile_invite_projects(p_handle text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$ declare caller uuid:=auth.uid(); target uuid; begin
 if caller is null or not private.project_invitation_enabled() or not private.invitation_confirmed_account(caller) then return null;end if;
 target:=private.visible_profile_id(p_handle);
 if target is null or target=caller or private.interaction_blocked(target) then return null;end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('slug',p.slug,'title',p.title) order by lower(p.title),p.id),'[]'::jsonb) from public.projects p
  where p.owner_id=caller and exists(select 1 from public.project_members m where m.project_id=p.id and m.user_id=caller and m.role='owner')
   and not exists(select 1 from public.project_members m where m.project_id=p.id and m.user_id=target)
   -- Only invitations the owner already sees under this username. Another way the person was invited is not given away here.
   and not exists(select 1 from private.direct_project_invites i where i.project_id=p.id and i.requested_username=p_handle and i.state='pending' and i.expires_at>now()));
end $$;
revoke all on function public.profile_invite_projects(text) from public,anon,authenticated,service_role;
grant execute on function public.profile_invite_projects(text) to authenticated;
notify pgrst,'reload schema';
