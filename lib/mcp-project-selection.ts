import type {McpProjectLabel,McpProjectPage} from "./mcp-app-session-adapter";
import {parseMcpAuthorizationIntent,type McpAuthorizationIntent} from "./mcp-oauth-contract";
import {mintMcpProjectSelection,verifyMcpProjectSelection,validMcpConsentPost,mcpSelectionDeniedRedirect,type ConsentSession,type McpSelectionClaims} from "./mcp-consent-intent";
import {readMcpBoundedForm,registerMcpReviewedRequest,type ConsentReview,type McpConsentDependencies} from "./mcp-consent-handler";

type SelectionDependencies=McpConsentDependencies & {
 listProjects:(scopes:McpAuthorizationIntent["scopes"],after:number|null,limit:number)=>Promise<McpProjectPage|null>;
 readProject:(id:number,scopes:McpAuthorizationIntent["scopes"])=>Promise<McpProjectLabel|null>;
};
export type ProjectSelection={kind:"selection";callbackOrigin:string;token:string;clientLabel:string;clientHostname?:string;scopes:McpAuthorizationIntent["scopes"];items:McpProjectLabel[];nextId:number|null;after:number|null};
export type FinalReview={kind:"review";callbackOrigin:string;review:ConsentReview;project:McpProjectLabel|null};
export type AuthorizationStep=ProjectSelection|FinalReview;
const pageSize=24;
const same=(a:ConsentSession,b:ConsentSession|null)=>!!b&&a.actorId===b.actorId&&a.sessionId===b.sessionId;
const time=(d:SelectionDependencies)=>d.now?.()??Date.now();
const refusal=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
function selection(token:string,claims:McpSelectionClaims,page:McpProjectPage,after:number|null=null):ProjectSelection{
 return {kind:"selection",callbackOrigin:new URL(claims.request.redirectUri).origin,token,clientLabel:claims.clientLabel,...(claims.request.externalClientId?{clientHostname:new URL(claims.request.externalClientId).hostname}:{}),scopes:claims.request.scopes,items:page.items,nextId:page.nextId,after};
}
async function finalReview(request:McpAuthorizationIntent,session:ConsentSession,project:McpProjectLabel|null,deps:SelectionDependencies):Promise<FinalReview|null>{
 // Re-check the exact identity after the actor RPC. If a new session
 // replaced it while fetching the title, do not mint any grant receipt.
 if(!same(session,await deps.currentSession()))return null;
 const review=await registerMcpReviewedRequest(request,project?.id??null,session,deps);
 return review?{kind:"review",callbackOrigin:new URL(request.redirectUri).origin,review,project}:null;
}

/** Unmounted initial authorization step. A read-only client needs no
 * private project; a draft request cannot reach review without an explicit
 * selection and current actor-only lookup. No redirect or grant is issued. */
export async function beginMcpAuthorization(params:URLSearchParams,deps:SelectionDependencies):Promise<AuthorizationStep|null>{
 try{
  if(!await deps.reserve("authorize"))return null;
  const req=parseMcpAuthorizationIntent(params,deps.clients,time(deps));
  if(!req)return null;
  const session=await deps.currentSession();if(!session)return null;
  if(req.scopes.every(s=>s==="scripture:read"))return await finalReview(req,session,null,deps);
  const signed=mintMcpProjectSelection(req,session,deps.clients,deps.key,time(deps));if(!signed)return null;
  const page=await deps.listProjects(req.scopes,null,pageSize);
  return page?selection(signed.token,signed.claims,page):null;
 }catch{return null;}
}
function positive(value:string|null):number|null{
 if(!value||!/^([1-9][0-9]{0,15})$/.test(value))return null;
 const n=Number(value);return Number.isSafeInteger(n)&&n>0?n:null;
}

/** POST-only project selection. A signed selection request never confers
 * final access: it may page or explicitly create a new review receipt,
 * whose own separate approval is single-use. A denied selection emits
 * only access_denied, never a code. No browser title or actor is accepted. */
export async function handleMcpProjectSelection(request:Request,deps:SelectionDependencies):Promise<AuthorizationStep|Response>{
 try{
  if(!validMcpConsentPost(request,deps.origin)||new URL(request.url).pathname!=="/oauth/select-project")return refusal(403);
  if(!await deps.reserve("authorize"))return refusal(429);
  const form=await readMcpBoundedForm(request);if(!form)return refusal(400);
  const token=form.get("selection"),decision=form.get("decision");
  if(!token||!(decision==="continue"||decision==="more"||decision==="cancel"||decision==="first"))return refusal(400);
  const allowed=decision==="continue"?["selection","decision","project"]:decision==="more"?["selection","decision","after"]:["selection","decision"];
  if([...form.keys()].length!==allowed.length||allowed.some(k=>form.getAll(k).length!==1))return refusal(400);
  const session=await deps.currentSession();if(!session)return refusal(403);
  const claims=verifyMcpProjectSelection(token,session,deps.clients,deps.key,time(deps));if(!claims)return refusal(403);
  if(decision==="cancel")return mcpSelectionDeniedRedirect(claims,deps.issuer,deps.origin+"/oauth")??refusal(403);
  if(decision==="first"){
   const page=await deps.listProjects(claims.request.scopes,null,pageSize);
   return page?selection(token,claims,page):refusal(403);
  }
  const id=positive(form.get(decision==="continue"?"project":"after"));if(id===null)return refusal(400);
  if(decision==="more"){
   const page=await deps.listProjects(claims.request.scopes,id,pageSize);
   return page?selection(token,claims,page,id):refusal(403);
  }
  const project=await deps.readProject(id,claims.request.scopes);
  if(!project||project.id!==id)return refusal(403);
  return await finalReview(claims.request,session,project,deps)??refusal(403);
 }catch{return refusal(503);}
}
