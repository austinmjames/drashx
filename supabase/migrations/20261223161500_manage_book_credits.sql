-- #380: saved, explicitly consented book credits and independent future-project defaults.
-- Existing publication projections and previous credit choices are not changed by installation.
begin;
create table private.book_credit_manager_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.book_credit_manager_controls default values;
create table private.saved_book_credits(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(char_length(name) between 1 and 80 and name=btrim(name) and name !~ '[[:cntrl:]]'),
 role text not null default '' check(char_length(role)<=80 and role=btrim(role) and role !~ '[[:cntrl:]]'),
 unique(user_id,id)
);
create table private.book_credit_manager_state(
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0 check(revision>=0),
 initialized boolean not null default false,
 default_credit_id bigint,
 foreign key(user_id,default_credit_id) references private.saved_book_credits(user_id,id) on delete no action deferrable initially deferred
);
alter table private.project_credit_choices
 add column saved_credit_id bigint,
 add column managed_snapshot boolean not null default false,
 add foreign key(user_id,saved_credit_id) references private.saved_book_credits(user_id,id) on delete no action deferrable initially deferred;
alter table private.book_credit_manager_controls enable row level security;
alter table private.saved_book_credits enable row level security;
alter table private.book_credit_manager_state enable row level security;
revoke all on private.book_credit_manager_controls,private.saved_book_credits,private.book_credit_manager_state from public,anon,authenticated,service_role;
revoke all on sequence private.saved_book_credits_id_seq from public,anon,authenticated,service_role;
-- Copy only already-approved legacy global credit/username, never account Name/email.
insert into private.saved_book_credits(user_id,name,role)
select g.user_id,case when g.credit<>'' then g.credit else n.handle end,
 coalesce(case when not g.use_name and g.credit<>'' then nullif(g.custom_role,'') end,nullif(g.default_role,''),'')
from private.publication_credit_settings g join private.usernames n on n.user_id=g.user_id
where g.credit<>'' or g.allow_username;
insert into private.book_credit_manager_state(user_id,default_credit_id)
select user_id,id from private.saved_book_credits;
create function private.book_credit_manager_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select private.credit_preferences_enabled() and private.project_credit_choices_enabled()
 and coalesce((select enabled from private.book_credit_manager_controls where singleton),false)
$$;
revoke all on function private.book_credit_manager_enabled() from public,anon,authenticated,service_role;

-- Snapshot roles must not inherit a later unrelated global role. Existing rows
-- (not opted in) keep the exact previous resolver.
create or replace function private.printable_project_credit_role(p_user uuid,p_project bigint) returns text
language sql stable security definer set search_path='' as $$
 select case when private.printable_project_credit(p_user,p_project) is null then null
  when c.managed_snapshot then nullif(c.credit_role,'')
  else coalesce(nullif(c.credit_role,''),case when g.use_name=false and g.credit<>'' then nullif(g.custom_role,'') end,nullif(g.default_role,'')) end
 from private.usernames n left join private.publication_credit_settings g on g.user_id=n.user_id
 left join private.project_credit_choices c on c.user_id=n.user_id and c.project_id=p_project
 where n.user_id=p_user
$$;
-- Older explicit choices remain compatible. If an old editor changes a choice,
-- clear a saved-card association that no longer matches the approved snapshot.
create function private.reconcile_managed_book_credit() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.saved_credit_id is not null and not exists(
  select 1 from private.saved_book_credits s where s.user_id=new.user_id and s.id=new.saved_credit_id
   and new.mode='custom' and new.credit=s.name and new.credit_role=s.role
 ) then new.saved_credit_id:=null;new.managed_snapshot:=old.managed_snapshot and new.mode='withhold';
 elsif old.managed_snapshot and new.saved_credit_id is null and old.saved_credit_id is null
   and (new.mode is distinct from old.mode or new.credit is distinct from old.credit or new.credit_role is distinct from old.credit_role)
   and new.managed_snapshot is not distinct from old.managed_snapshot and new.mode not in ('custom','withhold')
 then new.managed_snapshot:=false;end if;
 return new;
