import type { McpConsentClaims } from "./mcp-consent-intent";
import type { McpGatewayDependencies } from "./mcp-request-handler";
import type { TokenExchange, TokenRotation } from "./mcp-token-handler";

/** Unmounted adapter: a reviewed dedicated connection factory is injected
 * by server wiring, never selected by a user request. No DSN or key read here.
 * Its contract is a direct PostgreSQL session / transaction-mode connection
 * supporting a pinned transaction, unnamed bound queries and destroy-on-error. */
type StatementResult={ rows: readonly Record<string,unknown>[] };
export type McpExecutorConnection={
 query:(text:string,values?:readonly unknown[])=>Promise<StatementResult>;
 release:(destroy?:boolean)=>void;
};
export type McpExecutorConnectionFactory=()=>Promise<McpExecutorConnection>;
type DraftStore=Parameters<McpGatewayDependencies["storeDraft"]>[0];
type Endpoint="authorize"|"consent"|"token";
const loginPattern=/^drashx_mcp_login(?:_[a-z0-9]{1,24})?$/;
const hashPattern=/^sha256:[a-f0-9]{64}$/;
const unavailable=()=>new Error("MCP executor unavailable");

/** Pin the actual login and transaction-local role. Reject a superuser,
 * broad inherited or bypass-RLS account even if it could SET ROLE.
 * In PG16+, also require the single membership to be non-inheriting,
 * SET-enabled and not admin. The PG15 fallback uses NOINHERIT semantics.
 * No trust in a session-supplied custom GUC or caller-created role name. */
export const MCP_EXECUTOR_ROLE_CHECK_SQL=`
select coalesce(
 current_user::text='drashx_mcp_executor' and session_user::text=$1::text and current_database()=$2::text
 and s.rolcanlogin and not(s.rolsuper or s.rolbypassrls or s.rolcreaterole or s.rolcreatedb or s.rolreplication or s.rolinherit)
 and not(e.rolcanlogin or e.rolsuper or e.rolbypassrls or e.rolcreaterole or e.rolcreatedb or e.rolreplication or e.rolinherit)
 and (select count(*)=1 from pg_catalog.pg_auth_members m where m.member=s.oid)
 and exists(select 1 from pg_catalog.pg_auth_members m where m.member=s.oid and m.roleid=e.oid
  and not m.admin_option and not coalesce((pg_catalog.to_jsonb(m)->>'inherit_option')::boolean,false)
  and coalesce((pg_catalog.to_jsonb(m)->>'set_option')::boolean,true))
,false) as ok
from pg_catalog.pg_roles s cross join pg_catalog.pg_roles e
where s.rolname=session_user and e.rolname=current_user`;

const SQL={
 budget:"select public.mcp_oauth_attempt($1::text) as value",
 register:"select public.mcp_register_consent_intent($1::text,$2::uuid,$3::uuid,$4::uuid,$5::text,$6::text,$7::text,$8::bigint,$9::boolean,$10::boolean,$11::boolean,$12::text,$13::timestamptz,$14::text,$15::text) as value",
 exchange:"select public.mcp_exchange_code($1::text,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::text,$8::text,$9::text) as value",
 rotate:"select public.mcp_rotate_refresh($1::text,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::text) as value",
 scope:"select public.mcp_rate_scope($1::text) as value",
 draft:"select public.mcp_store_draft($1::text,$2::bigint,$3::uuid,$4::text,$5::text,$6::text,$7::text,$8::text) as value",
} as const;
type Operation=keyof typeof SQL;
function oneValue(result:StatementResult):unknown {
 if(result.rows.length!==1||!Object.hasOwn(result.rows[0],"value"))throw unavailable();
 return result.rows[0].value;
}
const checkedHash=(x:string)=>{if(typeof x!=="string"||!hashPattern.test(x))throw unavailable();return x;};

export function createMcpExecutorAdapter(connect:McpExecutorConnectionFactory,expectedLogin:string){
 if(!loginPattern.test(expectedLogin))throw unavailable();
 async function execute(operation:Operation,values:readonly unknown[]):Promise<unknown>{
  let client:McpExecutorConnection|undefined,started=false,successful=false;
  try{
   client=await connect();
   await client.query("begin");started=true;
   await client.query("set local statement_timeout = '5s'");
   await client.query("set local lock_timeout = '2s'");
   await client.query("set local idle_in_transaction_session_timeout = '6s'");
   await client.query("set local search_path = pg_catalog");
   await client.query("set local role drashx_mcp_executor");
   const check=await client.query(MCP_EXECUTOR_ROLE_CHECK_SQL,[expectedLogin,"postgres"]);
   if(check.rows.length!==1||check.rows[0].ok!==true)throw unavailable();
   const result=oneValue(await client.query(SQL[operation],values));
   // Never report a grant/draft/code issuance before commit is confirmed.
   await client.query("commit");started=false;successful=true;return result;
  }catch{
   if(started&&client)try{await client.query("rollback");}catch{/* discard contaminated connection */}
   // Do not forward a driver's message, detail, query parameters or DSN.
   throw unavailable();
  }finally{
   if(client)try{client.release(!successful);}catch{/* release is not confirmation; transaction commit already checked */}
  }
 }
 return {
  async reserve(endpoint:Endpoint):Promise<boolean>{
   if(endpoint!=="authorize"&&endpoint!=="consent"&&endpoint!=="token")return false;
   return await execute("budget",[endpoint])===true;
  },
  async register(intentHash:string,claims:McpConsentClaims):Promise<boolean>{
   const {request,session,projectId,expiresAt}=claims;
   return await execute("register",[checkedHash(intentHash),session.actorId,session.sessionId,request.clientId,claims.clientLabel,request.redirectUri,
    request.resource,projectId,request.scopes.includes("scripture:read"),request.scopes.includes("draft:commentary"),
    request.scopes.includes("draft:translation"),request.challenge,new Date(expiresAt).toISOString(),request.externalClientId??null,request.documentHash??null])===true;
  },
  exchange(input:TokenExchange):Promise<unknown>{
   return execute("exchange",[checkedHash(input.codeHash),input.clientId,input.redirectUri,input.resource,input.verifiedChallenge,checkedHash(input.accessHash),checkedHash(input.refreshHash),input.externalClientId??null,input.documentHash??null]);
  },
  rotate(input:TokenRotation):Promise<unknown>{
   return execute("rotate",[checkedHash(input.refreshHash),input.clientId,input.resource,checkedHash(input.newAccessHash),checkedHash(input.newRefreshHash),input.externalClientId??null,input.documentHash??null]);
  },
  authorizeAndReserve(tokenHash:string):Promise<unknown>{return execute("scope",[checkedHash(tokenHash)]);},
  storeDraft(input:DraftStore):Promise<unknown>{
   return execute("draft",[checkedHash(input.tokenHash),input.projectId,input.requestId,input.kind,input.sourceOsis,checkedHash(input.sourceTextHash),input.title,input.body]);
  },
 };
}
