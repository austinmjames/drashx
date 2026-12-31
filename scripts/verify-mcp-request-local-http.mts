import assert from "node:assert/strict";
import {createHash,randomBytes} from "node:crypto";
import {createMcpRequestLocalRegistry} from "../lib/mcp-cimd-request-registry";
import {createMcpRequestLocalHttpBoundary} from "../lib/mcp-request-local-http";
import {selectedMcpCallbackGuard} from "../lib/mcp-selected-callback";
import {validatePinnedMcpCimd,type McpCimdPolicy} from "../lib/mcp-cimd-contract";
import {mcpPkceChallenge,mintMcpAuthorizationCode,type McpAuthorizationIntent} from "../lib/mcp-oauth-contract";
import type {McpAppClient} from "../lib/mcp-app-session-adapter";
import type {McpConsentClaims} from "../lib/mcp-consent-intent";

const origin="https://www.drashx.com",issuer=origin+"/oauth",resource=origin+"/api/mcp",now=1700000000000,key=randomBytes(32);
const a:McpCimdPolicy={internalId:"00000000-0000-4000-8000-000000000001",documentUrl:"https://a.example.invalid/client.json",reviewedName:"Synthetic A",redirectUris:["https://a.example.invalid/cb?fix=one%20two&same=x&same=y","https://a.example.invalid/other"],scopes:["scripture:read","draft:commentary"]};
const b:McpCimdPolicy={internalId:"00000000-0000-4000-8000-000000000002",documentUrl:"https://b.example.invalid/client.json",reviewedName:"Synthetic B",redirectUris:["https://b.example.invalid/return?on=yes"],scopes:["scripture:read"]};
const policies=[a,b],records=policies.map(policy=>({policy,bytes:Buffer.from(JSON.stringify({client_id:policy.documentUrl,client_name:policy.reviewedName,redirect_uris:policy.redirectUris,grant_types:["authorization_code","refresh_token"]}))}));
let apps=0,fetches=0,allowed=true,signed=true;const receipts=new Map<string,McpConsentClaims>();
const registry=createMcpRequestLocalRegistry([],records.map(({policy,bytes})=>({policy,documentHash:"sha256:"+createHash("sha256").update(bytes).digest("hex")})),async(p,id)=>{
 fetches++;const r=records.find(x=>x.policy.documentUrl===id)!;assert(r);
 // Delay A so two requests overlap without sharing callback state.
 if(id===a.documentUrl)await new Promise(r=>setTimeout(r,8));
 return validatePinnedMcpCimd(p,id,{requestedUrl:id,responseUrl:id,status:200,contentType:"application/json",fetchedAt:now,bytes:r.bytes,cacheControl:"max-age=60",ageSeconds:0},now);
})!;
const session={actorId:"00000000-0000-4000-8000-000000000003",sessionId:"00000000-0000-4000-8000-000000000004"};
const config={registry,createAppClient:async()=>{apps++;return {} as McpAppClient;},now:()=>now,
 consentDeps:(_app:McpAppClient)=>({clients:[],key,currentSession:async()=>signed?session:null,reserve:async()=>allowed,
 register:async(hash:string,claims:McpConsentClaims)=>{if(receipts.has(hash))return false;receipts.set(hash,claims);return true;},
 complete:async(hash:string,_code:string)=>receipts.delete(hash),deny:async(hash:string)=>receipts.delete(hash),
 listProjects:async()=>({items:[{id:42,title:"Fixture only"}],nextId:null}),readProject:async(id:number)=>id===42?{id,title:"Fixture only"}:null}),
 tokenDeps:{clients:[],reserve:async()=>allowed,exchange:async()=>({status:"invalid_grant"}),rotate:async()=>({status:"invalid_grant"})},
 resource:async()=>new Response(null,{status:401})};