end $$;
revoke all on function private.reconcile_managed_book_credit() from public,anon,authenticated,service_role;
create trigger reconcile_managed_book_credit before update on private.project_credit_choices for each row execute function private.reconcile_managed_book_credit();

-- Only called by checked manager/invite/join routines. Write an exact approval
-- snapshot to the canonical project choice, so export/withdrawal and rollback agree.
create function private.write_managed_book_credit(p_user uuid,p_project bigint,p_title text,p_card bigint,p_name text,p_role text) returns void
language sql security definer set search_path='' as $$
 insert into private.project_credit_choices(user_id,project_id,project_label,mode,credit,credit_role,saved_credit_id,managed_snapshot)
 values(p_user,p_project,p_title,case when p_name is null then 'withhold' else 'custom' end,coalesce(p_name,''),coalesce(p_role,''),p_card,true)
 on conflict(user_id,project_id) do update set project_label=excluded.project_label,mode=excluded.mode,credit=excluded.credit,
 credit_role=excluded.credit_role,saved_credit_id=excluded.saved_credit_id,managed_snapshot=true,
 revision=private.project_credit_choices.revision+1,updated_at=now()
$$;
revoke all on function private.write_managed_book_credit(uuid,bigint,text,bigint,text,text) from public,anon,authenticated,service_role;

create function public.my_book_credit_manager() returns jsonb
language sql stable security definer set search_path='' as $$
 with caller as(select auth.uid() uid),
 rows as(
  select p.id,p.title,true member,c.revision,c.saved_credit_id from caller join public.project_members m on m.user_id=caller.uid
   join public.projects p on p.id=m.project_id left join private.project_credit_choices c on c.user_id=caller.uid and c.project_id=p.id
  union all
  select c.project_id,c.project_label,false,c.revision,c.saved_credit_id from caller join private.project_credit_choices c on c.user_id=caller.uid
   where not exists(select 1 from public.project_members m where m.user_id=caller.uid and m.project_id=c.project_id)
 )
 select case when caller.uid is null then null else jsonb_build_object(
 'enabled',private.book_credit_manager_enabled(),'pro',private.username_author_pro(caller.uid),'revision',coalesce(s.revision,0),
 'default_id',s.default_credit_id,'initialized',coalesce(s.initialized,false),
 'credits',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'role',a.role) order by a.id) from private.saved_book_credits a where a.user_id=caller.uid),'[]'::jsonb),
 'projects',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'member',r.member,'revision',coalesce(r.revision,0),
 'saved_credit_id',r.saved_credit_id,'name',private.printable_project_credit(caller.uid,r.id),'role',private.printable_project_credit_role(caller.uid,r.id)) order by r.member desc,r.title,r.id) from rows r),'[]'::jsonb)
 ) end from caller left join private.book_credit_manager_state s on s.user_id=caller.uid
$$;
revoke all on function public.my_book_credit_manager() from public,anon,authenticated,service_role;
grant execute on function public.my_book_credit_manager() to authenticated;

-- One checked transaction: validate revision, entitlement, exact confirmation
-- and membership count before any changes. The per-user state row serializes
-- simultaneous card/default/assignment operations and future membership triggers.
create function public.manage_my_book_credits(p_operation text,p_revision bigint,p_card bigint,p_name text,p_role text,
 p_default boolean,p_apply_all boolean,p_confirm text,p_count integer,p_project bigint,p_project_revision bigint,p_consent boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); s private.book_credit_manager_state%rowtype; card private.saved_book_credits%rowtype;
 card_count integer; member_count integer; target record; name_text text; role_text text; pro boolean; replacing boolean; chosen bigint;
