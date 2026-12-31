import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { parseMcpAuthorizationIntent, type McpAuthorizationIntent, type RegisteredMcpClient } from "./mcp-oauth-contract";

/** Unmounted server-only primitives. Pair a signed intent with a executor-issued
 * database receipt; HMAC validation alone is not a replay defense. Only a
 * verified current session may mint/consume it. No cookie or route is installed. */
const MAX_AGE_MS = 5 * 60_000;
const MAX_TOKEN_LENGTH = 16_384;
const VERSION = "dx-mcp-consent-v1";
const SELECTION_VERSION = "dx-mcp-selection-v1";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export type ConsentSession = { actorId: string; sessionId: string };
export type McpConsentClaims = { request: McpAuthorizationIntent; clientLabel: string; session: ConsentSession; projectId: number | null; nonce: string; issuedAt: number; expiresAt: number };
export type VerifiedConsent = { claims: McpConsentClaims; intentHash: string };

const validSession = (s: ConsentSession) => !!s && typeof s.actorId === "string" && uuid.test(s.actorId) && typeof s.sessionId === "string" && uuid.test(s.sessionId);
const validKey = (key: Uint8Array): boolean => key instanceof Uint8Array && key.length === 32;
const mac = (value: string, key: Uint8Array, domain=VERSION) => createHmac("sha256", key).update(domain + "." + value, "ascii").digest();
const hash = (token: string) => "sha256:" + createHash("sha256").update(token,"ascii").digest("hex");
const canonicalB64 = (value: string): Buffer | null => {
 if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
 const bytes=Buffer.from(value,"base64url");
 return bytes.toString("base64url")===value?bytes:null;
};
const safeTime = (now: number) => Number.isSafeInteger(now) && now >= 0 && now <= Number.MAX_SAFE_INTEGER-MAX_AGE_MS;
export function mcpRequestParams(request: McpAuthorizationIntent): URLSearchParams | null {
 if (!request || !Array.isArray(request.scopes) || request.scopes.some(x=>typeof x!=="string")
  || [request.clientId,request.redirectUri,request.state,request.challenge,request.resource].some(x=>typeof x!=="string")
  || (request.externalClientId!==undefined&&typeof request.externalClientId!=="string") || (request.documentHash!==undefined&&typeof request.documentHash!=="string")) return null;
 return new URLSearchParams({response_type:"code",client_id:request.externalClientId??request.clientId,redirect_uri:request.redirectUri,state:request.state,
  code_challenge:request.challenge,code_challenge_method:"S256",scope:request.scopes.join(" "),resource:request.resource});
}
function sameIdentity(a:McpAuthorizationIntent,b:McpAuthorizationIntent):boolean{
 return uuid.test(a.clientId)&&a.clientId===b.clientId&&a.externalClientId===b.externalClientId&&a.documentHash===b.documentHash;
}
function receiptExpiry(request:McpAuthorizationIntent,clients:readonly RegisteredMcpClient[],now:number):number{
 const client=clients.find(c=>c.id===request.clientId);
 return Math.min(now+MAX_AGE_MS,client?.verifiedUntil??Number.MAX_SAFE_INTEGER);
}
function validExpiry(claims:{issuedAt:number;expiresAt:number;request:McpAuthorizationIntent},now:number):boolean{
 return safeTime(claims.issuedAt)&&Number.isSafeInteger(claims.expiresAt)&&claims.issuedAt<=now&&claims.expiresAt>now&&
 claims.expiresAt<=claims.issuedAt+MAX_AGE_MS&&(claims.request?.externalClientId!==undefined||claims.expiresAt===claims.issuedAt+MAX_AGE_MS);
}
function checkedRequest(request: McpAuthorizationIntent, clients: readonly RegisteredMcpClient[], project: number|null,now:number): McpAuthorizationIntent|null {
 const params=mcpRequestParams(request);
 const parsed=params&&parseMcpAuthorizationIntent(params,clients,now);
 if(!parsed || !sameIdentity(parsed,request))return null;
 const hasDraft=parsed.scopes.some(s=>s!=="scripture:read");
 if(hasDraft ? !(typeof project==="number"&&Number.isSafeInteger(project)&&project>0) : project!==null)return null;
 return parsed;
}
export function mintMcpConsentIntent(input: { request: McpAuthorizationIntent; session: ConsentSession; projectId: number|null }, clients: readonly RegisteredMcpClient[], key: Uint8Array, now=Date.now()): (VerifiedConsent & { token:string }) | null {
 if(!validKey(key)||!validSession(input.session)||!safeTime(now))return null;
 const request=checkedRequest(input.request,clients,input.projectId,now); if(!request)return null;
 const clientLabel=clients.find(c=>c.id===request.clientId)?.displayName;
 if(typeof clientLabel!=="string"||clientLabel.length<1||clientLabel.length>80||clientLabel.trim()!==clientLabel||/[@<>\u0000-\u001f\u007f]/.test(clientLabel))return null;
 const claims:McpConsentClaims={request,clientLabel,session:{actorId:input.session.actorId,sessionId:input.session.sessionId},projectId:input.projectId,
  nonce:randomBytes(32).toString("base64url"),issuedAt:now,expiresAt:receiptExpiry(request,clients,now)};
 const payload=Buffer.from(JSON.stringify(claims),"utf8").toString("base64url");
 const token=payload+"."+mac(payload,key).toString("base64url");
 if(token.length>MAX_TOKEN_LENGTH)return null;
 return {token,claims,intentHash:hash(token)};
}
export function verifyMcpConsentIntent(token: unknown, session: ConsentSession, clients: readonly RegisteredMcpClient[], key: Uint8Array, now=Date.now()): VerifiedConsent|null {
 if(typeof token!=="string"||token.length>MAX_TOKEN_LENGTH||!validKey(key)||!validSession(session)||!safeTime(now))return null;
 const parts=token.split("."); if(parts.length!==2)return null;const [payload,signature]=parts;
 const bytes=canonicalB64(payload),sig=canonicalB64(signature);
 if(!bytes||!sig||sig.length!==32||!timingSafeEqual(sig,mac(payload,key)))return null;
 try{
  const claims=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)) as McpConsentClaims;
  if(!claims||!validSession(claims.session)||claims.session.actorId!==session.actorId||claims.session.sessionId!==session.sessionId
   ||!validExpiry(claims,now)
   ||typeof claims.nonce!=="string"||canonicalB64(claims.nonce)?.length!==32)return null;
  const request=checkedRequest(claims.request,clients,claims.projectId,now);if(!request)return null;
  if(typeof claims.clientLabel!=="string"||claims.clientLabel!==clients.find(c=>c.id===request.clientId)?.displayName)return null;
  return {claims:{request,clientLabel:claims.clientLabel,session:{actorId:session.actorId,sessionId:session.sessionId},projectId:claims.projectId,
   nonce:claims.nonce,issuedAt:claims.issuedAt,expiresAt:claims.expiresAt},intentHash:hash(token)};
 }catch{return null;}
}
// Selection tokens authorize only a read of the actor's eligible project
// labels and a transition to review. They are never grant receipts, and
// cannot pass the final consent MAC domain. No selected project is encoded.
export type McpSelectionClaims=Omit<McpConsentClaims,"projectId">;
function selectionRequest(request:McpAuthorizationIntent,clients:readonly RegisteredMcpClient[],now:number):McpAuthorizationIntent|null{
 const params=mcpRequestParams(request),parsed=params&&parseMcpAuthorizationIntent(params,clients,now);
 return parsed&&sameIdentity(parsed,request)&&parsed.scopes.some(s=>s!=="scripture:read")?parsed:null;
}
export function mintMcpProjectSelection(request:McpAuthorizationIntent,session:ConsentSession,clients:readonly RegisteredMcpClient[],key:Uint8Array,now=Date.now()):{token:string;claims:McpSelectionClaims}|null{
 if(!validKey(key)||!validSession(session)||!safeTime(now))return null;
 const parsed=selectionRequest(request,clients,now);if(!parsed)return null;
 const clientLabel=clients.find(c=>c.id===parsed.clientId)?.displayName;
 if(typeof clientLabel!=="string"||clientLabel.length<1||clientLabel.length>80||clientLabel.trim()!==clientLabel||/[@<>\u0000-\u001f\u007f]/.test(clientLabel))return null;
 const claims:McpSelectionClaims={request:parsed,clientLabel,session:{actorId:session.actorId,sessionId:session.sessionId},nonce:randomBytes(32).toString("base64url"),issuedAt:now,expiresAt:receiptExpiry(parsed,clients,now)};
 const payload=Buffer.from(JSON.stringify(claims),"utf8").toString("base64url"),token=payload+"."+mac(payload,key,SELECTION_VERSION).toString("base64url");
 return token.length<=MAX_TOKEN_LENGTH?{token,claims}:null;
}
export function verifyMcpProjectSelection(token:unknown,session:ConsentSession,clients:readonly RegisteredMcpClient[],key:Uint8Array,now=Date.now()):McpSelectionClaims|null{
 if(typeof token!=="string"||token.length>MAX_TOKEN_LENGTH||!validKey(key)||!validSession(session)||!safeTime(now))return null;
 const parts=token.split(".");if(parts.length!==2)return null;
 const [payload,signature]=parts,bytes=canonicalB64(payload),sig=canonicalB64(signature);
 if(!bytes||!sig||sig.length!==32||!timingSafeEqual(sig,mac(payload,key,SELECTION_VERSION)))return null;
 try{
  const claims=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)) as McpSelectionClaims;
  if(!claims||Object.keys(claims).length!==6||!validSession(claims.session)||claims.session.actorId!==session.actorId||claims.session.sessionId!==session.sessionId||
   !validExpiry(claims,now)||
   typeof claims.nonce!=="string"||canonicalB64(claims.nonce)?.length!==32)return null;
  const request=selectionRequest(claims.request,clients,now);if(!request||claims.clientLabel!==clients.find(c=>c.id===request.clientId)?.displayName)return null;
  return {request,clientLabel:claims.clientLabel,session:{actorId:session.actorId,sessionId:session.sessionId},nonce:claims.nonce,issuedAt:claims.issuedAt,expiresAt:claims.expiresAt};
 }catch{return null;}
}
/** Call only after the server verified user/session, presented the exact
 * client/project/scopes, and selected an explicit decision. Denial is separate.
 * No origin fallback, wildcard, host-header interpretation or GET approval. */
