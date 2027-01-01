-- #375: ask a member once whether to publish a private profile. Nothing is published, hidden or backfilled here.
-- Only the answer is kept. Publishing itself stays the member's own guarded update of public_profile_drafts.
begin;
create table private.profile_publish_prompt_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 version integer not null default 1 check(version between 1 and 1000)
);
insert into private.profile_publish_prompt_controls default values;
create table private.profile_publish_prompt_answers(
 user_id uuid primary key references auth.users(id) on delete cascade,
 version integer not null,
 choice text not null check(choice in ('private','publish')),
 answered_at timestamptz not null default now()
);
alter table private.profile_publish_prompt_controls enable row level security;
alter table private.profile_publish_prompt_answers enable row level security;
revoke all on private.profile_publish_prompt_controls,private.profile_publish_prompt_answers from public,anon,authenticated,service_role;

-- The version to ask, or null. Anyone whose profile is or ever was public has already made this choice.
create function public.my_profile_publish_prompt() returns integer
language sql stable security definer set search_path='' as $$
 select c.version from private.profile_publish_prompt_controls c
 where c.enabled and auth.uid() is not null and private.project_bio_actor_allowed()
  and not exists(select 1 from public.public_profile_drafts d where d.user_id=auth.uid() and d.published)
  and not exists(select 1 from private.username_reservations r where r.user_id=auth.uid() and r.was_public)
  and not exists(select 1 from private.profile_publish_prompt_answers a where a.user_id=auth.uid() and a.version>=c.version)
$$;

-- Keeps the answer only; it never changes what others can see. Still works after the prompt is switched off.
create function public.answer_my_profile_publish_prompt(p_version integer,p_choice text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_choice is null or p_choice not in ('private','publish')
  or not exists(select 1 from private.profile_publish_prompt_controls c where c.version=p_version) then return false;end if;
 insert into private.profile_publish_prompt_answers(user_id,version,choice) values(auth.uid(),p_version,p_choice)
 on conflict(user_id) do update set version=excluded.version,choice=excluded.choice,answered_at=now();
 return true;
end $$;
revoke all on function public.my_profile_publish_prompt(),public.answer_my_profile_publish_prompt(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.my_profile_publish_prompt(),public.answer_my_profile_publish_prompt(integer,text) to authenticated;
commit;
