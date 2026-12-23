-- #232/#380: explicit Name-based print consent and independent publication roles.
-- Never infer an approved printed name from account metadata or publish a profile.
begin;
create table private.publication_credit_preferences_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.publication_credit_preferences_controls default values;
alter table private.publication_credit_preferences_controls enable row level security;
revoke all on private.publication_credit_preferences_controls from public,anon,authenticated,service_role;
alter table private.publication_credit_settings
 add column use_name boolean not null default false,
 add column default_role text not null default '' check(char_length(default_role)<=80 and default_role=btrim(default_role) and default_role !~ '[[:cntrl:]]'),
 add column custom_role text not null default '' check(char_length(custom_role)<=80 and custom_role=btrim(custom_role) and custom_role !~ '[[:cntrl:]]');
alter table private.project_credit_choices add column credit_role text not null default '' check(char_length(credit_role)<=80 and credit_role=btrim(credit_role) and credit_role !~ '[[:cntrl:]]');
create function private.credit_preferences_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.publication_credits_enabled() and coalesce((select enabled from private.publication_credit_preferences_controls where singleton),false)
$$;
revoke all on function private.credit_preferences_enabled() from public,anon,authenticated,service_role;
create function private.clean_credit_role(p_role text) returns text language sql immutable set search_path='' as $$
 select case when p_role is not null and char_length(p_role)<=80
  and p_role !~ '[[:cntrl:]]' and p_role !~ U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]'
  then btrim(regexp_replace(p_role,'[[:space:]]+',' ','g')) else null end
$$;
revoke all on function private.clean_credit_role(text) from public,anon,authenticated,service_role;

create or replace function public.my_publication_credit() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.publication_credits_enabled(),'credit',coalesce(c.credit,''),
  'allow_username',coalesce(c.allow_username,false),'revision',coalesce(c.revision,0),'username',n.handle,
  'preferences_enabled',private.credit_preferences_enabled(),'use_name',coalesce(c.use_name,false),
  'default_role',coalesce(c.default_role,''),'custom_role',coalesce(c.custom_role,''))
 from private.usernames n left join private.publication_credit_settings c on c.user_id=n.user_id
 where auth.uid() is not null and n.user_id=auth.uid()
$$;
create or replace function public.set_my_publication_credit(p_credit text,p_allow_username boolean,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); oldrow private.publication_credit_settings%rowtype; cleaned text;
begin
 cleaned:=btrim(regexp_replace(coalesce(p_credit,''),'[[:space:]]+',' ','g'));
 if caller is null or p_credit is null or p_allow_username is null or p_revision is null or p_revision<0
   or char_length(cleaned)>80 or cleaned ~ '[[:cntrl:]]' then return null;end if;
 -- Granting/changing print permission requires enabled feature and current
 -- verified legal consent. Withdrawal is always allowed, even during rollback.
 if (cleaned<>'' or p_allow_username) and (not private.publication_credits_enabled()
   or not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller)) then return null;end if;
 insert into private.publication_credit_settings(user_id) values(caller) on conflict(user_id) do nothing;
 select * into oldrow from private.publication_credit_settings where user_id=caller for update;
 if oldrow.revision<>p_revision then return null;end if;
 if oldrow.credit is distinct from cleaned or oldrow.allow_username is distinct from p_allow_username then
   update private.publication_credit_settings set credit=cleaned,allow_username=p_allow_username,use_name=false,
   revision=revision+1,updated_at=now() where user_id=caller;
 end if;
 return public.my_publication_credit();
end $$;

-- Explicit save approves a snapshot of the current collaboration Name, not a
-- dynamic link. A future collaboration-name change does not publish a new name.
create function public.set_my_publication_credit_preferences(p_use_name boolean,p_credit text,p_allow_username boolean,p_default_role text,p_custom_role text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); approved text; d text; c text; saved jsonb; current_row private.publication_credit_settings%rowtype;
begin
 if caller is null or p_use_name is null or p_allow_username is null or p_credit is null or p_revision is null or p_revision<0
   or not private.credit_preferences_enabled() or p_credit ~ U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]' then return null;end if;
 d:=private.clean_credit_role(p_default_role);c:=private.clean_credit_role(p_custom_role);
 if d is null or c is null then return null;end if;
 if not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) then return null;end if;
 if p_use_name then
  select collaboration_name into approved from public.profiles where id=caller for share;
  if coalesce(btrim(approved),'')='' or approved is distinct from p_credit then return null;end if;
  c:='';
 else approved:=p_credit;end if;
 saved:=public.set_my_publication_credit(approved,p_allow_username,p_revision);
 if saved is null then return null;end if;
 select * into current_row from private.publication_credit_settings where user_id=caller for update;
 if current_row.use_name is distinct from p_use_name or current_row.default_role is distinct from d or current_row.custom_role is distinct from c then
  update private.publication_credit_settings set use_name=p_use_name,default_role=d,custom_role=c,
   revision=case when revision=p_revision then revision+1 else revision end,updated_at=now() where user_id=caller;
 end if;
 return public.my_publication_credit();
