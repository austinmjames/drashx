import assert from "node:assert/strict";
import {randomBytes,createHash} from "node:crypto";
import {createMcpHttpBoundary} from "../lib/mcp-http-boundary";
import {createMcpRuntimeBindings} from "../lib/mcp-runtime-bindings";
import type {McpExecutorConnection} from "../lib/mcp-executor-adapter";
import type {McpAppClient} from "../lib/mcp-app-session-adapter";
import {hashMcpOpaque,mcpPkceChallenge} from "../lib/mcp-oauth-contract";
const provider="https://fhgjpkyjwnxysijcwjwl.supabase.co",origin="https://www.drashx.com",clientId="00000000-0000-4000-8000-000000000001",actorId="00000000-0000-4000-8000-000000000002",sessionId="00000000-0000-4000-8000-000000000003",grantId="00000000-0000-4000-8000-000000000004",draftId="00000000-0000-4000-8000-000000000005";
const login="drashx_mcp_login_prod",host="aws-1-us-test-1.pooler.supabase.com",now=1700000000000;
const env={DRASHX_MCP_ENABLED:"1",VERCEL_ENV:"production",VERCEL_PROJECT_ID:"prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",NEXT_PUBLIC_SUPABASE_URL:provider,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_synthetic_fixture",DRASHX_MCP_PUBLIC_ORIGIN:origin,DRASHX_MCP_RESOURCE_URL:origin+"/api/mcp",DRASHX_MCP_EXECUTOR_LOGIN:login,DRASHX_MCP_EXECUTOR_HOST:host,DRASHX_MCP_EXECUTOR_DSN:"postgresql://"+login+".fhgjpkyjwnxysijcwjwl:synthetic-password-123@"+host+":6543/postgres?sslmode=verify-full",DRASHX_MCP_CONSENT_HMAC_KEY:randomBytes(32).toString("base64url")};
const verifier="a".repeat(64),pkce=mcpPkceChallenge(verifier)!,redirect="https://synthetic-client.example.invalid/cb?tenant=a%20b&x=one&x=two";
const registry=[{id:clientId,displayName:"Synthetic review client",redirectUris:[redirect],scopes:["scripture:read","draft:commentary"] as const}];
type Receipt={actor:string;session:string;client:string;label:string;redirect:string;resource:string;project:number};
const receipts=new Map<string,Receipt>(),codes=new Map<string,Receipt>(),tokens=new Map<string,Receipt>(),drafts=new Map<string,unknown>();
const sqls:string[]=[];let connections=0,denied=0;
const connect=async():Promise<McpExecutorConnection>=>{connections++;return {query:async(sql,p=[])=>{
 sqls.push(sql);
 if(sql.includes("pg_auth_members"))return {rows:[{ok:true}]};
 if(sql.includes("mcp_oauth_attempt"))return {rows:[{value:true}]};
 if(sql.includes("mcp_register_consent_intent")){
  assert.equal(p[4],registry[0].displayName);assert.equal(p[11],pkce);assert.equal(p[7],42);
  assert(!JSON.stringify(p).includes("oauth-state-"));
  receipts.set(String(p[0]),{actor:String(p[1]),session:String(p[2]),client:String(p[3]),label:String(p[4]),redirect:String(p[5]),resource:String(p[6]),project:Number(p[7])});return {rows:[{value:true}]};
 }
 if(sql.includes("mcp_exchange_code")){
  const receipt=codes.get(String(p[0]));if(!receipt||p[1]!==receipt.client||p[2]!==receipt.redirect||p[3]!==receipt.resource||p[4]!==pkce)return {rows:[{value:{status:"invalid_grant"}}]};
  codes.delete(String(p[0]));tokens.set(String(p[5]),receipt);
  return {rows:[{value:{status:"issued",expiresIn:900,scope:"scripture:read draft:commentary"}}]};
 }
 if(sql.includes("mcp_rate_scope")){
  const receipt=tokens.get(String(p[0]));return {rows:[{value:receipt?{status:"allowed",scope:{projectId:receipt.project,canRead:true,canCommentary:true,canTranslation:false}}:{status:"unauthorized"}}]};
 }
 if(sql.includes("mcp_store_draft")){
  const receipt=tokens.get(String(p[0]));assert(receipt);assert.equal(p[1],receipt.project);
  const id=String(p[2]);if(!drafts.has(id))drafts.set(id,{draftId,requestId:id,status:"unverified_draft"});
  return {rows:[{value:drafts.get(id)}]};
 }
 return {rows:[]};
 },release:()=>{}};
};
let currentSession=sessionId,eligible=true,changeSessionOnRead=false;
const app:McpAppClient={auth:{getUser:async()=>({data:{user:{id:actorId,is_anonymous:false,email_confirmed_at:"2020-01-01T00:00:00Z"}},error:null}),
 getClaims:async()=>({data:{claims:{sub:actorId,session_id:currentSession,role:"authenticated",is_anonymous:false,iss:provider+"/auth/v1",aud:"authenticated",iat:now/1000-10,exp:now/1000+300}},error:null})},
 rpc:async(op,p)=>{
  if(op==="mcp_my_consent_projects"){
   assert.deepEqual(p,{p_commentary:true,p_translation:false,p_after:p.p_after,p_limit:24});
   const items=eligible&&p.p_after===null?[{id:42,title:"Synthetic private project"}]:[];
   return {data:{items,nextId:null},error:null};
  }
  if(op==="mcp_my_consent_project"){
   assert.equal(p.p_commentary,true);assert.equal(p.p_translation,false);
   if(changeSessionOnRead)currentSession=grantId;
   return {data:eligible&&p.p_project===42?{id:42,title:"Synthetic private project"}:null,error:null};
  }
  const receipt=receipts.get(String(p.p_hash));if(!receipt||receipt.actor!==actorId||receipt.session!==currentSession)return {data:null,error:"invalid"};
  receipts.delete(String(p.p_hash));if(op==="mcp_deny_consent_intent"){denied++;return {data:true,error:null};}
  assert.equal(p.p_confirmed,true);codes.set(String(p.p_code_hash),receipt);return {data:grantId,error:null};
 }};
assert.equal(createMcpRuntimeBindings({env:{},verifiedStaticRegistry:registry,connect,now:()=>now}),null);
assert.equal(createMcpRuntimeBindings({env,verifiedStaticRegistry:[],connect,now:()=>now}),null);
assert.equal(createMcpRuntimeBindings({env,verifiedStaticRegistry:[null] as unknown as typeof registry,connect,now:()=>now}),null);
assert.equal(createMcpRuntimeBindings({env,verifiedStaticRegistry:[...registry,...registry],connect,now:()=>now}),null);
assert.equal(createMcpRuntimeBindings({env,verifiedStaticRegistry:[{...registry[0],redirectUris:["https://unsafe.example/cb?state=x"]}],connect,now:()=>now}),null);
assert.equal(createMcpRuntimeBindings({env,verifiedStaticRegistry:[{...registry[0],redirectUris:["https://unsafe.example/cb#"]}],connect,now:()=>now}),null);
assert.equal(connections,0);
const b=createMcpRuntimeBindings({env,verifiedStaticRegistry:registry,connect,now:()=>now})!;assert(b);assert.equal(connections,0);assert.equal(b.authorizationMetadata.issuer,origin+"/oauth");assert.equal(b.protectedResourceMetadata.resource,origin+"/api/mcp");
const params=new URLSearchParams({response_type:"code",client_id:clientId,redirect_uri:redirect,state:"oauth-state-"+"x".repeat(600),code_challenge:pkce,code_challenge_method:"S256",scope:"scripture:read draft:commentary",resource:origin+"/api/mcp"});
const selected=(await b.beginAuthorization(params,app))!;assert.equal(selected.kind,"selection");
if(selected.kind!=="selection")throw Error("Expected selection");
assert.equal(selected.clientLabel,registry[0].displayName);assert.deepEqual(selected.items,[{id:42,title:"Synthetic private project"}]);assert.equal(receipts.size,0);
const choose=(token:string,decision:string,fields:Record<string,string>={},requestOrigin=origin)=>new Request(origin+"/oauth/select-project",{method:"POST",headers:{origin:requestOrigin,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({selection:token,decision,...fields})});
async function status(request:Request,expected:number){const result=await b.selectProject(request,app);assert(result instanceof Response);assert.equal(result.status,expected);return result;}
await status(choose(selected.token,"continue",{project:"42"},"https://evil.example.invalid"),403);
await status(choose(selected.token,"continue",{project:"43"}),403);
await status(choose(selected.token,"continue",{project:"42",title:"Injected name"}),400);
currentSession=grantId;await status(choose(selected.token,"continue",{project:"42"}),403);currentSession=sessionId;
eligible=false;await status(choose(selected.token,"continue",{project:"42"}),403);eligible=true;
changeSessionOnRead=true;await status(choose(selected.token,"continue",{project:"42"}),403);changeSessionOnRead=false;currentSession=sessionId;
const next=await b.selectProject(choose(selected.token,"more",{after:"42"}),app);assert(!(next instanceof Response)&&next.kind==="selection");assert.equal(next.after,42);assert.deepEqual(next.items,[]);
const first=await b.selectProject(choose(selected.token,"first"),app);assert(!(first instanceof Response)&&first.kind==="selection");assert.equal(first.after,null);assert.equal(first.items.length,1);
const cancel=await status(choose(selected.token,"cancel"),303);const canceled=new URL(cancel.headers.get("location")!);assert.equal(canceled.searchParams.get("error"),"access_denied");assert.equal(canceled.searchParams.get("code"),null);assert.equal(receipts.size,0);
const step=await b.selectProject(choose(selected.token,"continue",{project:"42"}),app);assert(!(step instanceof Response)&&step.kind==="review");
const review=step.review;assert.equal(review.clientLabel,registry[0].displayName);assert.equal(review.projectId,42);assert.deepEqual(step.project,{id:42,title:"Synthetic private project"});
const post=(token:string,decision:string)=>new Request(origin+"/oauth/consent",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({intent:token,decision})});
assert.equal((await b.decide(post(selected.token,"approve"),app)).status,403);
await status(choose(review.token,"continue",{project:"42"}),403);
currentSession=grantId;assert.equal((await b.decide(post(review.token,"approve"),app)).status,403);
currentSession=sessionId;const approved=await b.decide(post(review.token,"approve"),app);assert.equal(approved.status,303);
const callback=new URL(approved.headers.get("location")!);assert.equal(callback.origin,"https://synthetic-client.example.invalid");assert.equal(callback.searchParams.get("state"),params.get("state"));const code=callback.searchParams.get("code")!;
assert.equal(codes.has(hashMcpOpaque("dxcode_",code)!),true);
assert.equal((await b.decide(post(review.token,"approve"),app)).status,403);
const tokenPost=()=>new Request(origin+"/oauth/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",client_id:clientId,code,redirect_uri:redirect,code_verifier:verifier,resource:origin+"/api/mcp"})});
const res=await b.token(tokenPost());assert.equal(res.status,200);const token=(await res.json()).access_token as string;assert(tokens.has(hashMcpOpaque("dxmcp_",token)!));assert.equal((await b.token(tokenPost())).status,400);
function rpc(method:string,params:Record<string,unknown>={}){
 return new Request(origin+"/api/mcp",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json, text/event-stream","MCP-Protocol-Version":"2026-07-28","Mcp-Method":method,...(typeof params.name==="string"?{"Mcp-Name":params.name}:{})},
 body:JSON.stringify({jsonrpc:"2.0",id:1,method,params:{...params,_meta:{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{name:"Synthetic",version:"1.0"},"io.modelcontextprotocol/clientCapabilities":{}}}})});
}
async function json(r:Response){const text=await r.text();return r.headers.get("content-type")?.includes("text/event-stream")?JSON.parse(text.split("\n").filter(l=>l.startsWith("data:")).at(-1)!.slice(5)):JSON.parse(text);}
const listed=await json(await b.resource(rpc("tools/list")));assert.deepEqual(listed.result.tools.map((x:{name:string})=>x.name),["get_verse_original","search_passages","create_commentary_draft"]);
const original=await json(await b.resource(rpc("tools/call",{name:"get_verse_original",arguments:{bookSlug:"genesis",chapter:1,verseStart:1}})));
const source=original.result.structuredContent.verses[0];assert.equal(source.osis,"Gen.1.1");
const draft={projectId:42,requestId:"27600000-0000-4000-8000-000000000006",sourceOsis:source.osis,sourceTextHash:source.sourceTextHash,body:"Synthetic unverified note"};
const wrong=await json(await b.resource(rpc("tools/call",{name:"create_commentary_draft",arguments:{...draft,projectId:43}})));assert(wrong.result.isError);assert.equal(drafts.size,0);
const created=await json(await b.resource(rpc("tools/call",{name:"create_commentary_draft",arguments:draft})));assert.equal(created.result.structuredContent.status,"unverified_draft");
await b.resource(rpc("tools/call",{name:"create_commentary_draft",arguments:draft}));assert.equal(drafts.size,1);
const selected2=await b.beginAuthorization(params,app);assert(selected2?.kind==="selection");
const step2=await b.selectProject(choose(selected2.token,"continue",{project:"42"}),app);assert(!(step2 instanceof Response)&&step2.kind==="review");
const review2=step2.review;assert.equal((await b.decide(post(review2.token,"deny"),app)).status,303);assert.equal(denied,1);
assert.equal((await b.decide(post(review2.token,"approve"),app)).status,403);
assert(!sqls.some(x=>x.includes(code)||x.includes(token)||x.includes(draft.body)));
// Exercise the actual unmounted HTTP boundary, not a substituted OAuth
// server. The synthetic browser cookie remains in the test only.
let appClients=0;
const otherRegistry=[...registry,{id:"00000000-0000-4000-8000-000000000009",displayName:"Other synthetic client",redirectUris:["https://other-client.example.invalid/cb"],scopes:["scripture:read"] as const}];
const wb=createMcpRuntimeBindings({env,verifiedStaticRegistry:otherRegistry,connect,now:()=>now})!;
const http=createMcpHttpBoundary(wb,async()=>{appClients++;return app;});
const off=createMcpHttpBoundary(null,async()=>{throw Error("disabled touched auth");});
const startUrl=origin+"/oauth/authorize?"+params.toString(),browserCookie="synthetic_fixture=1";
const browserGet=(url=startUrl,cookie=true)=>new Request(url,{headers:cookie?{cookie:browserCookie}:{}});
const browserPost=(path:string,body:Record<string,string>,opts:Record<string,string>={})=>new Request(origin+path,{method:"POST",headers:{origin,cookie:browserCookie,"content-type":"application/x-www-form-urlencoded",...opts},body:new URLSearchParams(body)});
function secure(r:Response,formPage=false){
 for(const [key,value] of Object.entries({"cache-control":"private, no-store, max-age=0","cdn-cache-control":"no-store","vercel-cdn-cache-control":"no-store","referrer-policy":formPage?"strict-origin":"no-referrer","x-content-type-options":"nosniff","x-frame-options":"DENY"}))assert.equal(r.headers.get(key),value,key);
 assert(r.headers.get("x-robots-tag")?.includes("noindex"));assert(r.headers.get("content-security-policy")?.includes("default-src 'none'"));
 assert(!r.headers.has("set-cookie")&&!r.headers.has("access-control-allow-origin"));
}
const disabled=await off(browserGet());assert.equal(disabled.status,404);secure(disabled);
const metadata=await http(new Request(origin+"/.well-known/oauth-authorization-server/oauth"));assert.equal(metadata.status,200);secure(metadata);assert.equal((await metadata.json()).issuer,origin+"/oauth");
const protectedMetadata=await http(new Request(origin+"/.well-known/oauth-protected-resource/api/mcp"));assert.equal(protectedMetadata.status,200);secure(protectedMetadata);assert.equal((await protectedMetadata.json()).resource,origin+"/api/mcp");
const beforeHttp=connections;
for(const [path,request,expected] of [
 ["wrong host",new Request(startUrl,{headers:{host:"evil.example.invalid"}}),404],
 ["wrong origin",new Request(startUrl.replace(origin,"https://drashx.com")),404],
 ["unknown path",new Request(origin+"/oauth/unknown"),404],
 ["encoded alias",new Request(origin+"/oauth/%61uthorize"),404],
 ["wrong method",new Request(origin+"/oauth/authorize",{method:"POST"}),405],
 ["metadata cookie",new Request(origin+"/.well-known/oauth-authorization-server/oauth",{headers:{cookie:browserCookie}}),400],
 ["metadata query",new Request(origin+"/.well-known/oauth-authorization-server/oauth?secret=x"),400],
 ["token query",new Request(origin+"/oauth/token?secret=x",{method:"POST"}),400],
 ["cross site",browserPost("/oauth/select-project",{selection:"bad",decision:"cancel"},{origin:"https://evil.example.invalid"}),403],
 ["null Origin",browserPost("/oauth/consent",{intent:"bad",decision:"approve"},{origin:"null"}),403],
 ["forged fetch site",browserPost("/oauth/consent",{intent:"bad",decision:"approve"},{"sec-fetch-site":"cross-site"}),403],
 ["bearer browser",new Request(startUrl,{headers:{authorization:"Bearer secret"}}),400],
 ["bad client",browserGet(startUrl.replace(clientId,actorId)),400],
 ["oversized",new Request(startUrl+"&extra="+"x".repeat(17000)),414],
] as const){
 const response=await http(request);assert.equal(response.status,expected,path);secure(response);assert.equal(response.headers.get("location"),null);
}
assert.equal(connections,beforeHttp);assert.equal(appClients,0);
const signIn=await http(browserGet(startUrl,false));secure(signIn);assert.equal(signIn.status,401);
const loginText=await signIn.text();assert(loginText.includes('href="/login"'));assert(!loginText.includes(params.get("state")!)&&!loginText.includes(pkce)&&!loginText.includes(redirect)&&!loginText.includes("next="));
assert.equal(connections,beforeHttp);assert.equal(appClients,0);
const selectPage=await http(browserGet());secure(selectPage,true);assert.equal(selectPage.status,200);const selectHtml=await selectPage.text();
assert(selectHtml.includes("Choose a private project"));assert(selectHtml.includes("Synthetic private project"));assert(!selectHtml.includes(params.get("state")!)&&!selectHtml.includes(redirect));
const csp=selectPage.headers.get("content-security-policy")!;
assert(csp.includes("form-action 'self' https://synthetic-client.example.invalid;"));assert(!csp.includes("other-client.example.invalid")&&!csp.includes("unsafe-inline")&&!csp.includes("unsafe-eval"));
const sheet=selectHtml.match(/<style>([\s\S]*?)<\/style>/)?.[1];assert(sheet);assert(csp.includes("sha256-"+createHash("sha256").update(sheet).digest("base64")));
for(const tag of ["<script","<img","<link","<iframe"])assert(!selectHtml.includes(tag));
function hidden(html:string,name:string){const match=html.match(new RegExp('name="'+name+'" value="([A-Za-z0-9_.-]+)"'));assert(match);return match[1];}
const envelope=hidden(selectHtml,"selection");assert.equal(receipts.size,0);
const invalidProject=await http(browserPost("/oauth/select-project",{selection:envelope,decision:"continue",project:"43"}));assert.equal(invalidProject.status,403);secure(invalidProject);
const reviewPage=await http(browserPost("/oauth/select-project",{selection:envelope,decision:"continue",project:"42"}));assert.equal(reviewPage.status,200);secure(reviewPage,true);
const reviewHtml=await reviewPage.text();assert(reviewHtml.includes("Allow access"));assert(reviewHtml.includes("Synthetic private project"));assert(!reviewHtml.includes(params.get("state")!));const intent=hidden(reviewHtml,"intent");
const terminal=await http(browserPost("/oauth/consent",{intent,decision:"approve"}));secure(terminal);assert.equal(terminal.status,303);assert.equal(await terminal.text(),"");
const terminalLocation=new URL(terminal.headers.get("location")!);assert.equal(terminalLocation.searchParams.get("tenant"),"a b");assert.deepEqual(terminalLocation.searchParams.getAll("x"),["one","two"]);assert.equal(terminalLocation.searchParams.get("state"),params.get("state"));
assert(wb.isApprovedCallback(terminalLocation.href));terminalLocation.searchParams.append("x","extra");assert(!wb.isApprovedCallback(terminalLocation.href));terminalLocation.searchParams.delete("x");assert(!wb.isApprovedCallback(terminalLocation.href));
const httpCode=new URL(terminal.headers.get("location")!).searchParams.get("code")!;
const httpTokenPost=()=>new Request(origin+"/oauth/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",client_id:clientId,code:httpCode,redirect_uri:redirect,code_verifier:verifier,resource:origin+"/api/mcp"})});
const tokenResponse=await http(httpTokenPost());assert.equal(tokenResponse.status,200);secure(tokenResponse);const httpToken=(await tokenResponse.json()).access_token;
const req=rpc("tools/list");const h=new Headers(req.headers);h.set("authorization","Bearer "+httpToken);
const httpTools=await http(new Request(req.url,{method:"POST",headers:h,body:await req.text()}));secure(httpTools);assert.equal(httpTools.status,200);assert.deepEqual((await json(httpTools)).result.tools.map((x:{name:string})=>x.name),["get_verse_original","search_passages","create_commentary_draft"]);
assert.equal((await http(browserPost("/oauth/consent",{intent,decision:"approve"}))).status,403);
assert.equal((await http(httpTokenPost())).status,400);
const missingAuth=await http(new Request(origin+"/api/mcp",{method:"POST"}));secure(missingAuth);assert.equal(missingAuth.status,401);assert(missingAuth.headers.get("www-authenticate")?.includes("/.well-known/oauth-protected-resource/api/mcp"));
assert(!sqls.some(x=>x.includes(httpCode)||x.includes(httpToken)||x.includes(params.get("state")!)));
// The HTTP layer never copies arbitrary inner headers or a redirect from
// the protocol endpoint; even a future adapter mistake is contained.
const unsafeResource=createMcpHttpBoundary({...wb,resource:async()=>new Response('{"ok":true}',{headers:{"content-type":"application/json","set-cookie":"bad=1","access-control-allow-origin":"*","location":"https://evil.example.invalid","x-trace":"private","mcp-session-id":"private"}})},async()=>{throw Error("resource touched auth");});
const stripped=await unsafeResource(new Request(origin+"/api/mcp",{method:"POST"}));secure(stripped);assert.equal(stripped.status,200);
for(const name of ["location","x-trace","mcp-session-id"])assert(!stripped.headers.has(name));assert.deepEqual(await stripped.json(),{ok:true});
const unsafeToken=createMcpHttpBoundary({...wb,token:async()=>new Response(null,{status:307,headers:{location:"https://evil.example.invalid"}})},async()=>{throw Error("token touched auth");});
const refusedRedirect=await unsafeToken(new Request(origin+"/oauth/token",{method:"POST"}));secure(refusedRedirect);assert.equal(refusedRedirect.status,502);assert(!refusedRedirect.headers.has("location"));
const wrongCallback=createMcpHttpBoundary({...wb,decide:async()=>new Response(null,{status:303,headers:{location:"https://evil.example.invalid/?state=secret&iss=https%3A%2F%2Fwww.drashx.com%2Foauth&error=access_denied"}})},async()=>app);
const rejectedCallback=await wrongCallback(browserPost("/oauth/consent",{intent,decision:"deny"}));secure(rejectedCallback);assert.equal(rejectedCallback.status,403);assert(!rejectedCallback.headers.has("location"));
const wrongStyleOrigin=createMcpHttpBoundary({...wb,beginAuthorization:async()=>({...selected,callbackOrigin:"https://bad.example;script-src"})},async()=>app);
const refusedStyle=await wrongStyleOrigin(browserGet());secure(refusedStyle);assert.equal(refusedStyle.status,403);assert(!refusedStyle.headers.get("content-security-policy")!.includes("bad.example"));
console.log("Unmounted exact HTTP boundary PASS: pinned discovery, safe signed-out restart, no-store and hash-only CSP, explicit selection/consent 303, preserved registered query, PKCE, actual SDK and refusal gates.");
console.log("Unmounted composed MCP runtime PASS: off by default, exact reviewed registry, actor/session consent → PKCE token → real SDK scope/public source/private draft, duplicate/revoked receipt denial and no raw tokens in SQL.");
