-- #280: importing your own work is a Pro feature, using the same author entitlement as usernames and credits.
-- Everyone can still see and delete their own saved copies, and a copy is still kept when they leave a project,
-- so nothing is lost by upgrading later.
begin;
-- Pro for this feature: a paid author, or the existing complimentary grant for projects that account owns,
-- because an import always creates a project of your own.
create function private.work_import_pro(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.username_author_pro(p_user) or exists(select 1 from auth.users u where u.id=p_user and to_jsonb(u)->'raw_app_meta_data'->'drashx_pro_for_owned_projects'='true'::jsonb) $$;
-- Called first by both the preview and the import, so neither can run without Pro.
create or replace function private.check_work_choice(p_sources text[],p_kinds text[]) returns void language plpgsql stable security definer set search_path='' as $$ begin
 if auth.uid() is null or not private.work_import_pro(auth.uid()) then raise exception 'Importing needs Pro' using errcode='42501';end if;
 if p_sources is null or coalesce(cardinality(p_sources),0) not between 1 and 20 or array_position(p_sources,null) is not null or (select count(distinct x)<>count(*) from unnest(p_sources) x)
  or exists(select 1 from unnest(p_sources) x where x !~ '^(project|saved):[1-9][0-9]{0,17}$')
  or p_kinds is null or coalesce(cardinality(p_kinds),0) not between 1 and 3 or array_position(p_kinds,null) is not null or not p_kinds<@array['commentary','translation','article'] then
  raise exception 'Choose what to import' using errcode='22023';end if;
end $$;
-- Null while import is off.
create function public.my_work_import_access() returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
 return jsonb_build_object('pro',private.work_import_pro(private.work_import_user()));
 exception when insufficient_privilege then return null;
end $$;
revoke all on function private.work_import_pro(uuid),private.check_work_choice(text[],text[]),public.my_work_import_access() from public,anon,authenticated,service_role;
grant execute on function public.my_work_import_access() to authenticated;
commit;
