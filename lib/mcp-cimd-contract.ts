import {createHash} from "node:crypto";
import {isIP} from "node:net";
import {MCP_SCOPES,safeMcpCallbackOrigin,type RegisteredMcpClient} from "./mcp-oauth-contract";
import type {McpToolScope} from "./mcp-tool-contract";

/** Pure, unmounted Client ID Metadata Document (CIMD) admission contract.
 * No fetch/DNS/registration, no provider trust based on an OAuth request,
 * no connection to a DB or runtime registry. A future transport must pin
 * exact approved URL, resolve only public IPs, verify TLS to the original
 * hostname, refuse redirects, bound bytes/time and never send cookies,
 * headers identifying users or credentials. A snapshot is trusted transport
 * evidence, not an OAuth request field. No metadata capability advertised. */
export type McpCimdPolicy={
 internalId:string;documentUrl:string;reviewedName:string;redirectUris:readonly string[];scopes:readonly McpToolScope[];
};
export type McpCimdSnapshot={
 requestedUrl:string;responseUrl:string;status:number;contentType:string;bytes:Uint8Array;
 fetchedAt:number;cacheControl:string|null;ageSeconds:number;
};
export type McpCimdCandidate={
 internalId:string;externalClientId:string;clientHostname:string;reviewedName:string;
 redirectUris:readonly string[];scopes:readonly McpToolScope[];tokenEndpointAuthMethod:"none";
 supportsRefresh:boolean;documentHash:string;fetchedAt:number;cacheUntil:number;cacheable:boolean;
};
export type McpCimdResult={status:"accepted";candidate:McpCimdCandidate}|{status:"unapproved"|"invalid"|"identity_mismatch"|"stale"|"unavailable"};
const maxBytes=5120,maxCacheSeconds=3600,defaultCacheSeconds=300;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const safeName=(v:unknown):v is string=>typeof v==="string"&&v.length>=1&&v.length<=80&&v===v.trim()&&!/[@<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const positiveTime=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER-3600000;
const strList=(v:unknown,max:number):v is string[]=>Array.isArray(v)&&v.length>=1&&v.length<=max&&v.every(x=>typeof x==="string"&&x.length>0&&x.length<=2048&&!/[\u0000-\u001f\u007f]/u.test(x))&&new Set(v).size===v.length;
const own=(o:Record<string,unknown>,key:string)=>Object.hasOwn(o,key);

function publicDnsName(host:string):boolean{
 return host.includes(".")&&!isIP(host)&&!/(?:^|\.)(?:localhost|local|internal|home|lan)$/i.test(host);
}
function pinnedDocumentUrl(value:unknown):value is string{
 if(typeof value!=="string"||value.length>512||value.includes("?")||value.includes("#")||value.includes("\\"))return false;
 try{
  const u=new URL(value),host=u.hostname;
  // Canonical spelling is a local allowlist admission rule; matching is
  // still exact string comparison, never URL normalization of a client ID.
  return u.href===value&&safeMcpCallbackOrigin(u.origin)&&!u.username&&!u.password&&
   u.pathname!=="/"&&u.port===""&&publicDnsName(host)&&
   host!=="drashx.com"&&!host.endsWith(".drashx.com")&&host!=="supabase.co"&&!host.endsWith(".supabase.co");
 }catch{return false;}
}
function safeRedirect(value:string):boolean{
 try{
  const u=new URL(value);
  return !value.includes("*")&&u.href===value&&safeMcpCallbackOrigin(u.origin)&&publicDnsName(u.hostname)&&u.port===""&&!u.username&&!u.password&&!u.href.includes("#")&&
   !["code","state","error","error_description","iss"].some(k=>u.searchParams.has(k));
 }catch{return false;}
}
function validPolicy(p:unknown):p is McpCimdPolicy{
 if(!obj(p)||typeof p.internalId!=="string"||!uuid.test(p.internalId)||!pinnedDocumentUrl(p.documentUrl)||!safeName(p.reviewedName)||
  !strList(p.redirectUris,5)||!p.redirectUris.every(safeRedirect)||!strList(p.scopes,3)||p.scopes.some(s=>!(MCP_SCOPES as readonly string[]).includes(s)))return false;
 return true;
}

/** Exact allowlist resolution before DNS or any transport. Copy policy so
 * a configuration change cannot silently switch targets within a request. */
export function selectPinnedMcpCimdPolicy(policies:readonly McpCimdPolicy[],externalClientId:string):McpCimdPolicy|null{
 if(!Array.isArray(policies)||policies.length<1||policies.length>20||!policies.every(validPolicy)||
  new Set(policies.map(p=>p.internalId)).size!==policies.length||new Set(policies.map(p=>p.documentUrl)).size!==policies.length||
  !pinnedDocumentUrl(externalClientId))return null;
 const p=policies.find(policy=>policy.documentUrl===externalClientId);
 return p?Object.freeze({...p,redirectUris:Object.freeze([...p.redirectUris]),scopes:Object.freeze([...p.scopes])}):null;
}

/** Bounded strict JSON: JSON.parse validates grammar; an independent
 * structural scan rejects duplicate keys (including escaped-equivalent
 * keys) before any parsed object is used. Depth/member budgets also apply
 * to ignored properties. Never merge untrusted JSON into configuration. */
function strictObject(raw:string):Record<string,unknown>|null{
 try{
  const parsed:unknown=JSON.parse(raw);
  if(!obj(parsed))return null;
  let i=0,members=0;
  const ws=()=>{while(i<raw.length&&/\s/u.test(raw[i]))i++;};
  const take=(c:string)=>{ws();if(raw[i++]!==c)throw Error("invalid");};
  const string=():string=>{
   ws();const start=i;if(raw[i++]!=='"')throw Error("invalid");
   while(i<raw.length){const c=raw[i++];if(c==="\\"){i++;continue;}if(c==='"')return JSON.parse(raw.slice(start,i));}
   throw Error("invalid");
  };
  function value(depth:number){
   if(depth>20||++members>300)throw Error("budget");
   ws();const c=raw[i];
   if(c==="{"){
    i++;ws();const keys=new Set<string>();
    if(raw[i]==="}"){i++;return;}
    for(;;){
     const key=string();if(keys.has(key))throw Error("duplicate");keys.add(key);
     take(":");value(depth+1);ws();if(raw[i]==="}"){i++;return;}take(",");
    }
   }
   if(c==="["){
    i++;ws();if(raw[i]==="]"){i++;return;}
    for(;;){value(depth+1);ws();if(raw[i]==="]"){i++;return;}take(",");}
   }
   if(c==='"'){string();return;}
   while(i<raw.length&&!/[\s,}\]]/u.test(raw[i]))i++;
  }
  value(0);ws();if(i!==raw.length)return null;return parsed;
 }catch{return null;}
}
function cacheWindow(snapshot:McpCimdSnapshot,now:number):{cacheUntil:number;cacheable:boolean}|null{
 const {fetchedAt,cacheControl,ageSeconds}=snapshot;
 if(!positiveTime(fetchedAt)||!positiveTime(now)||fetchedAt>now||!Number.isSafeInteger(ageSeconds)||ageSeconds<0||ageSeconds>86400||
  (cacheControl!==null&&(typeof cacheControl!=="string"||cacheControl.length>1024||/[\u0000-\u001f\u007f]/u.test(cacheControl))))return null;
 const directives=new Map<string,string|null>();
 for(const raw of (cacheControl??"").split(",")){
  if(!raw.trim())continue;
  const match=/^\s*([a-z][a-z0-9-]*)(?:\s*=\s*([^,]+))?\s*$/i.exec(raw);
  if(!match)return null;
  const name=match[1].toLowerCase();if(directives.has(name))return null;
  directives.set(name,match[2]?.trim()??null);
 }
 let maxAge=defaultCacheSeconds;
 for(const name of ["max-age","s-maxage"]){
  if(!directives.has(name))continue;
  const v=directives.get(name);
  if(typeof v!=="string"||! /^(?:\d{1,10}|"\d{1,10}")$/.test(v))return null;
  const seconds=Number(v.replaceAll('"',""));
  maxAge=name==="max-age"?Math.min(seconds,maxCacheSeconds):Math.min(maxAge,seconds,maxCacheSeconds);
 }
 if(directives.has("no-store")||directives.has("no-cache")||directives.has("private")||maxAge===0){
  // A just-fetched noncacheable document may be processed once. Its result
  // is not eligible to be reused in a later request; transport supplies a
  // fresh snapshot and must never cache it. No stale-on-error.
  return now-fetchedAt<=5000&&ageSeconds===0?{cacheUntil:fetchedAt,cacheable:false}:null;
 }
 const cacheUntil=fetchedAt+Math.max(0,maxAge-ageSeconds)*1000;
 return now<cacheUntil?{cacheUntil,cacheable:true}:null;
}
function publicAuth(metadata:Record<string,unknown>):boolean{
 for(const key of ["client_secret","client_secret_expires_at","software_statement"])if(own(metadata,key))return false;
 const singular=metadata.token_endpoint_auth_method,plural=metadata.token_endpoint_auth_methods_supported;
 const valid=(v:unknown)=>v==="none"||v==="private_key_jwt";
 if(own(metadata,"token_endpoint_auth_method")&&!valid(singular))return false;
 if(own(metadata,"token_endpoint_auth_methods_supported")){
  if(!strList(plural,2)||!plural.every(valid)||!plural.includes("none")||(singular!==undefined&&!plural.some(method=>method===singular)))return false;
 }else if(singular!==undefined&&singular!=="none")return false;
 if(own(metadata,"jwks_uri")&&own(metadata,"jwks"))return false;
 if(own(metadata,"jwks_uri")&&(typeof metadata.jwks_uri!=="string"||!safeRedirect(metadata.jwks_uri)))return false;
 if(own(metadata,"jwks")){
  const jwks=metadata.jwks;
  if(!obj(jwks)||!Array.isArray(jwks.keys)||jwks.keys.length>12||
   jwks.keys.some(k=>!obj(k)||!["RSA","EC","OKP"].includes(String(k.kty))||["d","p","q","dp","dq","qi","oth","k"].some(field=>own(k,field))))return false;
 }
 // No key material is consumed; the only negotiated method in this slice
 // is none. The legacy singular preference may be private_key_jwt only
 // if the explicit supported methods include none (CIMD transition).
 return true;
}