begin
 if caller is null or p_revision is null or p_revision<0 or p_default is null or p_apply_all is null or p_consent is null
  or p_operation is null or p_operation not in ('create','edit','default','assign','apply','withdraw-all','withdraw-project') then return false;end if;
 replacing:=p_apply_all or p_operation in ('apply','withdraw-all');
 if p_apply_all and p_operation not in ('create','edit') or p_default and p_operation not in ('create','edit') then return false;end if;
 if p_operation not in ('withdraw-all','withdraw-project') and not(p_operation='default' and p_card is null) and (not private.book_credit_manager_enabled()
  or not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller)) then return false;end if;
 if p_operation in ('create','edit','assign','apply') and not p_consent then return false;end if;
 if p_operation='default' and p_card is not null and not p_consent then return false;end if;
 if p_operation in ('create','edit') then
   name_text:=private.clean_credit_role(p_name);role_text:=private.clean_credit_role(p_role);
   if coalesce(name_text,'')='' or role_text is null then return false;end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:book-credits:'||caller,0));
 select * into s from private.book_credit_manager_state where user_id=caller for update;
 if not found then s.user_id:=caller;s.revision:=0;s.initialized:=false;end if;
 if s.revision<>p_revision then return false;end if;
 pro:=private.username_author_pro(caller);
 select count(*) into card_count from private.saved_book_credits where user_id=caller;
 if p_operation='create' and (p_card is not null or card_count>=100 or (not pro and card_count>=1)) then return false;end if;
 if p_card is not null then
   select * into card from private.saved_book_credits where user_id=caller and id=p_card;
   if not found then return false;end if;
 end if;
 if p_operation in ('edit','assign','apply') and p_card is null then return false;end if;
 if not pro and card_count>1 and p_operation in ('edit','assign','apply','default') and p_card is not null and p_card is distinct from s.default_credit_id then return false;end if;
 if p_operation='assign' and not pro then return false;end if;
 if replacing then
   perform 1 from public.project_members m where m.user_id=caller order by m.project_id for key share;
   select count(*) into member_count from public.project_members where user_id=caller;
   if p_confirm is distinct from 'APPLY TO ALL' or p_count is distinct from member_count then return false;end if;
 end if;
 if p_operation in ('assign','withdraw-project') then
   select p.id,p.title,coalesce(c.revision,0) revision,true member into target from public.projects p
   join public.project_members m on m.project_id=p.id and m.user_id=caller
   left join private.project_credit_choices c on c.user_id=caller and c.project_id=p.id where p.id=p_project for key share of m;
   if not found then
     if p_operation<>'withdraw-project' then return false;end if;
     select c.project_id id,c.project_label title,c.revision,false member into target from private.project_credit_choices c where c.user_id=caller and c.project_id=p_project;
     if not found then return false;end if;
   end if;
   if p_project_revision is null or target.revision<>p_project_revision then return false;end if;
   -- A Free account may withdraw a grandfathered former/current choice, but may
   -- not use this endpoint to create new per-project credit variations.
   if p_operation='withdraw-project' and target.member and not pro and not exists(
     select 1 from private.project_credit_choices c where c.user_id=caller and c.project_id=p_project and c.mode='custom'
   ) then return false;end if;
 end if;
 insert into private.book_credit_manager_state(user_id) values(caller) on conflict do nothing;
 if not s.initialized then
   -- Freeze each current project's exact previously approved name/role before
   -- any future-default change. Existing custom, no-credit and owner PDF choices
   -- are preserved verbatim; former projects are not reassigned.
   for target in select p.id,p.title,private.printable_project_credit(caller,p.id) name,
      private.printable_project_credit_role(caller,p.id) role
     from public.project_members m join public.projects p on p.id=m.project_id where m.user_id=caller order by p.id
   loop perform private.write_managed_book_credit(caller,target.id,target.title,null,target.name,target.role);end loop;
   update private.book_credit_manager_state set initialized=true where user_id=caller;
 end if;
 if p_operation='create' then
   insert into private.saved_book_credits(user_id,name,role) values(caller,name_text,role_text) returning * into card;
 elsif p_operation='edit' then
   update private.saved_book_credits set name=name_text,role=role_text where user_id=caller and id=p_card returning * into card;
 end if;
 chosen:=card.id;
 if p_default or p_operation='default' then
   update private.book_credit_manager_state set default_credit_id=chosen where user_id=caller;
 end if;
 if replacing then
   for target in select p.id,p.title from public.project_members m join public.projects p on p.id=m.project_id where m.user_id=caller order by p.id
   loop
     if p_operation='withdraw-all' then perform private.write_managed_book_credit(caller,target.id,target.title,null,null,null);
     else perform private.write_managed_book_credit(caller,target.id,target.title,card.id,card.name,card.role);end if;
   end loop;
 elsif p_operation='assign' then
   select p.title into name_text from public.projects p join public.project_members m on m.project_id=p.id where m.user_id=caller and p.id=p_project;
   perform private.write_managed_book_credit(caller,p_project,name_text,card.id,card.name,card.role);
 elsif p_operation='withdraw-project' then
   select coalesce(p.title,c.project_label) into name_text from private.project_credit_choices c left join public.projects p on p.id=c.project_id
   and exists(select 1 from public.project_members m where m.user_id=caller and m.project_id=c.project_id) where c.user_id=caller and c.project_id=p_project;
   if name_text is null then select p.title into name_text from public.projects p join public.project_members m on m.project_id=p.id where m.user_id=caller and p.id=p_project;end if;
   perform private.write_managed_book_credit(caller,p_project,name_text,null,null,null);
 end if;
 update private.book_credit_manager_state set revision=revision+1 where user_id=caller;
 return true;
