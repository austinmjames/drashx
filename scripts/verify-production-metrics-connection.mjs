import pg from "pg";
import {analyticsPoolOptions} from "../lib/analytics-budget-settings.mjs";
import {productionAnalyticsEnvironment} from "../lib/analytics-production-environment.mjs";

const env=process.env;
if(env.VERCEL_ENV !== "production")process.exit(0);
// Connection setup is optional for an explicitly dormant rollback build.
// If configured, prove the exact scoped account every build; never reserve or send.
if(!env.DRASHX_METRICS_BUDGET_PASSWORD && env.DRASHX_PUBLIC_METRICS_ENABLED !== "1")process.exit(0);
if(!productionAnalyticsEnvironment(env)||!env.DRASHX_METRICS_BUDGET_PASSWORD){
  console.error("Production analytics connection preflight refused unexpected environment.");
  process.exit(52);
}
const cfg=analyticsPoolOptions(env);
if(!cfg)process.exit(52);
const client=new pg.Client({...cfg,connectionTimeoutMillis:8000,statement_timeout:2000,query_timeout:3000});
try {
  await client.connect();
  const result=await client.query(`select
    current_user='drashx_metrics_client' and session_user=current_user as identity,
    pg_has_role(current_user,'drashx_metrics_reserver','MEMBER') as reserver,
    not pg_has_role(current_user,'drashx_metrics_budget_owner','MEMBER') and not pg_has_role(current_user,'authenticated','MEMBER') and not pg_has_role(current_user,'service_role','MEMBER') as isolated,
    exists(select 1 from pg_roles where rolname=current_user and rolcanlogin and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolreplication) as unprivileged,
    not has_table_privilege(current_user,'private.metrics_delivery_usage','SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege(current_user,'private.metrics_delivery_limits','SELECT,INSERT,UPDATE,DELETE') as private_denied,
    has_function_privilege(current_user,'private.reserve_public_metrics_attempt()','EXECUTE') as reserver_only`);
  if(!result.rows[0]||!Object.values(result.rows[0]).every(v=>v===true))throw Error("Incorrect production metrics identity");
  console.log("Production metrics restricted TLS connection and ACL PASS; no reservation or provider event executed.");
}catch(e){
  console.error("Production metrics connection verification failed ("+(e.code??e.name)+"); no secret printed.");
  process.exitCode=52;
}finally{await client.end().catch(()=>{});}