export function validatePinnedMcpCimd(policies:readonly McpCimdPolicy[],externalClientId:string,snapshot:McpCimdSnapshot,now=Date.now()):McpCimdResult{
 try{
  const policy=selectPinnedMcpCimdPolicy(policies,externalClientId);
  if(!policy)return {status:"unapproved"};
  if(!snapshot||snapshot.requestedUrl!==externalClientId||snapshot.responseUrl!==externalClientId||snapshot.status!==200||
   typeof snapshot.contentType!=="string"||!/^(?:application\/json|application\/[a-z0-9.+-]+\+json)(?:\s*;\s*charset=utf-8)?$/i.test(snapshot.contentType)||
   !(snapshot.bytes instanceof Uint8Array)||snapshot.bytes.length<1||snapshot.bytes.length>maxBytes)return {status:"invalid"};
  const m=strictObject(new TextDecoder("utf-8",{fatal:true}).decode(snapshot.bytes));
  if(!m)return {status:"invalid"};
  // A terminal client_id mismatch is distinguished so an eventual operator
  // can revoke affected grants; this pure function never mutates anything.
  if(typeof m.client_id!=="string")return {status:"invalid"};
  if(m.client_id!==externalClientId)return {status:"identity_mismatch"};
  if(m.client_name!==policy.reviewedName||!strList(m.redirect_uris,20)||!m.redirect_uris.every(safeRedirect)||
   !policy.redirectUris.every(uri=>(m.redirect_uris as string[]).includes(uri))||!publicAuth(m))return {status:"invalid"};
  if(own(m,"application_type")&&m.application_type!=="web")return {status:"invalid"};
  if(own(m,"response_types")&&(!strList(m.response_types,1)||m.response_types[0]!=="code"))return {status:"invalid"};
  if(own(m,"grant_types")&&(!strList(m.grant_types,2)||!m.grant_types.includes("authorization_code")||
   m.grant_types.some(g=>g!=="authorization_code"&&g!=="refresh_token")))return {status:"invalid"};
  const cache=cacheWindow(snapshot,now);if(!cache)return {status:"stale"};
  const candidate:McpCimdCandidate=Object.freeze({
   internalId:policy.internalId,externalClientId,clientHostname:new URL(externalClientId).hostname,
   reviewedName:policy.reviewedName,redirectUris:Object.freeze([...policy.redirectUris]),scopes:Object.freeze([...policy.scopes]),
   tokenEndpointAuthMethod:"none",supportsRefresh:Array.isArray(m.grant_types)&&m.grant_types.includes("refresh_token"),
   documentHash:"sha256:"+createHash("sha256").update(snapshot.bytes).digest("hex"),fetchedAt:snapshot.fetchedAt,...cache,
  });
  return {status:"accepted",candidate};
 }catch{return {status:"invalid"};}
}

