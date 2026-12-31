import {mintMcpAuthorizationCode, parseMcpAuthorizationIntent, type RegisteredMcpClient,type McpAuthorizationIntent} from "./mcp-oauth-contract";
import type {McpRequestLocalRegistry} from "./mcp-cimd-request-registry";
import {mintMcpConsentIntent,verifyMcpConsentIntent,validMcpConsentPost,mcpConsentRedirect,type ConsentSession,type McpConsentClaims} from "./mcp-consent-intent";

/** Unmounted adapters; production wiring must verify getUser/getClaims and
 * use the dedicated MCP executor only for receipt registration / endpoint budget.
 * complete/deny MUST execute with the current authenticated user's session.
 * No cookie, provider, route, database credential or signing key is configured. */
export type McpConsentDependencies={
 clients:readonly RegisteredMcpClient[];
 /** Optional unmounted synthetic request resolver; production bindings never supply one. */
 requestRegistry?:McpRequestLocalRegistry;
 /** Trusted per-request boundary may pin the verified callback; never a browser field. */
 bindVerifiedCallback?:(request:McpAuthorizationIntent)=>boolean;
 key:Uint8Array;
 origin:string;
 issuer:string;
 currentSession:()=>Promise<ConsentSession|null>;
 reserve:(endpoint:"authorize"|"consent"|"token")=>Promise<boolean>;
 register:(hash:string,claims:McpConsentClaims)=>Promise<boolean>;
 complete:(hash:string,codeHash:string)=>Promise<boolean>;
 deny:(hash:string)=>Promise<boolean>;
 now?:()=>number;
};
export type ConsentReview={token:string;clientLabel:string;clientHostname?:string;projectId:number|null;scopes:McpConsentClaims["request"]["scopes"]};
const maxForm=24_576;
const plain=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
const now=(deps:McpConsentDependencies)=>deps.now?.()??Date.now();
const sameSession=(a:ConsentSession,b:ConsentSession|null)=>!!b&&a.actorId===b.actorId&&a.sessionId===b.sessionId;

/** The trusted web entry point must render this preview for an already
 * verified authenticated user and an explicit selected project, with an
 * unchecked approval action. Failure leaves no signed token to display. */
export async function prepareMcpConsentReview(params:URLSearchParams,projectId:number|null,deps:McpConsentDependencies):Promise<ConsentReview|null>{
 try{
  if(!await deps.reserve("authorize"))return null;
  const session=await deps.currentSession();if(!session)return null;
  if(deps.requestRegistry){
   const resolved=await deps.requestRegistry.authorization(params,()=>now(deps));
   if(!resolved||!sameSession(session,await deps.currentSession()))return null;
   return await registerMcpReviewedRequest(resolved.request,projectId,session,{...deps,clients:resolved.clients});
  }
  const request=parseMcpAuthorizationIntent(params,deps.clients,now(deps));if(!request)return null;
  return await registerMcpReviewedRequest(request,projectId,session,deps);
 }catch{return null;}
}

/** Internal transition; caller must already verify the session and, if
 * requested, retrieve the selected title through the actor-only project RPC. */
export async function registerMcpReviewedRequest(request:McpAuthorizationIntent,projectId:number|null,session:ConsentSession,deps:McpConsentDependencies):Promise<ConsentReview|null>{
 const signed=mintMcpConsentIntent({request,projectId,session},deps.clients,deps.key,now(deps));if(!signed)return null;
 if(!await deps.register(signed.intentHash,signed.claims))return null;
 return {token:signed.token,clientLabel:signed.claims.clientLabel,...(request.externalClientId?{clientHostname:new URL(request.externalClientId).hostname}:{}),projectId,scopes:signed.claims.request.scopes};
}

// Reject duplicate/unknown form fields, unsupported media, malformed UTF-8,
// oversized streams or accidental URL/bearer-based credentials.
export async function readMcpBoundedForm(request:Request):Promise<URLSearchParams|null>{
 if(!/^application\/x-www-form-urlencoded(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")??"")||
    request.headers.has("authorization")||new URL(request.url).search||!request.body)return null;
 const len=request.headers.get("content-length");
 if(len!==null&&(!/^\d+$/.test(len)||Number(len)>maxForm))return null;
 let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;let bytes=0;
 try{
  reader=request.body.getReader();const decoder=new TextDecoder("utf-8",{fatal:true});let body="";
  for(;;){const item=await reader.read();if(item.done)break;bytes+=item.value.byteLength;if(bytes>maxForm){await reader.cancel();return null;}body+=decoder.decode(item.value,{stream:true});}
  body+=decoder.decode();return new URLSearchParams(body);
 }catch{return null;}finally{reader?.releaseLock();}
}

async function readDecision(request:Request):Promise<{token:string;decision:"approve"|"deny"}|null>{
 const p=await readMcpBoundedForm(request);
 if(!p||[...p.keys()].length!==2||p.getAll("intent").length!==1||p.getAll("decision").length!==1)return null;
 const token=p.get("intent")!,decision=p.get("decision");
 return token&&(decision==="approve"||decision==="deny")?{token,decision}:null;
}

/** Call at the fixed consent POST boundary only. This never accepts raw
 * requested client/project/scopes/actor fields from the decision form.
 * 303 callback emitted exactly once after the database consumes the receipt. */
export async function handleMcpConsentDecision(request:Request,deps:McpConsentDependencies):Promise<Response>{
 try{
  if(!validMcpConsentPost(request,deps.origin)||new URL(request.url).pathname!=="/oauth/consent")return plain(403);
  if(!await deps.reserve("consent"))return plain(429);
  const form=await readDecision(request);if(!form)return plain(400);
  const session=await deps.currentSession();if(!session)return plain(403);
  const resolved=deps.requestRegistry?await deps.requestRegistry.consent(form.token,session,deps.key,()=>now(deps)):null;
  if(deps.requestRegistry&&(!resolved||!sameSession(session,await deps.currentSession())))return plain(403);
  const verified=verifyMcpConsentIntent(form.token,session,resolved?.clients??deps.clients,deps.key,now(deps));if(!verified)return plain(403);
  if(deps.bindVerifiedCallback&&!deps.bindVerifiedCallback(verified.claims.request))return plain(403);
  // Validate the fixed callback/issuer before consuming the receipt.
  if(form.decision==="deny"){
   const response=mcpConsentRedirect(verified,{denied:true},deps.issuer,deps.origin+"/oauth");
   if(!response)return plain(403);
   return await deps.deny(verified.intentHash)?response:plain(403);
  }
  const code=mintMcpAuthorizationCode();
  const response=mcpConsentRedirect(verified,{code:code.token},deps.issuer,deps.origin+"/oauth");
  if(!response)return plain(403);
  return await deps.complete(verified.intentHash,code.tokenHash)?response:plain(403);
 }catch{return plain(503);}
}
