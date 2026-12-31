import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {createMcpRuntimeBindings} from "../lib/mcp-runtime-bindings";
import type {McpExecutorConnection} from "../lib/mcp-executor-adapter";
import type {McpAppClient} from "../lib/mcp-app-session-adapter";
import {hashMcpOpaque,mcpPkceChallenge} from "../lib/mcp-oauth-contract";
const provider="https://fhgjpkyjwnxysijcwjwl.supabase.co",origin="https://www.drashx.com",clientId="00000000-0000-4000-8000-000000000001",actorId="00000000-0000-4000-8000-000000000002",sessionId="00000000-0000-4000-8000-000000000003",grantId="00000000-0000-4000-8000-000000000004",draftId="00000000-0000-4000-8000-000000000005";
const login="drashx_mcp_login_prod",host="aws-1-us-test-1.pooler.supabase.com",now=1700000000000;
const env={DRASHX_MCP_ENABLED:"1",VERCEL_ENV:"production",VERCEL_PROJECT_ID:"prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",NEXT_PUBLIC_SUPABASE_URL:provider,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_synthetic_fixture",DRASHX_MCP_PUBLIC_ORIGIN:origin,DRASHX_MCP_RESOURCE_URL:origin+"/api/mcp",DRASHX_MCP_EXECUTOR_LOGIN:login,DRASHX_MCP_EXECUTOR_HOST:host,DRASHX_MCP_EXECUTOR_DSN:"postgresql://"+login+".fhgjpkyjwnxysijcwjwl:synthetic-password-123@"+host+":6543/postgres?sslmode=verify-full",DRASHX_MCP_CONSENT_HMAC_KEY:randomBytes(32).toString("base64url")};
const verifier="a".repeat(64),pkce=mcpPkceChallenge(verifier)!,redirect="https://synthetic-client.example.invalid/cb";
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
console.log("Unmounted composed MCP runtime PASS: off by default, exact reviewed registry, actor/session consent → PKCE token → real SDK scope/public source/private draft, duplicate/revoked receipt denial and no raw tokens in SQL.");
