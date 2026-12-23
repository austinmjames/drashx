-- #232: separately consented publication identity and real manuscript
-- contribution attribution. No private name, email or public profile is inferred.
begin;
create table private.publication_credit_controls(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.publication_credit_controls default values;
create table private.publication_credit_settings(
 user_id uuid primary key references auth.users(id) on delete cascade,
 credit text not null default '' check(char_length(credit)<=80 and credit=btrim(credit) and credit !~ '[[:cntrl:]]'),
 allow_username boolean not null default false,
 revision bigint not null default 0,
 updated_at timestamptz not null default now()
);
alter table private.publication_credit_controls enable row level security;
alter table private.publication_credit_settings enable row level security;
revoke all on private.publication_credit_controls,private.publication_credit_settings from public,anon,authenticated,service_role;
create function private.publication_credits_enabled() returns boolean
language sql stable security definer set search_path='' as $$ select coalesce((select enabled from private.publication_credit_controls where singleton),false) $$;
revoke all on function private.publication_credits_enabled() from public,anon,authenticated,service_role;

-- This migration predates the optional moderation table. If present, a
-- suspended actor may still withdraw their own consent, but not grant it or
-- retrieve the project contributor inventory.
create function private.credit_actor_eligible(p_user uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare suspended boolean;
begin
 if not private.invitation_confirmed_account(p_user) then return false;end if;
 if to_regclass('private.account_suspensions') is null then return true;end if;
 execute 'select exists(select 1 from private.account_suspensions where user_id=$1)' into suspended using p_user;
 return not coalesce(suspended,true);
end $$;
revoke all on function private.credit_actor_eligible(uuid) from public,anon,authenticated,service_role;

create function public.my_publication_credit() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',private.publication_credits_enabled(),'credit',coalesce(c.credit,''),
  'allow_username',coalesce(c.allow_username,false),'revision',coalesce(c.revision,0),'username',n.handle)
 from private.usernames n left join private.publication_credit_settings c on c.user_id=n.user_id
 where auth.uid() is not null and n.user_id=auth.uid()
$$;
revoke all on function public.my_publication_credit() from public,anon,authenticated,service_role;
grant execute on function public.my_publication_credit() to authenticated;
create function public.set_my_publication_credit(p_credit text,p_allow_username boolean,p_revision bigint) returns jsonb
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
   update private.publication_credit_settings set credit=cleaned,allow_username=p_allow_username,
   revision=revision+1,updated_at=now() where user_id=caller;
 end if;
 return public.my_publication_credit();
end $$;
revoke all on function public.set_my_publication_credit(text,boolean,bigint) from public,anon,authenticated,service_role;
grant execute on function public.set_my_publication_credit(text,boolean,bigint) to authenticated;

-- Article creator identity is defined in 20261222080459; no legacy inference.
-- Exact contributions to surviving manuscript content, not invitations,
-- replies, comments on articles or inferred authors. Translation is the latest
-- recorded editor of a surviving edited verse. Project membership includes former
-- contributor work, but only explicit print permissions may disclose their credit.
create function private.project_manuscript_contributors(p_project bigint)
returns table(user_id uuid,editor boolean,translator boolean)
language sql stable security definer set search_path='' as $$
 select w.user_id,bool_or(w.editor),bool_or(w.translator) from (
   select c.author_id user_id,true editor,false translator from public.commentaries c where c.project_id=p_project
   union all select a.credit_author_id,true,false from public.chapter_intro_articles a where a.project_id=p_project
   union all select t.updated_by,false,true from public.project_verse_translations t where t.project_id=p_project and t.is_edited
 ) w where w.user_id is not null group by w.user_id
$$;
revoke all on function private.project_manuscript_contributors(bigint) from public,anon,authenticated,service_role;

-- Authorized project members see only the currently approved print name;
-- an unapproved username is a project-only identification hint for current
-- nonblocked members, never returned as a name. Former unidentified contributors
-- are shown as pending without account-name/email disclosure.
create function public.project_credit_candidates(p_project bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); count_rows integer; result jsonb; unknown_articles bigint;
begin
 if caller is null or not private.credit_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) or not private.can_read(p_project) then return null;end if;
 if not private.publication_credits_enabled() then return jsonb_build_object('enabled',false);end if;
 select count(*) into count_rows from private.project_manuscript_contributors(p_project);
 select count(*) into unknown_articles from public.chapter_intro_articles where project_id=p_project and credit_author_id is null;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.user_id),'[]'::jsonb) into result from (
  select c.user_id,c.editor,c.translator,
   case when credit.credit<>'' then credit.credit when credit.allow_username then usernames.handle else null end name,
   case when member.user_id is not null and not private.interaction_blocked(c.user_id) then usernames.handle else null end label
  from private.project_manuscript_contributors(p_project) c
  left join private.publication_credit_settings credit on credit.user_id=c.user_id
  left join private.usernames usernames on usernames.user_id=c.user_id
  left join public.project_members member on member.project_id=p_project and member.user_id=c.user_id
  order by c.user_id limit 500
 ) x;
 return jsonb_build_object('enabled',true,'candidates',result,'unknown_articles',unknown_articles,'overflow',greatest(0,count_rows-500));
end $$;
revoke all on function public.project_credit_candidates(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_credit_candidates(bigint) to authenticated;

-- Do not persist linked approved names in the project settings. Only the
-- owner may edit linked choices/order/exclusions. Legacy manual credits remain
-- independent; linked names are freshly resolved when making each PDF.
create function private.guard_project_linked_credit_settings() returns trigger
language plpgsql security definer set search_path='' as $$
declare old_has boolean; new_has boolean; source jsonb;
begin
 old_has:=tg_op='UPDATE' and (coalesce(old.export_settings?'creditExclusions',false) or
  exists(select 1 from jsonb_array_elements(case when jsonb_typeof(old.export_settings->'credits')='array' then old.export_settings->'credits' else '[]'::jsonb end) r where r?'contributorId'));
 new_has:=coalesce(new.export_settings?'creditExclusions',false) or
  exists(select 1 from jsonb_array_elements(case when jsonb_typeof(new.export_settings->'credits')='array' then new.export_settings->'credits' else '[]'::jsonb end) r where r?'contributorId');
 if tg_op='UPDATE' and auth.uid() is not null and auth.uid()<>old.owner_id and (old_has or new_has)
   and (old.export_settings->'credits' is distinct from new.export_settings->'credits'
     or old.export_settings->'creditExclusions' is distinct from new.export_settings->'creditExclusions') then
   raise exception 'Only the project owner can change linked publication credits' using errcode='42501';
 end if;
 if new_has and jsonb_typeof(new.export_settings->'credits')='array' then
  select coalesce(jsonb_agg(case when row?'contributorId' then jsonb_set(row,'{name}','""'::jsonb,true) else row end order by ord),'[]'::jsonb)
    into source from jsonb_array_elements(new.export_settings->'credits') with ordinality as rows(row,ord);
  new.export_settings:=jsonb_set(new.export_settings,'{credits}',source,true);
 end if;
 return new;
end $$;
revoke all on function private.guard_project_linked_credit_settings() from public,anon,authenticated,service_role;
grant execute on function private.guard_project_linked_credit_settings() to authenticated;
create trigger guard_project_linked_credit_settings before insert or update of export_settings on public.projects
 for each row execute function private.guard_project_linked_credit_settings();
commit;