end $$;
revoke all on function public.manage_my_book_credits(text,bigint,bigint,text,text,boolean,boolean,text,integer,bigint,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.manage_my_book_credits(text,bigint,bigint,text,text,boolean,boolean,text,integer,bigint,bigint,boolean) to authenticated;

-- Every newly joined project receives only the chosen future default. Existing
-- choice rows / withdrawals survive rejoining, entitlement changes and rollback.
create or replace function private.pending_credit_on_join() returns trigger
language plpgsql security definer set search_path='' as $$
declare s private.book_credit_manager_state%rowtype; c private.saved_book_credits%rowtype; title text;
begin
 perform pg_advisory_xact_lock(hashtextextended('drashx:book-credits:'||new.user_id,0));
 select * into s from private.book_credit_manager_state where user_id=new.user_id for update;
 if s.initialized then
  if private.book_credit_manager_enabled() and private.credit_actor_eligible(new.user_id) and public.has_current_legal_acceptance(new.user_id) then
    select * into c from private.saved_book_credits where user_id=new.user_id and id=s.default_credit_id;
  end if;
  select p.title into title from public.projects p where p.id=new.project_id;
  insert into private.project_credit_choices(user_id,project_id,project_label,mode,credit,credit_role,saved_credit_id,managed_snapshot)
  values(new.user_id,new.project_id,title,case when c.id is null then 'withhold' else 'custom' end,coalesce(c.name,''),coalesce(c.role,''),c.id,true)
  on conflict do nothing;
 elsif auth.uid()=new.user_id and new.role<>'owner' and private.project_credit_choices_enabled() then
  insert into private.project_credit_choices(user_id,project_id,project_label,mode)
   select new.user_id,new.project_id,p.title,'withhold' from public.projects p where p.id=new.project_id on conflict do nothing;
 end if;
 return new;
end $$;

-- Managed users can confirm a saved credit (or skip) on modern invitations.
-- Older invitation forms fail safely rather than overwrite a new managed choice.
alter function private.apply_invite_credit_choice(bigint,text,text,bigint,text) rename to apply_invite_credit_choice_legacy;
create function private.apply_invite_credit_choice(p_project bigint,p_mode text,p_credit text,p_global_revision bigint,p_expected_name text) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); s private.book_credit_manager_state%rowtype; c private.saved_book_credits%rowtype; title text;
begin
 if caller is null then return false;end if;
 select * into s from private.book_credit_manager_state where user_id=caller for update;
 if not coalesce(s.initialized,false) then return private.apply_invite_credit_choice_legacy(p_project,p_mode,p_credit,p_global_revision,p_expected_name);end if;
 select p.title into title from public.projects p join public.project_members m on m.project_id=p.id where p.id=p_project and m.user_id=caller;
 if title is null then return false;end if;
 if p_mode='withhold' then perform private.write_managed_book_credit(caller,p_project,title,null,null,null);
 elsif p_mode='saved' and private.book_credit_manager_enabled() and private.credit_actor_eligible(caller)
   and public.has_current_legal_acceptance(caller) and p_global_revision=s.revision and p_credit~'^[1-9][0-9]{0,15}$' then
   select * into c from private.saved_book_credits where user_id=caller and id=p_credit::bigint;
   if c.id is null or c.name is distinct from p_expected_name or (not private.username_author_pro(caller) and c.id is distinct from s.default_credit_id and (select count(*) from private.saved_book_credits where user_id=caller)>1) then return false;end if;
   perform private.write_managed_book_credit(caller,p_project,title,c.id,c.name,c.role);
 else return false;end if;
 update private.book_credit_manager_state set revision=revision+1 where user_id=caller;return true;
