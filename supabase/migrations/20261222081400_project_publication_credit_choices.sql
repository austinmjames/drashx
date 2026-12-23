-- #380: project-specific explicit publication consent, with a trusted author
-- entitlement for custom overrides. Activation is separate from #232 and off.
begin;
create table private.project_credit_choice_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.project_credit_choice_controls default values;
create table private.project_credit_choices(
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id bigint not null references public.projects(id) on delete cascade,
 project_label text not null,
 mode text not null check(mode in ('global','username','custom','withhold')),
 credit text not null default '' check(char_length(credit)<=80 and credit=btrim(credit) and credit !~ '[[:cntrl:]]'),
 revision bigint not null default 0,
 updated_at timestamptz not null default now(),
 primary key(user_id,project_id),
 check((mode='custom' and credit<>'') or (mode<>'custom' and credit=''))
);
alter table private.project_credit_choice_controls enable row level security;
alter table private.project_credit_choices enable row level security;
revoke all on private.project_credit_choice_controls,private.project_credit_choices from public,anon,authenticated,service_role;
create function private.project_credit_choices_enabled() returns boolean language sql stable security definer set search_path=''
as $$ select private.publication_credits_enabled() and coalesce((select enabled from private.project_credit_choice_controls where singleton),false) $$;
revoke all on function private.project_credit_choices_enabled() from public,anon,authenticated,service_role;

-- An approved saved custom choice survives entitlement lapse, feature rollback
-- or departure from a project whose manuscript still contains the work.
create function private.printable_project_credit(p_user uuid,p_project bigint) returns text
language sql stable security definer set search_path='' as $$
 select case c.mode
   when 'withhold' then null
   when 'custom' then c.credit
   when 'username' then case when g.allow_username then n.handle end
   else case when g.credit<>'' then g.credit when g.allow_username then n.handle end
  end
 from private.usernames n
 left join private.publication_credit_settings g on g.user_id=n.user_id
 left join private.project_credit_choices c on c.user_id=n.user_id and c.project_id=p_project
 where n.user_id=p_user
$$;
revoke all on function private.printable_project_credit(uuid,bigint) from public,anon,authenticated,service_role;

create function public.my_project_credit_choices() returns jsonb
language sql stable security definer set search_path='' as $$
 with caller as (select auth.uid() uid), owned as (
  select p.id,p.title,true member,c.mode,c.credit,c.revision
  from caller join public.project_members m on m.user_id=caller.uid
  join public.projects p on p.id=m.project_id
  left join private.project_credit_choices c on c.user_id=caller.uid and c.project_id=p.id
  union all
  select c.project_id,c.project_label,false,c.mode,c.credit,c.revision
  from caller join private.project_credit_choices c on c.user_id=caller.uid
  where not exists(select 1 from public.project_members m where m.user_id=caller.uid and m.project_id=c.project_id)
 ), safe as (
  select id,title,member,coalesce(mode,'global') mode,coalesce(credit,'') credit,coalesce(revision,0) revision,
   private.printable_project_credit((select uid from caller),id) printed_name
  from owned
 )
 select case when auth.uid() is null then null else jsonb_build_object(
  'enabled',private.project_credit_choices_enabled(),'pro',private.username_author_pro(auth.uid()),
  'global',public.my_publication_credit(),'projects',coalesce((select jsonb_agg(to_jsonb(s) order by s.member desc,s.title,s.id) from safe s),'[]'::jsonb)) end
$$;
revoke all on function public.my_project_credit_choices() from public,anon,authenticated,service_role;
grant execute on function public.my_project_credit_choices() to authenticated;

