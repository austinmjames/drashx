-- Explicit disjoint privilege review for every active app SECURITY DEFINER
-- routine. Review any intentional new anonymous/service endpoint explicitly.
begin;
do $$
declare
 anon_expected text[]:=array['public.my_pro_waitlist()','public.account_referrals_available()','public.registration_custom_avatar_available()','public.registration_look_available()','public.registration_custom_avatar_redesign_available()','public.list_public_chapter_works(text, integer)','public.list_project_previews(uuid)','public.list_public_project_works(uuid)','public.public_work_sitemap(integer)','public.public_work_sitemap_count()','public.read_identity_card(text)','public.read_link_share(uuid)','public.read_project_community(uuid)','public.public_profile_joined(text)','public.read_public_profile(text)','public.read_profile_badges(text)','public.read_profile_recommendations(text)','public.read_public_profile_portfolio(text)','public.read_published_project(uuid)','public.read_published_research(uuid)','public.list_published_research(uuid)','public.read_published_work(uuid)','public.resolve_public_username_alias(text)','public.search_public_profiles(text)','public.section_translation_capability(bigint)','public.read_project_announcement_comments(uuid, uuid, timestamp with time zone, uuid, integer)','public.read_project_announcement_discussion_summaries(uuid)'];
 mcp_expected text[]:=array['public.mcp_register_consent_intent(text, uuid, uuid, uuid, text, text, text, bigint, boolean, boolean, boolean, text, timestamp with time zone, text, text)','public.mcp_oauth_attempt(text)','public.mcp_resource_scope(text)','public.mcp_rate_scope(text)','public.mcp_exchange_code(text, uuid, text, text, text, text, text, text, text)','public.mcp_rotate_refresh(text, uuid, text, text, text, text, text)','public.mcp_store_draft(text, bigint, uuid, text, text, text, text, text)'];
 service_expected text[]:=array['private.article_mentions_enabled()','private.custom_avatar_enabled()','private.custom_avatar_expanded_enabled()','private.custom_avatar_slots_enabled()','private.custom_avatar_studio_enabled()','private.custom_avatar_redesign_enabled()','private.interaction_blocked(uuid)','private.reply_threads_enabled()'];
 effective_anon text[]; effective_service text[]; effective_mcp text[]; all_mcp text[]; row record;