end $$;
revoke all on function private.apply_invite_credit_choice(bigint,text,text,bigint,text) from public,anon,authenticated,service_role;
create or replace function public.invite_credit_options() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null else jsonb_build_object(
 'enabled',private.project_credit_choices_enabled(),'pro',private.username_author_pro(auth.uid()),'global',public.my_publication_credit(),
 'manager',case when coalesce(s.initialized,false) then jsonb_build_object('revision',s.revision,'default_id',s.default_credit_id,
   'credits',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'role',c.role) order by c.id)
     from private.saved_book_credits c where c.user_id=auth.uid() and private.book_credit_manager_enabled()
     and (private.username_author_pro(auth.uid()) or c.id=s.default_credit_id or (select count(*) from private.saved_book_credits where user_id=auth.uid())=1)),'[]'::jsonb)) end)
 end from (select auth.uid() uid) a left join private.book_credit_manager_state s on s.user_id=a.uid
$$;
-- Explicitly uncredited managed assignments are not pending approvals and do
-- not appear in automatic contributor candidate lists. An old preview with such
-- a linked credit fails the existing fresh-catalog check before printing.
create or replace function public.project_credit_candidates(p_project bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); count_rows integer; result jsonb; unknown_articles bigint;
begin
 if caller is null or not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) or not private.can_read(p_project) then return null;end if;
 if not private.publication_credits_enabled() then return jsonb_build_object('enabled',false);end if;
 select count(*) into count_rows from private.project_manuscript_contributors(p_project) c
 where not exists(select 1 from private.project_credit_choices x where x.project_id=p_project and x.user_id=c.user_id and x.managed_snapshot and x.mode='withhold');
 select count(*) into unknown_articles from public.chapter_intro_articles where project_id=p_project and credit_author_id is null;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.user_id),'[]'::jsonb) into result from (
  select c.user_id,c.editor,c.translator,private.printable_project_credit(c.user_id,p_project) name,
   private.printable_project_credit_role(c.user_id,p_project) preferred_role,
   case when member.user_id is not null and not private.interaction_blocked(c.user_id) then usernames.handle else null end label
  from private.project_manuscript_contributors(p_project) c
  left join private.usernames usernames on usernames.user_id=c.user_id
  left join public.project_members member on member.project_id=p_project and member.user_id=c.user_id
  where not exists(select 1 from private.project_credit_choices a where a.project_id=p_project and a.user_id=c.user_id and a.managed_snapshot and a.mode='withhold')
  order by c.user_id limit 500
 ) x;
 return jsonb_build_object('enabled',true,'candidates',result,'unknown_articles',unknown_articles,'overflow',greatest(0,count_rows-500));
end $$;
commit;
