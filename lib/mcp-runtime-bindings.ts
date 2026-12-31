import {createMcpExecutorAdapter,type McpExecutorConnection} from "./mcp-executor-adapter";
import {createMcpAppConsentAdapter,type McpAppClient} from "./mcp-app-session-adapter";
import {mcpRuntimeConfiguration,type McpExecutorConnectionOptions} from "./mcp-runtime-configuration";
import {MCP_SCOPES,mcpProtectedResourceMetadata,type RegisteredMcpClient} from "./mcp-oauth-contract";
import {handleMcpConsentDecision} from "./mcp-consent-handler";
import {beginMcpAuthorization,handleMcpProjectSelection} from "./mcp-project-selection";
import {handleMcpTokenRequest,mcpAuthorizationServerMetadata} from "./mcp-token-handler";
import {createDrashMcpRequestHandler} from "./mcp-request-handler";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function validRegistry(registry:unknown):registry is readonly RegisteredMcpClient[]{
 if(!Array.isArray(registry)||registry.length<1||registry.length>20)return false;
 const valid=registry.every(c=>{
  if(!c||typeof c!=="object"||Array.isArray(c))return false;
  if(typeof c.id!=="string"||!uuid.test(c.id)||typeof c.displayName!=="string"||c.displayName.trim()!==c.displayName||
   c.displayName.length<1||c.displayName.length>80||/[@<>\u0000-\u001f\u007f]/.test(c.displayName)||
   !Array.isArray(c.scopes)||c.scopes.length<1||new Set(c.scopes).size!==c.scopes.length||
   c.scopes.some((s:unknown)=>typeof s!=="string"||!(MCP_SCOPES as readonly string[]).includes(s))||
   !Array.isArray(c.redirectUris)||c.redirectUris.length<1||c.redirectUris.length>5||new Set(c.redirectUris).size!==c.redirectUris.length)return false;
  return c.redirectUris.every((value:unknown)=>{
   try{
    if(typeof value!=="string")return false;
    const u=new URL(value);
    return value.length<=2048&&u.href===value&&u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&
     !["code","state","error","error_description","iss"].some(k=>u.searchParams.has(k));
   }catch{return false;}
  });
 });
 return valid&&new Set(registry.map(c=>c.id)).size===registry.length;
}

/** Unmounted production composition, not an app router or provider integration.
 * The approved server entry point must create a cookie-bound AppClient per
 * request. Static client registration is an explicit operator task and an
 * empty/unreviewed registry yields no bindings. The connector factory is
 * trusted, takes already-pinned driver options, and must never log credentials.
 * Neither this module nor its tests provision anything or expose endpoints. */
export function createMcpRuntimeBindings(input:{
 env:Readonly<Record<string,string|undefined>>;
 verifiedStaticRegistry:readonly RegisteredMcpClient[];
 connect:(options:McpExecutorConnectionOptions)=>Promise<McpExecutorConnection>;
 now?:()=>number;
}){
 const config=mcpRuntimeConfiguration(input.env);
 if(!config||!validRegistry(input.verifiedStaticRegistry))return null;
 // Copy verified static configuration; later mutable input cannot switch the
 // review target or redirect URI mid-consent. DB also checks client label.
 const clients=input.verifiedStaticRegistry.map(c=>({id:c.id,displayName:c.displayName,redirectUris:[...c.redirectUris],scopes:[...c.scopes]}));
 const executor=createMcpExecutorAdapter(()=>input.connect(config.executor),config.expectedLogin);
 const authorizationMetadata=mcpAuthorizationServerMetadata(config.origin);
 const protectedResourceMetadata=mcpProtectedResourceMetadata(config.issuer,config.issuer);
 if(!authorizationMetadata||!protectedResourceMetadata)return null;
 const resource=createDrashMcpRequestHandler({enabled:true,authorizeAndReserve:executor.authorizeAndReserve,storeDraft:executor.storeDraft});
 const consentDependencies=(appClient:McpAppClient)=>{
  const app=createMcpAppConsentAdapter(appClient,config.providerOrigin,input.now);
  return {clients,key:config.consentKey,origin:config.origin,issuer:config.issuer,currentSession:app.currentSession,
   reserve:executor.reserve,register:executor.register,complete:app.complete,deny:app.deny,listProjects:app.listProjects,readProject:app.readProject,now:input.now};
 };
 return {
  authorizationMetadata,protectedResourceMetadata,
  beginAuthorization:(params:URLSearchParams,appClient:McpAppClient)=>beginMcpAuthorization(params,consentDependencies(appClient)),
  selectProject:(request:Request,appClient:McpAppClient)=>handleMcpProjectSelection(request,consentDependencies(appClient)),
  decide:(request:Request,appClient:McpAppClient)=>handleMcpConsentDecision(request,consentDependencies(appClient)),
  token:(request:Request)=>handleMcpTokenRequest(request,{origin:config.origin,clients,reserve:()=>executor.reserve("token"),exchange:executor.exchange,rotate:executor.rotate}),
  resource,
 };
}