begin
 for row in select p.oid,format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature,p.proconfig,p.proacl,p.proowner
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.prosecdef and n.nspname in ('public','private')
 loop
  if not coalesce(row.proconfig @> array['search_path=""'],false) and not (row.signature='private.reserve_public_metrics_attempt()' and coalesce(row.proconfig @> array['search_path=pg_catalog'],false)) then
   raise exception 'SECURITY DEFINER search path not fixed: %',row.signature;
  end if;
  if exists(select 1 from aclexplode(coalesce(row.proacl,acldefault('f',row.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE') then
   raise exception 'SECURITY DEFINER PUBLIC EXECUTE: %',row.signature;
  end if;
 end loop;
 select coalesce(array_agg(signature order by signature),'{}'::text[]) into effective_anon from (
  select format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where p.prosecdef and n.nspname in ('public','private') and has_function_privilege('anon',p.oid,'EXECUTE')) a;
 select coalesce(array_agg(signature order by signature),'{}'::text[]) into effective_service from (
  select format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where p.prosecdef and n.nspname in ('public','private') and has_function_privilege('service_role',p.oid,'EXECUTE')) a;
 select coalesce(array_agg(signature order by signature),'{}'::text[]) into effective_mcp from (
  select format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where p.prosecdef and n.nspname in ('public','private') and has_function_privilege('drashx_mcp_executor',p.oid,'EXECUTE')) a;
 if not (effective_mcp @> mcp_expected and mcp_expected @> effective_mcp) then raise exception 'Unexpected MCP executor SECURITY DEFINER grants: %',effective_mcp;end if;
 select coalesce(array_agg(signature order by signature),'{}'::text[]) into all_mcp from (
  select format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname in ('public','private','auth') and has_schema_privilege('drashx_mcp_executor',n.oid,'USAGE')
   and has_function_privilege('drashx_mcp_executor',p.oid,'EXECUTE')) a;
 if not (all_mcp @> mcp_expected and mcp_expected @> all_mcp) then raise exception 'Unexpected MCP executor callable app routines: %',all_mcp;end if;
 if exists(select 1 from pg_roles where rolname='drashx_mcp_executor' and (rolcanlogin or rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication or rolinherit))
  or not exists(select 1 from pg_roles where rolname='drashx_mcp_executor') then raise exception 'Unsafe MCP executor role attributes';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private','auth') and c.relkind in('r','p','v','m','f')
  and (has_table_privilege('drashx_mcp_executor',c.oid,'SELECT') or has_table_privilege('drashx_mcp_executor',c.oid,'INSERT')
  or has_table_privilege('drashx_mcp_executor',c.oid,'UPDATE') or has_table_privilege('drashx_mcp_executor',c.oid,'DELETE')
  or has_table_privilege('drashx_mcp_executor',c.oid,'TRUNCATE') or has_table_privilege('drashx_mcp_executor',c.oid,'REFERENCES') or has_table_privilege('drashx_mcp_executor',c.oid,'TRIGGER')))
 then raise exception 'MCP executor direct table privileges';end if;
 if has_schema_privilege('drashx_mcp_executor','private','CREATE') or has_schema_privilege('drashx_mcp_executor','public','CREATE') or
 has_function_privilege('drashx_mcp_executor','public.mcp_complete_consent_intent(text,text,boolean)','EXECUTE') or
 has_function_privilege('drashx_mcp_executor','public.mcp_deny_consent_intent(text)','EXECUTE') or
 has_function_privilege('drashx_mcp_executor','public.mcp_my_consent_projects(boolean,boolean,bigint,integer)','EXECUTE') or
 has_function_privilege('drashx_mcp_executor','public.mcp_my_consent_project(bigint,boolean,boolean)','EXECUTE') or
 has_function_privilege('drashx_mcp_executor','private.mcp_authorize_code(uuid,text,text,bigint,boolean,boolean,boolean,text,text,boolean,text,text)','EXECUTE')
 then raise exception 'MCP executor may not create objects or complete user consent';end if;
 if not (effective_anon @> anon_expected and anon_expected @> effective_anon) then raise exception 'Unexpected SECURITY DEFINER anon grants: %',effective_anon;end if;
 if not (effective_service @> service_expected and service_expected @> effective_service) then raise exception 'Unexpected SECURITY DEFINER service grants: %',effective_service;end if;
 if not has_function_privilege('authenticated','public.accept_my_invites()','EXECUTE') or not has_function_privilege('authenticated','public.accept_project_invite(text)','EXECUTE')
  or not has_function_privilege('authenticated','public.has_current_legal_acceptance(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.search_public_profiles(text)','EXECUTE')
  or not has_function_privilege('authenticated','public.seed_project_book(bigint,bigint)','EXECUTE') then raise exception 'Signed-in operation grant lost';end if;
 if not has_function_privilege('authenticated','public.mcp_my_consent_projects(boolean,boolean,bigint,integer)','EXECUTE') or not has_function_privilege('authenticated','public.mcp_my_consent_project(bigint,boolean,boolean)','EXECUTE') or has_function_privilege('authenticated','private.mcp_project_selector_actor()','EXECUTE') then raise exception 'MCP selector grant changed';end if;
 if not has_function_privilege('drashx_metrics_reserver','private.reserve_public_metrics_attempt()','EXECUTE') or has_function_privilege('authenticated','private.reserve_public_metrics_attempt()','EXECUTE') then raise exception 'Dedicated metrics grant changed';end if;
 if exists(select 1 from pg_roles where rolname='supabase_auth_admin') then
  if not has_function_privilege('supabase_auth_admin','private.insert_profile_for_user()','EXECUTE') or not has_function_privilege('supabase_auth_admin','private.profile_from_metadata(jsonb)','EXECUTE') then raise exception 'Auth signup trigger grant lost';end if;
 end if;
end $$;
rollback;