create function private.save_project_credit_choice(p_user uuid,p_project bigint,p_mode text,p_credit text,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
declare existing private.project_credit_choices%rowtype; title text; is_member boolean; cleaned text; g private.publication_credit_settings%rowtype;
begin
 cleaned:=btrim(regexp_replace(coalesce(p_credit,''),'[[:space:]]+',' ','g'));
 if p_user is null or p_user is distinct from auth.uid() or p_project is null or p_mode not in ('global','username','custom','withhold')
 or p_mode is null or p_credit is null or char_length(cleaned)>80 or cleaned ~ '[[:cntrl:]]'
 or (p_mode='custom' and cleaned='') or (p_mode<>'custom' and cleaned<>'') then return false;end if;
 -- Read current membership and snapshot its title only while authorized.
 select p.title into title from public.projects p join public.project_members m on m.project_id=p.id
 where p.id=p_project and m.user_id=p_user for key share of m;
 is_member:=found;
 if not is_member and p_mode<>'withhold' then return false;end if;
 if p_mode<>'withhold' and (not private.project_credit_choices_enabled() or not private.credit_actor_eligible(p_user) or not public.has_current_legal_acceptance(p_user)) then return false;end if;
 select * into existing from private.project_credit_choices where user_id=p_user and project_id=p_project for update;
 if not found then
  if not is_member or coalesce(p_revision,0)<>0 or (p_mode='custom' and not private.username_author_pro(p_user)) then return false;end if;
  insert into private.project_credit_choices(user_id,project_id,project_label,mode) values(p_user,p_project,title,'global') on conflict do nothing;
  select * into existing from private.project_credit_choices where user_id=p_user and project_id=p_project for update;
 end if;
 if p_revision is not null and existing.revision<>p_revision then return false;end if;
 if p_mode='custom' and not private.username_author_pro(p_user) and not(existing.mode='custom' and existing.credit=cleaned) then return false;end if;
 if p_mode='username' then
  select * into g from private.publication_credit_settings where user_id=p_user;
  if not found or not g.allow_username then return false;end if;
 end if;
 if existing.mode is distinct from p_mode or existing.credit is distinct from cleaned then
  update private.project_credit_choices set mode=p_mode,credit=cleaned,revision=revision+1,
    project_label=case when is_member then title else project_label end,updated_at=now()
  where user_id=p_user and project_id=p_project;
 end if;
 return true;
end $$;
revoke all on function private.save_project_credit_choice(uuid,bigint,text,text,bigint) from public,anon,authenticated,service_role;
create function public.set_my_project_credit_choice(p_project bigint,p_mode text,p_credit text,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_revision is null or p_revision<0 then return false;end if;
 return private.save_project_credit_choice(auth.uid(),p_project,p_mode,p_credit,p_revision);
end $$;
revoke all on function public.set_my_project_credit_choice(bigint,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_credit_choice(bigint,text,text,bigint) to authenticated;

-- All self-accepted collaborator memberships default to pending instead of
-- silently printing someone. Previous choices are preserved unless the new
-- invitee explicitly revises them. New project owners are not affected.
create function private.pending_credit_on_join() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid()=new.user_id and new.role<>'owner' and private.project_credit_choices_enabled() then
  insert into private.project_credit_choices(user_id,project_id,project_label,mode)
   select new.user_id,new.project_id,p.title,'withhold' from public.projects p where p.id=new.project_id
   on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.pending_credit_on_join() from public,anon,authenticated,service_role;
create trigger pending_credit_on_join after insert on public.project_members for each row execute function private.pending_credit_on_join();

-- Own choice options can be requested before joining. They never expose the
-- invitation's project ID, anyone else's credit, or private account identity.
create function public.invite_credit_options() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null else jsonb_build_object(
  'enabled',private.project_credit_choices_enabled(),
  'pro',private.username_author_pro(auth.uid()),'global',public.my_publication_credit()) end
$$;
revoke all on function public.invite_credit_options() from public,anon,authenticated,service_role;
grant execute on function public.invite_credit_options() to authenticated;

create function private.apply_invite_credit_choice(p_project bigint,p_mode text,p_credit text,p_global_revision bigint,p_expected_name text) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); g private.publication_credit_settings%rowtype; handle text; effective text; actual_rev bigint:=0; saved jsonb;
begin
 if caller is null or not private.project_credit_choices_enabled() then return false;end if;
 if p_mode='withhold' then return private.save_project_credit_choice(caller,p_project,'withhold','',null);end if;
 if p_mode='custom' then return private.save_project_credit_choice(caller,p_project,'custom',p_credit,null);end if;
 select * into g from private.publication_credit_settings where user_id=caller for update;
 if found then actual_rev:=g.revision;end if;
 select n.handle into handle from private.usernames n where n.user_id=caller;
 if p_global_revision is null or p_global_revision<>actual_rev then return false;end if;
 if p_mode='new-global' then
  if coalesce(btrim(p_credit),'')='' then return false;end if;
  saved:=public.set_my_publication_credit(p_credit,coalesce(g.allow_username,false),actual_rev);
  if saved is null then return false;end if;
  return private.save_project_credit_choice(caller,p_project,'global','',null);
 elsif p_mode='global' then
  effective:=case when g.credit<>'' then g.credit when g.allow_username then handle end;
  if effective is null or p_expected_name is distinct from effective then return false;end if;
  return private.save_project_credit_choice(caller,p_project,'global','',null);
 elsif p_mode='username' then
  if not coalesce(g.allow_username,false) or handle is null or p_expected_name is distinct from handle then return false;end if;
  return private.save_project_credit_choice(caller,p_project,'username','',null);
 end if;
 return false;
end $$;
revoke all on function private.apply_invite_credit_choice(bigint,text,text,bigint,text) from public,anon,authenticated,service_role;

-- Acceptance and credit selection are one transaction. A stale/invalid choice
-- rolls back the membership and invitation use; replay cannot edit a credit.
create function public.respond_project_invitation_with_credit(p_kind text,p_id bigint,p_expected_revision bigint,p_mode text,p_credit text,p_global_revision bigint,p_expected_name text) returns text
language plpgsql security definer set search_path='' as $$
declare answer_slug text; pid bigint;
begin
 if not private.project_credit_choices_enabled() then return null;end if;
 answer_slug:=public.respond_project_invitation(p_kind,p_id,true,p_expected_revision);
 if answer_slug is null or answer_slug='' then return null;end if;
 select id into pid from public.projects where projects.slug=answer_slug;
 if pid is null or not private.apply_invite_credit_choice(pid,p_mode,p_credit,p_global_revision,p_expected_name) then
  raise exception 'Publication credit choice changed. Review the invitation again.' using errcode='22023';
 end if;
 return answer_slug;
end $$;
revoke all on function public.respond_project_invitation_with_credit(text,bigint,bigint,text,text,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.respond_project_invitation_with_credit(text,bigint,bigint,text,text,bigint,text) to authenticated;
create function public.redeem_single_use_project_invite_with_credit(p_token text,p_expected_revision bigint,p_mode text,p_credit text,p_global_revision bigint,p_expected_name text) returns text
language plpgsql security definer set search_path='' as $$
declare answer_slug text;pid bigint;
begin
 if not private.project_credit_choices_enabled() then return null;end if;
 answer_slug:=public.redeem_single_use_project_invite(p_token,p_expected_revision);
 if answer_slug is null or answer_slug='' then return null;end if;
 select id into pid from public.projects where projects.slug=answer_slug;
 if pid is null or not private.apply_invite_credit_choice(pid,p_mode,p_credit,p_global_revision,p_expected_name) then
  raise exception 'Publication credit choice changed. Review the invitation again.' using errcode='22023';
 end if;
 return answer_slug;
end $$;
revoke all on function public.redeem_single_use_project_invite_with_credit(text,bigint,text,text,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.redeem_single_use_project_invite_with_credit(text,bigint,text,text,bigint,text) to authenticated;

-- Existing export projection now resolves the project choice before global
-- Credit/username. No separate public/profile data or stored print names.
create or replace function public.project_credit_candidates(p_project bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); count_rows integer; result jsonb; unknown_articles bigint;
begin
 if caller is null or not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) or not private.can_read(p_project) then return null;end if;
 if not private.publication_credits_enabled() then return jsonb_build_object('enabled',false);end if;
 select count(*) into count_rows from private.project_manuscript_contributors(p_project);
 select count(*) into unknown_articles from public.chapter_intro_articles where project_id=p_project and credit_author_id is null;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.user_id),'[]'::jsonb) into result from (
  select c.user_id,c.editor,c.translator,
   private.printable_project_credit(c.user_id,p_project) name,
   case when member.user_id is not null and not private.interaction_blocked(c.user_id) then usernames.handle else null end label
  from private.project_manuscript_contributors(p_project) c
  left join private.usernames usernames on usernames.user_id=c.user_id
  left join public.project_members member on member.project_id=p_project and member.user_id=c.user_id
  order by c.user_id limit 500
 ) x;
 return jsonb_build_object('enabled',true,'candidates',result,'unknown_articles',unknown_articles,'overflow',greatest(0,count_rows-500));
end $$;
commit;
