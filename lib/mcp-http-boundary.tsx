import React from "react";
import {createHash} from "node:crypto";
import {renderToStaticMarkup} from "react-dom/server";
import type {createMcpRuntimeBindings} from "./mcp-runtime-bindings";
import type {McpAppClient} from "./mcp-app-session-adapter";
import type {AuthorizationStep} from "./mcp-project-selection";
import {McpProjectSelectionCard} from "./mcp-project-selection-card";
import {McpConsentReviewCard} from "./mcp-consent-review";
import {validMcpConsentPost} from "./mcp-consent-intent";
import {safeMcpCallbackOrigin} from "./mcp-oauth-contract";
import {MCP_RESOURCE_METADATA} from "./mcp-request-handler";

/** Unmounted HTTP boundary only. No Next route imports this module. The
 * future route must be Node-only/dynamic, bypass app layouts/analytics and
 * be reviewed against actual proxy logging, cookies and Vercel behavior
 * before any credential, registry entry, deployment or activation. */
type Bindings=NonNullable<ReturnType<typeof createMcpRuntimeBindings>>;
const ORIGIN="https://www.drashx.com";
const AUTH_METADATA="/.well-known/oauth-authorization-server/oauth";
const RESOURCE_METADATA="/.well-known/oauth-protected-resource/api/mcp";
const paths=new Map<string,"GET"|"POST">([
 [AUTH_METADATA,"GET"],[RESOURCE_METADATA,"GET"],["/oauth/authorize","GET"],
 ["/oauth/select-project","POST"],["/oauth/consent","POST"],["/oauth/token","POST"],["/api/mcp","POST"],
]);
const maxUrl=16_384;
// Standalone, static style: no font/image/layout/analytics request or script.
// Matches the compact neutral DrashX controls; exact hash in CSP, no unsafe-inline.
// Use semantic controls with 44px minimum tap target, wrap long mixed-language
// project names, and keep native radios keyboard accessible.
const css=`
:root{color-scheme:light dark;--canvas:#f7f9fc;--surface:#fff;--panel:#f0f3f8;--fg:#1f2937;--muted:#5f6368;--border:#c4cad8;--primary:#1967d2;--on-primary:#fff;--focus:#1967d2}
@media(prefers-color-scheme:dark){:root{--canvas:#181b20;--surface:#22262d;--panel:#292e37;--fg:#f3f2fb;--muted:#c4c8d1;--border:#7b8494;--primary:#a8c7fa;--on-primary:#10294a;--focus:#a8c7fa}}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--canvas);color:var(--fg);font:16px/1.55 system-ui,sans-serif;overflow-wrap:anywhere}
main{margin-inline:auto;max-width:34rem;padding:clamp(12px,4vw,24px)}
section{display:grid;gap:1rem;min-width:0;border:1px solid var(--border);border-radius:1rem;background:var(--surface);padding:clamp(16px,4vw,24px)}
header{display:grid;gap:.35rem}h1,h2,p,ul{margin:0}h1{font-size:1.4rem;line-height:1.25}h2,legend{font-size:1rem;font-weight:650}
.text-fg-secondary{color:var(--muted)}.text-sm{font-size:.9rem}.text-xs{font-size:.8rem}.font-semibold,.font-medium{font-weight:650}
.grid{display:grid}.grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.gap-1{gap:.25rem}.gap-2{gap:.5rem}.gap-4{gap:1rem}.gap-5{gap:1.25rem}.flex{display:flex}.flex-wrap{flex-wrap:wrap}.items-center{align-items:center}.min-w-0{min-width:0}.break-words{overflow-wrap:anywhere}
.rounded-xl{border-radius:.75rem}.border{border:1px solid var(--border)}.p-3{padding:.75rem}.bg-md-surface{background:var(--panel)}
fieldset{margin:0;padding:0;border:0;min-width:0}legend{margin-bottom:.5rem}label{display:flex;align-items:center;gap:.75rem;min-height:44px;cursor:pointer;min-width:0}
input[type=radio]{flex-shrink:0;width:1.125rem;height:1.125rem;accent-color:var(--primary)}label:focus-within{outline:2px solid var(--focus);outline-offset:2px}
ul{padding-inline-start:1.3rem;list-style:disc}li{padding:.1rem 0}bdi{overflow-wrap:anywhere}
button,a.login{display:inline-flex;align-items:center;justify-content:center;min-height:48px;min-width:44px;max-width:100%;border:1px solid var(--border);border-radius:999px;background:var(--surface);color:var(--fg);font:inherit;font-weight:650;padding:.6rem 1rem;text-align:center;text-decoration:none;cursor:pointer;overflow-wrap:anywhere}
button[value=continue],button[value=approve],a.login{background:var(--primary);border-color:var(--primary);color:var(--on-primary)}
button:focus-visible,a:focus-visible{outline:3px solid var(--focus);outline-offset:2px}button:hover,a.login:hover{filter:brightness(.94)}
@media(max-width:330px){.grid-cols-2{grid-template-columns:1fr}}
`.trim();
const styleHash=createHash("sha256").update(css,"utf8").digest("base64");
function securityHeaders(callbackOrigin?:string):Headers{
 // form-action needs the *selected registered* callback origin because
 // browsers may enforce it on the external 303 following the same-origin
 // form submission. No wildcard, user input, or other client origin.
 const action=callbackOrigin?"'self'"+(callbackOrigin===ORIGIN?"":" "+callbackOrigin):"'none'";
 const style=callbackOrigin?"'sha256-"+styleHash+"'":"'none'";
 return new Headers({
  "Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store",
  "Pragma":"no-cache","Expires":"0","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY","X-DNS-Prefetch-Control":"off","Cross-Origin-Resource-Policy":"same-origin","X-Robots-Tag":"noindex, nofollow, noarchive, nosnippet",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action "+action+"; style-src "+style+"; script-src 'none'; connect-src 'none'; object-src 'none'; img-src 'none'; font-src 'none'; worker-src 'none'",
 });
}
function blank(status:number,extra:Record<string,string>={}):Response{
 const headers=securityHeaders();for(const [key,value] of Object.entries(extra))headers.set(key,value);
 return new Response(null,{status,headers});
}
function html(element:React.ReactElement,status:number,callbackOrigin?:string):Response{
 const headers=securityHeaders(callbackOrigin);
 // Chrome sets a navigational form POST's Origin to "null" under
 // no-referrer. Never accept null Origin. Use strict-origin on the two
 // interactive pages: it retains the true Origin but strips all path/query
 // from Referer. The terminal 303 and every other response use no-referrer.
 if(callbackOrigin)headers.set("Referrer-Policy","strict-origin");
 // Error/restart pages have no form, but use the same fixed style hash.
 if(!callbackOrigin)headers.set("Content-Security-Policy",headers.get("Content-Security-Policy")!.replace("style-src 'none'","style-src 'sha256-"+styleHash+"'"));
 headers.set("Content-Type","text/html; charset=utf-8");
 // All variable text and hidden form values enter through React escaping.
 // Static title contains no client/state/token, no script or external tag.
 const output="<!doctype html>"+renderToStaticMarkup(<html lang="en"><head>
  <meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Connect an app to DrashX</title><style>{css}</style>
 </head><body><main>{element}</main></body></html>);
 return new Response(output,{status,headers});
}
function restart(status:number,signIn=false):Response{
 const content=<section aria-labelledby="mcp-restart"><h1 id="mcp-restart">{signIn?"Sign in to DrashX":"Connection unavailable"}</h1>
  <p className="text-fg-secondary">{signIn?"Sign in to DrashX, then start the connection again from the requesting app.":"Return to the requesting app and start the connection again. If needed, sign in to DrashX first."}</p>
  <a className="login" href="/login" rel="noreferrer">Go to sign in</a>
 </section>;
 const r=html(content,status);if(status===429)r.headers.set("Retry-After","60");return r;
}
function stepResponse(step:AuthorizationStep,bindings:Bindings):Response{
 if(!safeMcpCallbackOrigin(step.callbackOrigin)||!bindings.isApprovedCallbackOrigin(step.callbackOrigin))return restart(403);
 return html(step.kind==="selection"?<McpProjectSelectionCard page={step}/>:<McpConsentReviewCard review={step.review} project={step.project}/>,200,step.callbackOrigin);
}
function browserResult(result:AuthorizationStep|Response,bindings:Bindings):Response{
 if(!(result instanceof Response))return stepResponse(result,bindings);
 if(result.status!==303)return restart([400,403,429,503].includes(result.status)?result.status:503);
 const target=result.headers.get("Location");
 if(!target||!bindings.isApprovedCallback(target)||result.body!==null)return restart(403);
 // 303 sends the browser back to the exact registered URI via GET; never
 // forward the credential-bearing POST body, cookie, or arbitrary headers.
 return blank(303,{"Location":target});
}
function protocolResponse(response:Response,resource:boolean):Response{
 if(response.status>=300&&response.status<400)return blank(502);
 const h=securityHeaders(),type=response.headers.get("content-type");
 if(type&&/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(type))h.set("Content-Type",type);
 else if(resource&&type&&/^text\/event-stream(?:\s*;\s*charset=utf-8)?$/i.test(type))h.set("Content-Type",type);
 else if(response.body!==null)return blank(502);
 const challenge=response.headers.get("www-authenticate");
 if(resource&&response.status===401&&challenge===`Bearer resource_metadata="${MCP_RESOURCE_METADATA}"`)h.set("WWW-Authenticate",challenge);
 if(response.status===429&&response.headers.get("retry-after")==="60")h.set("Retry-After","60");
 if(response.status===405&&response.headers.get("allow")==="POST")h.set("Allow","POST");
 const version=response.headers.get("mcp-protocol-version");
 if(resource&&(version==="2026-07-28"||version==="2025-11-25"))h.set("MCP-Protocol-Version",version);
 // Deliberate allowlist, not a forwarded upstream Headers object: drops
 // Set-Cookie, CORS, location, diagnostics, session IDs and trace baggage.
 return new Response(response.body,{status:response.status,headers:h});
}
function metadata(value:Record<string,unknown>):Response{
 const h=securityHeaders();h.set("Content-Type","application/json; charset=utf-8");
 return new Response(JSON.stringify(value),{status:200,headers:h});
}

