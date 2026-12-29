-- #813: an explicit private dismiss/snooze preference only; no event log,
-- counters, activity trail, browser/device identifier, publication or payment.
begin;
create table private.project_milestone_preferences (
 project_id bigint not null references public.projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 milestone text not null check (milestone in ('support','collaborate','share')),
 dismissed boolean not null default false,
 next_prompt_on date not null,
 primary key (project_id,user_id,milestone)
);
alter table private.project_milestone_preferences enable row level security;
revoke all on private.project_milestone_preferences from public,anon,authenticated,service_role;
create function public.my_project_due_milestones(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when exists (
    select 1 from private.project_milestone_preferences p
    where p.project_id=p_project and p.user_id=auth.uid() and p.next_prompt_on > (now() at time zone 'UTC')::date
 ) then '[]'::jsonb else coalesce((
   select jsonb_agg(m.kind order by m.kind) from (values ('support'),('collaborate'),('share')) m(kind)
   where not exists (
     select 1 from private.project_milestone_preferences p
     where p.project_id=p_project and p.user_id=auth.uid() and p.milestone=m.kind and p.dismissed
   )
 ),'[]'::jsonb) end
 where private.community_actor_allowed() and private.is_project_admin(p_project)
$$;
create function public.set_my_project_milestone_preference(p_project bigint,p_milestone text,p_dismiss boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_milestone is null or p_milestone not in ('support','collaborate','share') or p_dismiss is null
    or not private.community_actor_allowed() then return false;end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found or not private.is_project_admin(p_project) then return false;end if;
 insert into private.project_milestone_preferences(project_id,user_id,milestone,dismissed,next_prompt_on)
 values(p_project,auth.uid(),p_milestone,p_dismiss,(now() at time zone 'UTC')::date+7)
 on conflict(project_id,user_id,milestone) do update set
 dismissed=private.project_milestone_preferences.dismissed or excluded.dismissed,
 next_prompt_on=greatest(private.project_milestone_preferences.next_prompt_on,excluded.next_prompt_on);
 return true;
end $$;
revoke all on function public.my_project_due_milestones(bigint),public.set_my_project_milestone_preference(bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.my_project_due_milestones(bigint),public.set_my_project_milestone_preference(bigint,text,boolean) to authenticated;
commit;