/** Deliberately unmounted bridge for trusted transport results. Require the
 * operator-reviewed exact document digest, explicit refresh support, and a
 * cacheable current snapshot. Non-cacheable documents need a separate
 * single-request resolver and are held, not silently extended.
 * No mutation or network access; the runtime still rejects URL clients. */
export function reviewedMcpCimdRegistryEntry(policies:readonly McpCimdPolicy[],expectedHash:string,result:McpCimdResult,now=Date.now()):RegisteredMcpClient|null{
 if(result.status!=="accepted"||!/^sha256:[a-f0-9]{64}$/.test(expectedHash)||!positiveTime(now))return null;
 const c=result.candidate,p=selectPinnedMcpCimdPolicy(policies,c.externalClientId);
 if(!p||c.internalId!==p.internalId||c.reviewedName!==p.reviewedName||c.clientHostname!==new URL(p.documentUrl).hostname||
  c.documentHash!==expectedHash||c.tokenEndpointAuthMethod!=="none"||!c.supportsRefresh||!c.cacheable||
  !positiveTime(c.fetchedAt)||!positiveTime(c.cacheUntil)||c.fetchedAt>now||c.cacheUntil<=now||c.cacheUntil-c.fetchedAt>3600000||
  JSON.stringify(c.redirectUris)!==JSON.stringify(p.redirectUris)||JSON.stringify(c.scopes)!==JSON.stringify(p.scopes))return null;
 return Object.freeze({id:p.internalId,displayName:p.reviewedName,redirectUris:Object.freeze([...p.redirectUris]),scopes:Object.freeze([...p.scopes]),
  externalClientId:p.documentUrl,documentHash:expectedHash,verifiedUntil:c.cacheUntil});
}