/** Trusted composition entry, only after a future operator explicitly
 * provides the production-pinned bindings. Disabled/misconfigured runtime
 * replies 404 before touching Auth or DB. Per-request app client creation
 * only for the browser steps, never for discovery, token or MCP resource.
 * No request logging, no Host/forwarded-header selection, no public mount. */
export function createMcpHttpBoundary(bindings:Bindings|null,createAppClient:()=>Promise<McpAppClient|null>){
 return async function handle(request:Request):Promise<Response>{
  if(!bindings)return blank(404);
  try{
   if(request.url.length>maxUrl)return blank(414);
   const url=new URL(request.url),method=paths.get(url.pathname);
   if(url.origin!==ORIGIN||url.username||url.password||url.hash||
    (request.headers.has("host")&&request.headers.get("host")!=="www.drashx.com"))return blank(404);
   if(!method)return blank(404);
   if(request.method!==method)return blank(405,{Allow:method});
   if(request.headers.has("origin")&&request.headers.get("origin")!==ORIGIN)return blank(403);
   // Only the initial bare authorization GET may carry a query; every
   // other canonical endpoint rejects even a trailing ? or # delimiter.
   if(url.pathname!=="/oauth/authorize"&&url.href!==ORIGIN+url.pathname)return blank(400);
   if(url.pathname===AUTH_METADATA||url.pathname===RESOURCE_METADATA){
    if(request.headers.has("cookie")||request.headers.has("authorization"))return blank(400);
    return metadata(url.pathname===AUTH_METADATA?bindings.authorizationMetadata:bindings.protectedResourceMetadata);
   }
   if(url.pathname==="/oauth/token"){
    if(request.headers.has("cookie")||request.headers.has("authorization"))return blank(400);
    return protocolResponse(await bindings.token(request),false);
   }
   if(url.pathname==="/api/mcp"){
    if(request.headers.has("cookie"))return blank(400);
    return protocolResponse(await bindings.resource(request),true);
   }
   if(request.headers.has("authorization"))return blank(400);
   if(url.pathname==="/oauth/authorize"){
    if(url.href!==ORIGIN+url.pathname+url.search||!bindings.isValidAuthorization(url.searchParams))return blank(400);
    // Never save raw state/PKCE/redirect in a login next URL, cookie, or
    // browser storage. Signed-out users intentionally restart from their
    // client after login. No automatic external redirect without consent.
    if(!request.headers.has("cookie"))return restart(401,true);
    const app=await createAppClient();if(!app)return restart(403);
    const step=await bindings.beginAuthorization(url.searchParams,app);
    return step?stepResponse(step,bindings):restart(403);
   }
   if(!validMcpConsentPost(request,ORIGIN)||!request.headers.has("cookie"))return blank(403);
   const app=await createAppClient();if(!app)return restart(403);
   if(url.pathname==="/oauth/select-project")return browserResult(await bindings.selectProject(request,app),bindings);
   if(url.pathname==="/oauth/consent")return browserResult(await bindings.decide(request,app),bindings);
   return blank(404);
  }catch{return blank(503);}
 };
}
