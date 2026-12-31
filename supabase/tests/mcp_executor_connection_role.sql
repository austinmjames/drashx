-- Disposable CI only: synthetic login with no credential. Never apply to hosted DB.
-- Isolate SET SESSION AUTHORIZATION cases in separate transactions.
-- CASE valid
begin;
create role drashx_mcp_login_fixture login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant drashx_mcp_executor to drashx_mcp_login_fixture with admin false, inherit false, set true;
create function pg_temp.mcp_guard_ok(v boolean,expected boolean,msg text) returns void language plpgsql as $$
begin if coalesce(v,false) is distinct from expected then raise exception 'MCP login guard failure: %',msg;end if;end$$;
create function pg_temp.mcp_fixture_role_guard() returns boolean language sql stable as $$
-- BEGIN PINNED ROLE GUARD
select coalesce(
 current_user::text='drashx_mcp_executor' and session_user::text='drashx_mcp_login_fixture'::text and current_database()=current_database()::text
 and s.rolcanlogin and not(s.rolsuper or s.rolbypassrls or s.rolcreaterole or s.rolcreatedb or s.rolreplication or s.rolinherit)
 and not(e.rolcanlogin or e.rolsuper or e.rolbypassrls or e.rolcreaterole or e.rolcreatedb or e.rolreplication or e.rolinherit)
 and (select count(*)=1 from pg_catalog.pg_auth_members m where m.member=s.oid)
 and exists(select 1 from pg_catalog.pg_auth_members m where m.member=s.oid and m.roleid=e.oid
  and not m.admin_option and not coalesce((pg_catalog.to_jsonb(m)->>'inherit_option')::boolean,false)
  and coalesce((pg_catalog.to_jsonb(m)->>'set_option')::boolean,true))
,false) as ok
from pg_catalog.pg_roles s cross join pg_catalog.pg_roles e
where s.rolname=session_user and e.rolname=current_user
-- END PINNED ROLE GUARD
$$;
set local session authorization drashx_mcp_login_fixture;
select pg_temp.mcp_guard_ok(pg_temp.mcp_fixture_role_guard(),false,'must SET LOCAL ROLE');
set local role drashx_mcp_executor;
select pg_temp.mcp_guard_ok(pg_temp.mcp_fixture_role_guard(),true,'valid dedicated login and exact role');
rollback;

-- CASE extra
begin;
create role drashx_mcp_login_fixture login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant drashx_mcp_executor to drashx_mcp_login_fixture with admin false, inherit false, set true;
create function pg_temp.mcp_guard_ok(v boolean,expected boolean,msg text) returns void language plpgsql as $$
begin if coalesce(v,false) is distinct from expected then raise exception 'MCP login guard failure: %',msg;end if;end$$;
create function pg_temp.mcp_fixture_role_guard() returns boolean language sql stable as $$
-- BEGIN PINNED ROLE GUARD
select coalesce(
 current_user::text='drashx_mcp_executor' and session_user::text='drashx_mcp_login_fixture'::text and current_database()=current_database()::text
 and s.rolcanlogin and not(s.rolsuper or s.rolbypassrls or s.rolcreaterole or s.rolcreatedb or s.rolreplication or s.rolinherit)
 and not(e.rolcanlogin or e.rolsuper or e.rolbypassrls or e.rolcreaterole or e.rolcreatedb or e.rolreplication or e.rolinherit)
 and (select count(*)=1 from pg_catalog.pg_auth_members m where m.member=s.oid)
 and exists(select 1 from pg_catalog.pg_auth_members m where m.member=s.oid and m.roleid=e.oid
  and not m.admin_option and not coalesce((pg_catalog.to_jsonb(m)->>'inherit_option')::boolean,false)
  and coalesce((pg_catalog.to_jsonb(m)->>'set_option')::boolean,true))
,false) as ok
from pg_catalog.pg_roles s cross join pg_catalog.pg_roles e
where s.rolname=session_user and e.rolname=current_user
-- END PINNED ROLE GUARD
$$;
create role drashx_mcp_extra_fixture nologin;
grant drashx_mcp_extra_fixture to drashx_mcp_login_fixture with admin false, inherit false, set true;
set local session authorization drashx_mcp_login_fixture;
set local role drashx_mcp_executor;
select pg_temp.mcp_guard_ok(pg_temp.mcp_fixture_role_guard(),false,'additional membership rejected');
rollback;

-- CASE owner
begin;
create role drashx_mcp_login_fixture login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant drashx_mcp_executor to drashx_mcp_login_fixture with admin false, inherit false, set true;
create function pg_temp.mcp_guard_ok(v boolean,expected boolean,msg text) returns void language plpgsql as $$
begin if coalesce(v,false) is distinct from expected then raise exception 'MCP login guard failure: %',msg;end if;end$$;
create function pg_temp.mcp_fixture_role_guard() returns boolean language sql stable as $$
-- BEGIN PINNED ROLE GUARD
select coalesce(
 current_user::text='drashx_mcp_executor' and session_user::text='drashx_mcp_login_fixture'::text and current_database()=current_database()::text
 and s.rolcanlogin and not(s.rolsuper or s.rolbypassrls or s.rolcreaterole or s.rolcreatedb or s.rolreplication or s.rolinherit)
 and not(e.rolcanlogin or e.rolsuper or e.rolbypassrls or e.rolcreaterole or e.rolcreatedb or e.rolreplication or e.rolinherit)
 and (select count(*)=1 from pg_catalog.pg_auth_members m where m.member=s.oid)
 and exists(select 1 from pg_catalog.pg_auth_members m where m.member=s.oid and m.roleid=e.oid
  and not m.admin_option and not coalesce((pg_catalog.to_jsonb(m)->>'inherit_option')::boolean,false)
  and coalesce((pg_catalog.to_jsonb(m)->>'set_option')::boolean,true))
,false) as ok
from pg_catalog.pg_roles s cross join pg_catalog.pg_roles e
where s.rolname=session_user and e.rolname=current_user
-- END PINNED ROLE GUARD
$$;
set local role drashx_mcp_executor;
select pg_temp.mcp_guard_ok(pg_temp.mcp_fixture_role_guard(),false,'migration owner is not the intended login');
rollback;