export function validMcpConsentPost(request: Request, approvedOrigin: string): boolean {
 try{
  const origin=new URL(approvedOrigin);
  return origin.protocol==="https:"&&origin.origin===approvedOrigin&&new URL(request.url).origin===approvedOrigin&&
   request.method==="POST"&&request.headers.get("origin")===approvedOrigin&&
   (!request.headers.has("sec-fetch-site")||request.headers.get("sec-fetch-site")==="same-origin");
 }catch{return false;}
}
/** Only the previously verified registered URI can receive the OAuth code or
 * explicit denial. Return 303, never forward the consent POST body. */
function callbackRedirect(request:McpAuthorizationIntent, decision: { code: string }|{ denied:true }, issuer: string, approvedIssuer: string): Response|null {
 try{
  if(issuer!==approvedIssuer||new URL(issuer).protocol!=="https:"||new URL(issuer).href!==issuer||new URL(issuer).search||new URL(issuer).hash)return null;
  const uri=new URL(request.redirectUri);
  if(uri.protocol!=="https:"||uri.username||uri.password||uri.href.includes("#")||["code","state","error","error_description","iss"].some(k=>uri.searchParams.has(k)))return null;
  if("code" in decision){
   if(typeof decision.code!=="string"||!/^dxcode_[A-Za-z0-9_-]{43}$/.test(decision.code)||canonicalB64(decision.code.slice(7))?.length!==32)return null;
   uri.searchParams.set("code",decision.code);
  }else if(decision.denied===true)uri.searchParams.set("error","access_denied");else return null;
  uri.searchParams.set("state",request.state);uri.searchParams.set("iss",issuer);
  return new Response(null,{status:303,headers:{Location:uri.href,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
 }catch{return null;}
}

export function mcpConsentRedirect(verified:VerifiedConsent,decision:{code:string}|{denied:true},issuer:string,approvedIssuer:string):Response|null{
 return callbackRedirect(verified.claims.request,decision,issuer,approvedIssuer);
}
export function mcpSelectionDeniedRedirect(selection:McpSelectionClaims,issuer:string,approvedIssuer:string):Response|null{
 return callbackRedirect(selection.request,{denied:true},issuer,approvedIssuer);
}
