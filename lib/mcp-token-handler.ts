import type {McpRequestLocalRegistry} from "./mcp-cimd-request-registry";
import { hashMcpOpaque, mcpPkceChallenge, mintMcpRefreshToken, mintMcpResourceToken, MCP_SCOPES, resolveMcpRegistryClient,mcpIdentity,type McpClientIdentity,type RegisteredMcpClient } from "./mcp-oauth-contract";
import { MCP_ENDPOINT } from "./mcp-request-handler";

const maxBody=8192;
export type TokenExchange=McpClientIdentity & {codeHash:string;redirectUri:string;resource:string;verifiedChallenge:string;accessHash:string;refreshHash:string};
export type TokenRotation=McpClientIdentity & {refreshHash:string;resource:string;newAccessHash:string;newRefreshHash:string};
export type McpTokenDependencies={
 origin:string;
 clients:readonly RegisteredMcpClient[];
 requestRegistry?:McpRequestLocalRegistry;
 now?:()=>number;
 reserve:()=>Promise<boolean>;
 exchange:(input:TokenExchange)=>Promise<unknown>;
 rotate:(input:TokenRotation)=>Promise<unknown>;
};
const response=(body:Record<string,unknown>,status=200,extra:Record<string,string>={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store",Pragma:"no-cache","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",...extra}});
const error=(name:string,status=400,extra:Record<string,string>={})=>response({error:name},status,extra);

async function form(request:Request):Promise<URLSearchParams|null>{
 if(!/^application\/x-www-form-urlencoded(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")??"")||!request.body)return null;
 const rawLen=request.headers.get("content-length");
 if(rawLen!==null&&(!/^\d+$/.test(rawLen)||Number(rawLen)>maxBody))return null;
 let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;let total=0;
 try{
  reader=request.body.getReader();const decoder=new TextDecoder("utf-8",{fatal:true});let raw="";
  for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>maxBody){await reader.cancel();return null;}raw+=decoder.decode(part.value,{stream:true});}
  raw+=decoder.decode();const params=new URLSearchParams(raw),keys=[...params.keys()];
  return new Set(keys).size===keys.length?params:null;
 }catch{return null;}finally{reader?.releaseLock();}
}
function issued(result:unknown,client:RegisteredMcpClient):{expiresIn:number;scope:string}|null{
 if(!result||typeof result!=="object")return null;
 const r=result as Record<string,unknown>;
 if(r.status!=="issued"||typeof r.expiresIn!=="number"||!Number.isSafeInteger(r.expiresIn)||r.expiresIn<1||r.expiresIn>900||typeof r.scope!=="string")return null;
 const scopes=r.scope.split(" ");
 if(new Set(scopes).size!==scopes.length||scopes.some(s=>!(MCP_SCOPES as readonly string[]).includes(s)||!(client.scopes as readonly string[]).includes(s)))return null;
 return {expiresIn:r.expiresIn,scope:r.scope};
}
const isInvalidGrant=(r:unknown):boolean=>!!r&&typeof r==="object"&&(r as Record<string,unknown>).status==="invalid_grant";

/** Unmounted dedicated token endpoint adapter. No Supabase JWT passthrough,
 * request-body logging, client-secret/DCR registration, or wildcard CORS. The
 * trusted gateway reserves the database endpoint budget before decoding. */
export async function handleMcpTokenRequest(request:Request,deps:McpTokenDependencies):Promise<Response>{
 try{
  const url=new URL(request.url),origin=new URL(deps.origin);
  if(origin.protocol!=="https:"||origin.origin!==deps.origin||url.origin!==deps.origin||url.pathname!=="/oauth/token"||url.search||url.hash||
   request.method!=="POST")return error("invalid_request");
  if(!await deps.reserve())return error("temporarily_unavailable",429,{"Retry-After":"60"});
  if(request.headers.has("cookie")||request.headers.has("authorization")||(request.headers.has("origin")&&request.headers.get("origin")!==deps.origin))return error("invalid_request");
  const p=await form(request);if(!p)return error("invalid_request");
  const grant=p.get("grant_type");
  const required=grant==="authorization_code"?["grant_type","client_id","code","redirect_uri","code_verifier","resource"]:
   grant==="refresh_token"?["grant_type","client_id","refresh_token","resource"]:null;
  if(!required)return error("unsupported_grant_type");
  if([...p.keys()].length!==required.length||required.some(k=>p.getAll(k).length!==1))return error("invalid_request");
  const id=p.get("client_id")!,resource=p.get("resource")!,clock=()=>deps.now?.()??Date.now();
  // Reject malformed opaque credentials and wrong audience before any CIMD
  // resolution. The resolver checks the exact locally reviewed callback.
  const codeGrant=grant==="authorization_code";
  const codeHash=codeGrant?hashMcpOpaque("dxcode_",p.get("code")):null;
  const redirectUri=codeGrant?p.get("redirect_uri")!:null;
  const verifiedChallenge=codeGrant?mcpPkceChallenge(p.get("code_verifier")):null;
  const refreshHash=!codeGrant?hashMcpOpaque("dxrefresh_",p.get("refresh_token")):null;
  const staticClient=deps.requestRegistry?null:resolveMcpRegistryClient(id,deps.clients,clock());
  if(!deps.requestRegistry&&!staticClient)return error("invalid_client",401);
  if(resource!==MCP_ENDPOINT)return error("invalid_target");
  if(codeGrant?(!codeHash||!verifiedChallenge):!refreshHash)return error("invalid_grant");
  const client=deps.requestRegistry?await deps.requestRegistry.tokenClient(id,redirectUri,clock):staticClient;
  if(!client||client.verifiedUntil!==undefined&&client.verifiedUntil<=clock())return error("invalid_client",401);
  if(redirectUri!==null&&!client.redirectUris.includes(redirectUri))return error("invalid_grant");
  const identity=mcpIdentity(client),access=mintMcpResourceToken(),refresh=mintMcpRefreshToken();
  let result:unknown;
  if(codeGrant){
   result=await deps.exchange({codeHash:codeHash!,...identity,redirectUri:redirectUri!,resource,verifiedChallenge:verifiedChallenge!,accessHash:access.tokenHash,refreshHash:refresh.tokenHash});
  }else{
   result=await deps.rotate({refreshHash:refreshHash!,...identity,resource,newAccessHash:access.tokenHash,newRefreshHash:refresh.tokenHash});
  }
  if(isInvalidGrant(result))return error("invalid_grant");
  const success=issued(result,client);
  if(!success)return error("temporarily_unavailable",503);
  return response({access_token:access.token,token_type:"Bearer",expires_in:success.expiresIn,refresh_token:refresh.token,scope:success.scope});
 }catch{return error("temporarily_unavailable",503);}
}

/** Static approved origin only. No registration metadata until a reviewed
 * registration implementation actually exists. Do not mount until QA. */
export function mcpAuthorizationServerMetadata(approvedOrigin:string):Record<string,unknown>|null{
 try{
  const origin=new URL(approvedOrigin);
  if(origin.protocol!=="https:"||origin.origin!==approvedOrigin)return null;
  return {issuer:approvedOrigin+"/oauth",authorization_endpoint:approvedOrigin+"/oauth/authorize",token_endpoint:approvedOrigin+"/oauth/token",
   response_types_supported:["code"],grant_types_supported:["authorization_code","refresh_token"],code_challenge_methods_supported:["S256"],
   token_endpoint_auth_methods_supported:["none"],authorization_response_iss_parameter_supported:true,scopes_supported:[...MCP_SCOPES]};
 }catch{return null;}
}
