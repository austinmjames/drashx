// Server-side metrics only. Use explicit connection settings, not a caller-supplied DSN.
export function analyticsPoolOptions(env) {
  const ref = env.NEXT_PUBLIC_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1];
  const host = env.DRASHX_METRICS_BUDGET_POOL_HOST;
  const password = env.DRASHX_METRICS_BUDGET_PASSWORD;
  if (!ref || !host || !/^aws-[0-9]+-[a-z0-9]+(?:-[a-z0-9]+)+\.pooler\.supabase\.com$/.test(host)
    || !password || password.trim() !== password) return null;
  return {
    host,
    port: 6543,
    user: `drashx_metrics_client.${ref}`,
    database: "postgres",
    password,
    ssl: { rejectUnauthorized: true },
    max: 1,
    // These bounds are in milliseconds, and no prepared statement name is used.
    connectionTimeoutMillis: 250,
    statement_timeout: 250,
    query_timeout: 350,
    idleTimeoutMillis: 10000,
    application_name: "drashx_metrics_budget",
    allowExitOnIdle: true,
  };
}

export const metricsIdentityFence = `
select case when current_user = 'drashx_metrics_client'
       and session_user = current_user
       and exists (
         select 1 from pg_catalog.pg_roles r
         where r.rolname = current_user and r.rolcanlogin
           and not r.rolsuper and not r.rolbypassrls and not r.rolcreaterole
           and not r.rolcreatedb and not r.rolreplication
       )
       and pg_catalog.pg_has_role(current_user, 'drashx_metrics_reserver', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'drashx_metrics_budget_owner', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'authenticated', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'service_role', 'MEMBER')
       then private.reserve_public_metrics_attempt()
       else false end as allowed
`;
