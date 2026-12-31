import type { ConsentSession } from "./mcp-consent-intent";

/** Unmounted, request-scoped bridge to the existing cookie-backed Supabase
 * server client. No raw JWT, cookie, elevated credential, session payload
 * or caller-supplied identity is accepted or returned by this interface. */
type AuthResult={error:unknown;data:unknown};
type ConsentRpc="mcp_complete_consent_intent"|"mcp_deny_consent_intent";
export type McpAppClient={
 auth:{getUser:()=>PromiseLike<AuthResult>;getClaims:()=>PromiseLike<AuthResult>};
 rpc:(operation:ConsentRpc,parameters:Record<string,unknown>)=>PromiseLike<AuthResult>;
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const digest=/^sha256:[a-f0-9]{64}$/;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const same=(a:ConsentSession|null,b:ConsentSession|null)=>!!a&&!!b&&a.actorId===b.actorId&&a.sessionId===b.sessionId;

/** The caller must obtain this URL from reviewed server environment only.
 * Supabase getUser contacts Auth; getClaims verifies the JWT rather than
 * decoding a cookie. Both results must agree. Database receipt completion
 * additionally locks the live auth.sessions row and checks actor, policy,
 * membership and current controls; do not cache one user's identity. */
export async function verifiedMcpAppSession(client:McpAppClient,providerOrigin:string,now=Date.now()):Promise<ConsentSession|null>{
 try{
  const origin=new URL(providerOrigin);
  if(origin.protocol!=="https:"||origin.origin!==providerOrigin||!origin.hostname.endsWith(".supabase.co")||!Number.isFinite(now))return null;
  const userResult=await client.auth.getUser();
  if(userResult.error||!obj(userResult.data)||!obj(userResult.data.user))return null;
  const user=userResult.data.user;
  if(typeof user.id!=="string"||!uuid.test(user.id)||user.is_anonymous===true||typeof user.email_confirmed_at!=="string"||!Number.isFinite(Date.parse(user.email_confirmed_at)))return null;
  const claimsResult=await client.auth.getClaims();
  if(claimsResult.error||!obj(claimsResult.data)||!obj(claimsResult.data.claims))return null;
  const c=claimsResult.data.claims,time=Math.floor(now/1000);
  if(c.sub!==user.id||c.role!=="authenticated"||c.is_anonymous!==false||c.iss!==providerOrigin+"/auth/v1"||
   !(c.aud==="authenticated"||(Array.isArray(c.aud)&&c.aud.length===1&&c.aud[0]==="authenticated"))||
   typeof c.session_id!=="string"||!uuid.test(c.session_id)||
   typeof c.exp!=="number"||!Number.isSafeInteger(c.exp)||c.exp<=time||
   typeof c.iat!=="number"||!Number.isSafeInteger(c.iat)||c.iat>time||c.exp<=c.iat||
   (c.nbf!==undefined&&(typeof c.nbf!=="number"||!Number.isSafeInteger(c.nbf)||c.nbf>time)))return null;
  return {actorId:user.id,sessionId:c.session_id};
 }catch{return null;}
}

/** One instance per HTTP request; never store it in a global cache. Complete
 * and deny reverify the same actor/session just before the fixed authenticated
 * RPC. The receipt digest, not the browser, selects the approved project
 * and scopes. A confirmation is returned only for a verified RPC result. */
export function createMcpAppConsentAdapter(client:McpAppClient,providerOrigin:string,now:()=>number=Date.now){
 let reviewedSession:ConsentSession|null=null;
 async function currentSession():Promise<ConsentSession|null>{
  reviewedSession=await verifiedMcpAppSession(client,providerOrigin,now());
  return reviewedSession;
 }
 async function allowRpc():Promise<boolean>{
  const expected=reviewedSession;
  // Consume this request adapter's review snapshot. Concurrent calls cannot
  // both reuse it; independently submitted requests are fenced in SQL.
  reviewedSession=null;
  if(!expected)return false;
  return same(expected,await verifiedMcpAppSession(client,providerOrigin,now()));
 }
 return {
  currentSession,
  async complete(intentHash:string,codeHash:string):Promise<boolean>{
   if(!digest.test(intentHash)||!digest.test(codeHash)||!await allowRpc())return false;
   try{
    const r=await client.rpc("mcp_complete_consent_intent",{p_hash:intentHash,p_code_hash:codeHash,p_confirmed:true});
    return !r.error&&typeof r.data==="string"&&uuid.test(r.data);
   }catch{return false;}
  },
  async deny(intentHash:string):Promise<boolean>{
   if(!digest.test(intentHash)||!await allowRpc())return false;
   try{
    const r=await client.rpc("mcp_deny_consent_intent",{p_hash:intentHash});
    return !r.error&&r.data===true;
   }catch{return false;}
  },
 };
}
