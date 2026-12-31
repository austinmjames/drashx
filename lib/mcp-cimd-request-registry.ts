import {reviewedMcpCimdRegistryEntry,selectPinnedMcpCimdPolicy,type McpCimdPolicy,type McpCimdResult} from "./mcp-cimd-contract";
import {verifyMcpConsentIntent,verifyMcpProjectSelection,type ConsentSession} from "./mcp-consent-intent";
import {parseMcpAuthorizationIntent,resolveMcpRegistryClient,safeMcpCallbackOrigin,MCP_SCOPES,type RegisteredMcpClient} from "./mcp-oauth-contract";

type Review={policy:McpCimdPolicy;documentHash:string};
type Clock=()=>number;
type Transport=(policies:readonly McpCimdPolicy[],id:string)=>Promise<McpCimdResult>;
type Context={clients:readonly RegisteredMcpClient[]};
const goodTime=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER-3_600_000;
const digest=/^sha256:[a-f0-9]{64}$/;
function validStatic(c:RegisteredMcpClient):boolean{
 if(!c||typeof c.id!=="string"||!resolveMcpRegistryClient(c.id,[c],0)||c.externalClientId!==undefined||
  typeof c.displayName!=="string"||c.displayName!==c.displayName.trim()||c.displayName.length<1||c.displayName.length>80||
  /[@<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(c.displayName)||
  !Array.isArray(c.scopes)||!c.scopes.length||new Set(c.scopes).size!==c.scopes.length||
  c.scopes.some(s=>!(MCP_SCOPES as readonly string[]).includes(s))||
  !Array.isArray(c.redirectUris)||!c.redirectUris.length||c.redirectUris.length>5||new Set(c.redirectUris).size!==c.redirectUris.length)return false;
 return c.redirectUris.every(value=>{try{const u=new URL(value);return typeof value==="string"&&value.length<=2048&&u.href===value&&safeMcpCallbackOrigin(u.origin)&&!u.username&&!u.password&&!u.href.includes("#")&&!["code","state","error","error_description","iss"].some(k=>u.searchParams.has(k));}catch{return false;}});
}

/** Synthetic/injected transport only; no default network implementation,
 * runtime composition, provider registration, endpoint or capability.
 * The locally-reviewed projection is ONLY a preflight, never returned as
 * authority or used to mint receipts/tokens. The provider snapshot must be
 * freshly fetched in this request, cacheable and exactly reviewed. */
export function createMcpRequestLocalRegistry(
 staticClients:readonly RegisteredMcpClient[],reviews:readonly Review[],transport:Transport
){
 if(!Array.isArray(staticClients)||!Array.isArray(reviews)||staticClients.length+reviews.length<1||staticClients.length+reviews.length>20||typeof transport!=="function"||
  !staticClients.every(validStatic)||
  reviews.some(r=>!r||!r.policy||!digest.test(r.documentHash)))return null;
 const rawPolicies=reviews.map(r=>r.policy);
 const policies=rawPolicies.map(p=>selectPinnedMcpCimdPolicy(rawPolicies,p.documentUrl));
 if(policies.some(p=>!p))return null;
 const approved=Object.freeze(policies as McpCimdPolicy[]);
 const hashes=new Map(reviews.map(r=>[r.policy.documentUrl,r.documentHash]));
 const statics=Object.freeze(staticClients.map(c=>Object.freeze({...c,redirectUris:Object.freeze([...c.redirectUris]),scopes:Object.freeze([...c.scopes])})));
 if(new Set([...statics.map(c=>c.id),...approved.map(p=>p.internalId)]).size!==statics.length+approved.length)return null;
 function local(now:number):readonly RegisteredMcpClient[]{
  if(!goodTime(now))return [];
  return [...statics,...approved.map(p=>({id:p.internalId,displayName:p.reviewedName,redirectUris:p.redirectUris,scopes:p.scopes,
   externalClientId:p.documentUrl,documentHash:hashes.get(p.documentUrl)!,verifiedUntil:now+1}))];
 }
 async function fresh(id:string,clock:Clock):Promise<Context|null>{
  const started=clock();
  const pre=resolveMcpRegistryClient(id,local(started),started);
  if(!pre)return null;
  if(!pre.externalClientId)return {clients:Object.freeze([pre])};
  try{
   const expected=hashes.get(id);if(!expected)return null;
   const result=await transport(approved,id),now=clock();
   if(!goodTime(now)||now<started||result.status!=="accepted"||result.candidate.externalClientId!==id||
     result.candidate.fetchedAt<started)return null;
   const client=reviewedMcpCimdRegistryEntry(approved,expected,result,now);
   return client?{clients:Object.freeze([client])}:null;
  }catch{return null;}
 }
 return Object.freeze({
  // The browser entry can reject malformed/signed-out authorization without DNS.
  preflightAuthorization(params:URLSearchParams,now:number):boolean{
   return !!parseMcpAuthorizationIntent(params,local(now),now);
  },
  async authorization(params:URLSearchParams,clock:Clock){
   const pinned=new URLSearchParams(params),now=clock(),pre=parseMcpAuthorizationIntent(pinned,local(now),now);
   if(!pre)return null;
   const context=await fresh(pre.externalClientId??pre.clientId,clock);
   const request=context&&parseMcpAuthorizationIntent(pinned,context.clients,clock());
   return context&&request?{...context,request}:null;
  },
  async consent(token:string,session:ConsentSession,key:Uint8Array,clock:Clock){
   const now=clock(),pre=verifyMcpConsentIntent(token,session,local(now),key,now);
   if(!pre)return null;
   const req=pre.claims.request,context=await fresh(req.externalClientId??req.clientId,clock);
   const verified=context&&verifyMcpConsentIntent(token,session,context.clients,key,clock());
   return context&&verified?{...context,verified}:null;
  },
  async selection(token:string,session:ConsentSession,key:Uint8Array,clock:Clock){
   const now=clock(),pre=verifyMcpProjectSelection(token,session,local(now),key,now);
   if(!pre)return null;
   const req=pre.request,context=await fresh(req.externalClientId??req.clientId,clock);
   const claims=context&&verifyMcpProjectSelection(token,session,context.clients,key,clock());
   return context&&claims?{...context,claims}:null;
  },
  /** Caller must first reserve the token budget and validate resource,
   * grant shape and PKCE/opaque-token syntax, without provider access. */
  async tokenClient(id:string,redirectUri:string|null,clock:Clock):Promise<RegisteredMcpClient|null>{
   const now=clock(),pre=resolveMcpRegistryClient(id,local(now),now);
   if(!pre||redirectUri!==null&&!pre.redirectUris.includes(redirectUri))return null;
   const context=await fresh(id,clock),client=context&&resolveMcpRegistryClient(id,context.clients,clock());
   return client&&(redirectUri===null||client.redirectUris.includes(redirectUri))?client:null;
  },
 });
}
export type McpRequestLocalRegistry=NonNullable<ReturnType<typeof createMcpRequestLocalRegistry>>;
