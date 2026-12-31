import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {MCP_ENDPOINT} from "./mcp-request-handler";
import type {McpToolScope} from "./mcp-tool-contract";

/** Authorization-input primitives, not an OAuth authorization server.
 * Use a reviewed issuer, single-use code/rotating refresh receipt storage,
 * and explicit consent. No dynamic registration/network fetch is present. */
export const MCP_SCOPES=["scripture:read","draft:commentary","draft:translation"] as const;
export type RegisteredMcpClient={id:string;displayName:string;redirectUris:readonly string[];scopes:readonly McpToolScope[];
 // Only a reviewed, fresh server-side CIMD projection may set these fields.
 externalClientId?:string;documentHash?:string;verifiedUntil?:number};
export type McpClientIdentity={clientId:string;externalClientId?:string;documentHash?:string};
export type McpAuthorizationIntent=McpClientIdentity & {redirectUri:string;state:string;challenge:string;scopes:McpToolScope[];resource:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const digest=/^sha256:[a-f0-9]{64}$/;
/** No fallback to an internal UUID for a URL identity, including duplicate
 * IDs anywhere in the registry. A stale or partially populated projection
 * cannot establish authority. Real CIMD admission additionally validates
 * exact operator policy, metadata and transport before constructing it. */
export function resolveMcpRegistryClient(rawId:string,clients:readonly RegisteredMcpClient[],now=Date.now()):RegisteredMcpClient|null{
 if(typeof rawId!=="string"||rawId.length>512||!Array.isArray(clients)||clients.length>20||
  !Number.isSafeInteger(now)||now<0||clients.some(c=>!c||typeof c.id!=="string"||!uuid.test(c.id))||
  new Set(clients.map(c=>c.id)).size!==clients.length||
  new Set(clients.map(c=>c.externalClientId??c.id)).size!==clients.length)return null;
 // Validate the identity shape for every entry, but expiration only for the
 // selected client, so an unrelated expired projection cannot cause outages.
 for(const c of clients){
  if(c.externalClientId===undefined){if(c.documentHash!==undefined||c.verifiedUntil!==undefined)return null;continue;}
  try{
   const u=new URL(c.externalClientId);
   if(typeof c.externalClientId!=="string"||c.externalClientId.length>512||u.href!==c.externalClientId||
    !safeMcpCallbackOrigin(u.origin)||u.username||u.password||u.port||u.pathname==="/"||u.href.includes("?")||u.href.includes("#")||
    typeof c.documentHash!=="string"||!digest.test(c.documentHash)||!Number.isSafeInteger(c.verifiedUntil))return null;
  }catch{return null;}
 }
 const match=clients.find(c=>(c.externalClientId??c.id)===rawId);
 if(!match||match.externalClientId!==undefined&&(!(match.verifiedUntil!>now)||match.verifiedUntil!-now>3600000))return null;
 return match;
}
export function mcpIdentity(client:RegisteredMcpClient):McpClientIdentity{
 return client.externalClientId===undefined?{clientId:client.id}:{clientId:client.id,externalClientId:client.externalClientId,documentHash:client.documentHash};
}
const isScope=(v:string):v is McpToolScope=>(MCP_SCOPES as readonly string[]).includes(v);
const canonicalChallenge=(value:unknown):value is string=>{
 if(typeof value!=="string"||!/^[A-Za-z0-9_-]{43}$/u.test(value))return false;
 const decoded=Buffer.from(value,"base64url");
 return decoded.length===32&&decoded.toString("base64url")===value;
};
/** Exact DNS-style HTTPS origin safe to place in a CSP source expression.
 * Static registration never permits wildcard, whitespace, semicolon syntax,
 * IPv6 literals or custom schemes. No request-derived string becomes CSP. */
export function safeMcpCallbackOrigin(value:unknown):value is string{
 if(typeof value!=="string"||value.length>260)return false;
 try{
  const u=new URL(value);
  return u.protocol==="https:"&&u.origin===value&&
   /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(u.hostname)&&!u.hostname.includes("..")&&
   u.hostname.split(".").every(label=>label.length<=63&&!label.startsWith("-")&&!label.endsWith("-"));
 }catch{return false;}
}
const httpsRedirect=(value:string):boolean=>{
 try{const u=new URL(value);return safeMcpCallbackOrigin(u.origin)&&!u.username&&!u.password&&!u.href.includes("#")&&u.href===value;}
 catch{return false;}
};
/** Reject rather than redirect for unknown/invalid client, redirect or resource.
 * Only exact trusted static web-client redirect URIs are supported initially;
 * no runtime client metadata URL fetching or wildcard callback matching. */
export function parseMcpAuthorizationIntent(params:URLSearchParams,clients:readonly RegisteredMcpClient[],now=Date.now()):McpAuthorizationIntent|null{
 const required=["response_type","client_id","redirect_uri","state","code_challenge","code_challenge_method","scope","resource"];
 if([...params.keys()].length!==required.length||required.some(k=>params.getAll(k).length!==1)||[...params.keys()].some(k=>!required.includes(k)))return null;
 const responseType=params.get("response_type"),clientId=params.get("client_id")!,redirectUri=params.get("redirect_uri")!,
  state=params.get("state")!,challenge=params.get("code_challenge"),method=params.get("code_challenge_method"),
  resource=params.get("resource"),scope=params.get("scope")!;
 const client=resolveMcpRegistryClient(clientId,clients,now);
 if(!client||redirectUri.length>2048||
  !httpsRedirect(redirectUri)||!client.redirectUris.includes(redirectUri)||["code","state","error","error_description","iss"].some(k=>new URL(redirectUri).searchParams.has(k))||responseType!=="code"||
  method!=="S256"||!canonicalChallenge(challenge)||resource!==MCP_ENDPOINT||
  state.length<1||state.length>2048||/[\u0000-\u001f\u007f]/u.test(state)||scope.length>200)return null;
 const requested=scope.split(" ");
 if(!requested.length||requested.some(s=>!isScope(s)||!client.scopes.includes(s))||new Set(requested).size!==requested.length)return null;
 return {...mcpIdentity(client),redirectUri,state,challenge,scopes:requested as McpToolScope[],resource};
}
export function mcpPkceChallenge(verifier:unknown):string|null{
 if(typeof verifier!=="string"||!/^[-._~A-Za-z0-9]{43,128}$/u.test(verifier))return null;
 return createHash("sha256").update(verifier,"ascii").digest("base64url");
}
export function verifyMcpPkce(verifier:unknown,challenge:unknown):boolean{
 const observed=mcpPkceChallenge(verifier);
 if(!observed||!canonicalChallenge(challenge))return false;
 return timingSafeEqual(Buffer.from(observed,"base64url"),Buffer.from(challenge,"base64url"));
}
/** Mint only after separately verified consent/code exchange orchestration. */
type OpaqueKind="dxmcp_"|"dxcode_"|"dxrefresh_";
export function hashMcpOpaque(kind:OpaqueKind,value:unknown):string|null{
 if(typeof value!=="string"||!value.startsWith(kind)||!canonicalChallenge(value.slice(kind.length)))return null;
 return "sha256:"+createHash("sha256").update(value,"utf8").digest("hex");
}
function mint(kind:OpaqueKind):{token:string;tokenHash:string}{
 const token=kind+randomBytes(32).toString("base64url");
 return {token,tokenHash:hashMcpOpaque(kind,token)!};
}
export const mintMcpResourceToken=()=>mint("dxmcp_");
export const mintMcpAuthorizationCode=()=>mint("dxcode_");
export const mintMcpRefreshToken=()=>mint("dxrefresh_");
/** Do not serve metadata until an actual approved issuer exists. Use a fixed
 * configured issuer, not a request Host/redirect/external metadata value. */
export function mcpProtectedResourceMetadata(issuer:string,approvedIssuer:string):Record<string,unknown>|null{
 if(issuer!==approvedIssuer||!httpsRedirect(issuer)||new URL(issuer).search)return null;
 return {resource:MCP_ENDPOINT,authorization_servers:[issuer],bearer_methods_supported:["header"],scopes_supported:[...MCP_SCOPES],resource_name:"DrashX"};
}
