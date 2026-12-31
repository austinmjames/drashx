import {createMcpHttpBoundary} from "./mcp-http-boundary";
import {selectedMcpCallbackGuard} from "./mcp-selected-callback";
import {beginMcpAuthorization,handleMcpProjectSelection,type SelectionDependencies} from "./mcp-project-selection";
import {handleMcpConsentDecision} from "./mcp-consent-handler";
import {handleMcpTokenRequest,mcpAuthorizationServerMetadata,type McpTokenDependencies} from "./mcp-token-handler";
import {mcpProtectedResourceMetadata,type McpAuthorizationIntent} from "./mcp-oauth-contract";
import type {McpRequestLocalRegistry} from "./mcp-cimd-request-registry";
import type {McpAppClient} from "./mcp-app-session-adapter";

const origin="https://www.drashx.com",issuer=origin+"/oauth";
/** Unmounted synthetic composition. No production runtime import, Next
 * route, environment flag, default transport, live client, DB or issuer
 * provision. The caller supplies fixture adapters. Future real wiring
 * remains separately reviewed. Every HTTP request owns an independent
 * callback guard populated ONLY by its verified authorization/consent
 * handler; never reuse a registry-wide or shared mutable callback guard. */
export function createMcpRequestLocalHttpBoundary(input:{
 enabled?:boolean;registry:McpRequestLocalRegistry;
 createAppClient:()=>Promise<McpAppClient|null>;
 consentDeps:(app:McpAppClient)=>Omit<SelectionDependencies,"requestRegistry"|"bindVerifiedCallback"|"origin"|"issuer">;
 tokenDeps:Omit<McpTokenDependencies,"requestRegistry"|"origin">;
 resource:(request:Request)=>Promise<Response>;
 now?:()=>number;
}){
 const {enabled,registry,createAppClient,consentDeps,resource,now}=input;
 const tokenDeps=Object.freeze({...input.tokenDeps});
 const authorizationMetadata=mcpAuthorizationServerMetadata(origin)!;
 const protectedResourceMetadata=mcpProtectedResourceMetadata(issuer,issuer)!;
 return (request:Request):Promise<Response>=>{
  if(enabled!==true)return createMcpHttpBoundary(null,createAppClient)(request);
  let guard:ReturnType<typeof selectedMcpCallbackGuard>=null;
  const bindVerifiedCallback=(intent:McpAuthorizationIntent)=>{
   // It is never legitimate to bind more than one selected identity in
   // a request. Fail closed rather than change a guard mid-flight.
   if(guard)return false;
   guard=selectedMcpCallbackGuard(intent,issuer);
   return !!guard;
  };
  const deps=(app:McpAppClient):SelectionDependencies=>({...consentDeps(app),origin,issuer,
   now,requestRegistry:registry,bindVerifiedCallback});
  return createMcpHttpBoundary({
   authorizationMetadata,protectedResourceMetadata,
   isValidAuthorization:params=>registry.preflightAuthorization(params,now?.()??Date.now()),
   isApprovedCallbackOrigin:target=>guard?.origin===target,
   isApprovedCallback:location=>guard?.approved(location)===true,
   beginAuthorization:(params,app)=>beginMcpAuthorization(params,deps(app)),
   selectProject:(r,app)=>handleMcpProjectSelection(r,deps(app)),
   decide:(r,app)=>handleMcpConsentDecision(r,deps(app)),
   token:r=>handleMcpTokenRequest(r,{...tokenDeps,origin,now,requestRegistry:registry}),
   resource,
  },createAppClient)(request);
 };
}