end $$;
revoke all on function public.set_my_publication_credit_preferences(boolean,text,boolean,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.set_my_publication_credit_preferences(boolean,text,boolean,text,text,bigint) to authenticated;

-- Preserve explicitly chosen role through a plan lapse, and never reveal a
-- role for a withheld name. Empty role means use the contribution-derived default.
create function private.printable_project_credit_role(p_user uuid,p_project bigint) returns text
language sql stable security definer set search_path='' as $$
 select case when private.printable_project_credit(p_user,p_project) is null then null
  else coalesce(nullif(c.credit_role,''),case when g.use_name=false and g.credit<>'' then nullif(g.custom_role,'') end,nullif(g.default_role,'')) end
 from private.usernames n left join private.publication_credit_settings g on g.user_id=n.user_id
 left join private.project_credit_choices c on c.user_id=n.user_id and c.project_id=p_project
 where n.user_id=p_user
$$;
revoke all on function private.printable_project_credit_role(uuid,bigint) from public,anon,authenticated,service_role;

create function public.set_my_project_credit_preferences(p_project bigint,p_mode text,p_credit text,p_role text,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); r text; prior private.project_credit_choices%rowtype;
begin
 if caller is null or p_project is null or p_revision is null or p_revision<0 or not private.credit_preferences_enabled() then return false;end if;
 r:=private.clean_credit_role(p_role);if r is null or p_credit is null or p_credit ~ U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]' then return false;end if;
 if p_mode='withhold' then r:='';end if;
 select * into prior from private.project_credit_choices where user_id=caller and project_id=p_project for update;
 if r<>'' and not private.username_author_pro(caller) and r is distinct from prior.credit_role then return false;end if;
 if not private.save_project_credit_choice(caller,p_project,p_mode,p_credit,p_revision) then return false;end if;
 update private.project_credit_choices set credit_role=r,revision=case when revision=p_revision then revision+1 else revision end,updated_at=now()
 where user_id=caller and project_id=p_project and credit_role is distinct from r;
 return true;
end $$;
revoke all on function public.set_my_project_credit_preferences(bigint,text,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_credit_preferences(bigint,text,text,text,bigint) to authenticated;

create or replace function public.my_project_credit_choices() returns jsonb
language sql stable security definer set search_path='' as $$
 with caller as (select auth.uid() uid), owned as (
  select p.id,p.title,true member,c.mode,c.credit,c.revision,c.credit_role,p.slug
  from caller join public.project_members m on m.user_id=caller.uid
  join public.projects p on p.id=m.project_id
  left join private.project_credit_choices c on c.user_id=caller.uid and c.project_id=p.id
  union all
  select c.project_id,c.project_label,false,c.mode,c.credit,c.revision,c.credit_role,null::text
  from caller join private.project_credit_choices c on c.user_id=caller.uid
  where not exists(select 1 from public.project_members m where m.user_id=caller.uid and m.project_id=c.project_id)
 ), safe as (
  select id,title,member,slug,coalesce(mode,'global') mode,coalesce(credit,'') credit,coalesce(revision,0) revision,coalesce(credit_role,'') credit_role,
   private.printable_project_credit_role((select uid from caller),id) printed_role,
   private.printable_project_credit((select uid from caller),id) printed_name
  from owned
 )
 select case when auth.uid() is null then null else jsonb_build_object(
  'enabled',private.project_credit_choices_enabled(),'pro',private.username_author_pro(auth.uid()),
  'global',public.my_publication_credit(),'projects',coalesce((select jsonb_agg(to_jsonb(s) order by s.member desc,s.title,s.id) from safe s),'[]'::jsonb)) end
$$;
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
   private.printable_project_credit_role(c.user_id,p_project) preferred_role,
   case when member.user_id is not null and not private.interaction_blocked(c.user_id) then usernames.handle else null end label
  from private.project_manuscript_contributors(p_project) c
  left join private.usernames usernames on usernames.user_id=c.user_id
  left join public.project_members member on member.project_id=p_project and member.user_id=c.user_id
  order by c.user_id limit 500
 ) x;
 return jsonb_build_object('enabled',true,'candidates',result,'unknown_articles',unknown_articles,'overflow',greatest(0,count_rows-500));
end $$;
commit;