const source={...config,enabled:true};
const handle=createMcpRequestLocalHttpBoundary(source),disabled=createMcpRequestLocalHttpBoundary(config);
// A mutable fixture config cannot change a selected identity or enable gate after construction.
source.enabled=false;source.createAppClient=async()=>{throw Error("replacement must never be used");};
const query=(p:McpCimdPolicy,scope="scripture:read",patch:Record<string,string>={})=>new URLSearchParams({response_type:"code",client_id:p.documentUrl,redirect_uri:p.redirectUris[0],state:"state-"+p.reviewedName,code_challenge:mcpPkceChallenge("a".repeat(64))!,code_challenge_method:"S256",scope,resource,...patch});
const get=(q:URLSearchParams,cookie=true)=>new Request(origin+"/oauth/authorize?"+q.toString(),{headers:cookie?{cookie:"fixture=synthetic"}:{}});
const post=(path:string,p:Record<string,string>,headers:Record<string,string>={origin,cookie:"fixture=synthetic"})=>new Request(origin+path,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",...headers},body:new URLSearchParams(p)});
const hidden=(html:string,name:string)=>{const token=html.match(new RegExp('name="'+name+'" value="([A-Za-z0-9_.-]+)"'))?.[1];assert(token);return token;};
assert.equal((await disabled(get(query(a)))).status,404);assert.equal(apps,0);assert.equal(fetches,0);
const metadata=await handle(new Request(origin+"/.well-known/oauth-authorization-server/oauth"));assert.equal(metadata.status,200);assert(!("client_id_metadata_document_supported" in await metadata.json()));assert.equal(fetches,0);
assert.equal((await handle(get(query(a),false))).status,401);assert.equal(apps,0);assert.equal(fetches,0);
assert.equal((await handle(get(query(a,"scripture:read",{client_id:a.internalId})))).status,400);assert.equal(apps,0);assert.equal(fetches,0);
assert.equal((await handle(get(query(a,"scripture:read",{redirect_uri:b.redirectUris[0]})))).status,400);assert.equal(fetches,0);
signed=false;assert.equal((await handle(get(query(a)))).status,403);assert.equal(fetches,0);signed=true;
allowed=false;assert.equal((await handle(get(query(a)))).status,403);assert.equal(fetches,0);allowed=true;
const [pa,pb]=await Promise.all([handle(get(query(a))),handle(get(query(b)))]);assert.equal(pa.status,200);assert.equal(pb.status,200);assert.equal(fetches,2);
const ca=pa.headers.get("content-security-policy")!,cb=pb.headers.get("content-security-policy")!;
assert(ca.includes("form-action 'self' https://a.example.invalid;")&&!ca.includes("https://b.example.invalid"));
assert(cb.includes("form-action 'self' https://b.example.invalid;")&&!cb.includes("https://a.example.invalid"));
assert.equal(pa.headers.get("referrer-policy"),"strict-origin");assert.equal(pb.headers.get("cache-control"),"private, no-store, max-age=0");
const ta=hidden(await pa.text(),"intent"),tb=hidden(await pb.text(),"intent");assert.notEqual(ta,tb);
const decide=(token:string,decision="approve")=>post("/oauth/consent",{intent:token,decision});
const previous=fetches;
assert.equal((await handle(post("/oauth/consent",{intent:ta,decision:"approve"},{origin:"https://other.example.invalid",cookie:"fixture=synthetic"}))).status,403);
assert.equal((await handle(decide(ta.slice(0,-1)+(ta.endsWith("A")?"B":"A")))).status,403);
assert.equal(fetches,previous);
const [ra,rb]=await Promise.all([handle(decide(ta)),handle(decide(tb,"deny"))]);assert.equal(ra.status,303);assert.equal(rb.status,303);
const targetA=new URL(ra.headers.get("location")!),targetB=new URL(rb.headers.get("location")!);
assert.equal(targetA.origin,"https://a.example.invalid");assert.equal(targetA.pathname,"/cb");assert.equal(targetA.searchParams.get("state"),"state-Synthetic A");assert.deepEqual(targetA.searchParams.getAll("same"),["x","y"]);assert.equal(targetA.searchParams.get("fix"),"one two");assert(targetA.searchParams.get("code"));assert.equal(targetA.searchParams.get("iss"),issuer);
assert.equal(targetB.origin,"https://b.example.invalid");assert.equal(targetB.searchParams.get("error"),"access_denied");assert.equal(targetB.searchParams.get("state"),"state-Synthetic B");assert(!targetB.searchParams.has("code"));
for(const r of [ra,rb]){assert.equal(r.body,null);assert.equal(r.headers.get("referrer-policy"),"no-referrer");assert.equal(r.headers.get("set-cookie"),null);assert(r.headers.get("content-security-policy")?.includes("form-action 'none'"));}
assert.equal((await handle(decide(ta))).status,403); // DB receipt replay refusal
const s=await handle(get(query(a,"scripture:read draft:commentary")));assert.equal(s.status,200);
const selected=hidden(await s.text(),"selection");const r=await handle(post("/oauth/select-project",{selection:selected,decision:"continue",project:"42"}));assert.equal(r.status,200);assert(r.headers.get("content-security-policy")?.includes("form-action 'self' https://a.example.invalid;"));assert.equal((await handle(decide(hidden(await r.text(),"intent")))).status,303);
const intent:McpAuthorizationIntent={clientId:a.internalId,externalClientId:a.documentUrl,documentHash:"sha256:"+"a".repeat(64),redirectUri:a.redirectUris[0],state:"test",challenge:mcpPkceChallenge("a".repeat(64))!,resource,scopes:["scripture:read"]};
const guard=selectedMcpCallbackGuard(intent,issuer)!;const expected=new URL(intent.redirectUri);expected.searchParams.set("code",mintMcpAuthorizationCode().token);expected.searchParams.set("state","test");expected.searchParams.set("iss",issuer);assert(guard.approved(expected.href));
const changed=(mutate:(u:URL)=>void)=>{const u=new URL(expected);mutate(u);return u.href;};
for(const location of [changed(u=>u.pathname="/other"),changed(u=>u.hostname="b.example.invalid"),changed(u=>u.searchParams.set("state","other")),changed(u=>u.searchParams.append("same","extra")),changed(u=>u.searchParams.set("iss","https://wrong.example.invalid/oauth")),changed(u=>u.searchParams.set("error_description","injected")),changed(u=>u.searchParams.set("code","wrong")),changed(u=>u.searchParams.append("state","test")),changed(u=>u.searchParams.append("iss",issuer)),changed(u=>u.searchParams.append("error","access_denied")),changed(u=>u.hash="fragment"),changed(u=>{const entries=[...u.searchParams];u.search="";for(const [key,value] of entries.reverse())u.searchParams.append(key,value)})])assert(!guard.approved(location));
console.log("Unmounted request-local HTTP composition PASS: concurrent distinct selected callback guards, exact original query/state/issuer, scoped CSP, signed-out/forged/alias/budget no resolver, one-use receipt, no mounted provider or metadata advertisement.");
