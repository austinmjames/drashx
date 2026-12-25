-- #167, #191: importing into a project is a Pro feature, for spreadsheets, USFM, USX and Word files.
-- The same Pro rule as #280: a paid author, or the complimentary grant on a project that account owns.
-- Undoing an earlier import stays open to everyone who could make it.
begin;
create function private.project_import_pro(p_project bigint,p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and (private.username_author_pro(p_user) or exists(select 1 from auth.users u join public.projects p on p.owner_id=u.id
  where u.id=p_user and p.id=p_project and to_jsonb(u)->'raw_app_meta_data'->'drashx_pro_for_owned_projects'='true'::jsonb)) $$;
create function public.project_import_pro(p_project bigint) returns boolean language sql stable security definer set search_path='' as $$
 select private.can_read(p_project) and private.project_import_pro(p_project,auth.uid()) $$;
-- Every import starts by recording its batch, so nothing can be imported around the page.
create function private.require_import_pro() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if not coalesce(private.project_import_pro(new.project_id,new.actor_id),false) then raise exception 'Importing needs Pro' using errcode='42501';end if;
 return new;
end $$;
create trigger require_import_pro before insert on private.project_import_batches for each row execute function private.require_import_pro();
revoke all on function private.project_import_pro(bigint,uuid),public.project_import_pro(bigint),private.require_import_pro() from public,anon,authenticated,service_role;
grant execute on function public.project_import_pro(bigint) to authenticated;
commit;
