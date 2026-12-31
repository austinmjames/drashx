import assert from "node:assert/strict";
import {createHash,randomBytes} from "node:crypto";
import {resolvePinnedMcpCimd} from "../lib/mcp-cimd-transport";
import {createMcpRequestLocalRegistry} from "../lib/mcp-cimd-request-registry";
import {validatePinnedMcpCimd,type McpCimdPolicy,type McpCimdSnapshot,type McpCimdResult} from "../lib/mcp-cimd-contract";
import {beginMcpAuthorization,handleMcpProjectSelection} from "../lib/mcp-project-selection";
import {handleMcpConsentDecision,prepareMcpConsentReview} from "../lib/mcp-consent-handler";
import {handleMcpTokenRequest,type TokenExchange,type TokenRotation,mcpAuthorizationServerMetadata} from "../lib/mcp-token-handler";
import {mintMcpAuthorizationCode,mintMcpRefreshToken,mcpPkceChallenge,type RegisteredMcpClient} from "../lib/mcp-oauth-contract";
import type {ConsentSession,McpConsentClaims} from "../lib/mcp-consent-intent";

const t0=1700000000000,origin="https://www.drashx.com",resource=origin+"/api/mcp",doc="https://reviewed.example.invalid/client.json",uri="https://reviewed.example.invalid/cb";
const id="00000000-0000-4000-8000-000000000001",staticId="00000000-0000-4000-8000-000000000002";
const staticClient:RegisteredMcpClient={id:staticId,displayName:"Static fixture",redirectUris:["https://static.example.invalid/callback"],scopes:["scripture:read"]};
const policy:McpCimdPolicy={internalId:id,documentUrl:doc,reviewedName:"Synthetic Research",redirectUris:[uri],scopes:["scripture:read","draft:commentary"]};
const bytes=Buffer.from(JSON.stringify({client_id:doc,client_name:policy.reviewedName,redirect_uris:[uri],grant_types:["authorization_code","refresh_token"]}));
const digest="sha256:"+createHash("sha256").update(bytes).digest("hex");
let mutableInput:URLSearchParams|undefined;
let now=t0,calls=0,mode="good",reserved=true,loggedIn=true,replaced=false,registered=0,completed=0,denied=0,projectReads=0;
const session:ConsentSession={actorId:"00000000-0000-4000-8000-000000000003",sessionId:"00000000-0000-4000-8000-000000000004"},key=randomBytes(32);
const transport=async(policies:readonly McpCimdPolicy[],selected:string):Promise<McpCimdResult>=>{
 calls++;assert.equal(selected,doc);assert.equal(policies.length,1);
 if(mode==="unavailable")return {status:"unavailable"};
 const snapshot:McpCimdSnapshot={requestedUrl:doc,responseUrl:doc,status:200,contentType:"application/json",bytes:mode==="changed"?Buffer.concat([bytes,Buffer.from(" ")]):bytes,fetchedAt:mode==="cached"?now-1:now,cacheControl:mode==="no-store"?"no-store":"max-age=60",ageSeconds:0};
 const result=validatePinnedMcpCimd(policies,doc,snapshot,now);
 if(mode==="expire")now+=60_000;
 if(mode==="replace-session")replaced=true;
 if(mode==="mutate-input")mutableInput?.set("scope","scripture:read");
 return result;
};
const registry=createMcpRequestLocalRegistry([staticClient],[{policy,documentHash:digest}],transport)!;assert(registry);
assert.equal(createMcpRequestLocalRegistry([{...staticClient,id}],[{policy,documentHash:digest}],transport),null);
assert.equal(createMcpRequestLocalRegistry([staticClient],[{policy,documentHash:"wrong"}],transport),null);
const deps={clients:[staticClient],requestRegistry:registry,key,origin,issuer:origin+"/oauth",now:()=>now,reserve:async()=>reserved,
 currentSession:async()=>loggedIn?replaced?{...session,sessionId:staticId}:session:null,
 register:async(_hash:string,claims:McpConsentClaims)=>{registered++;assert.equal(claims.request.externalClientId,doc);assert.equal(claims.request.clientId,id);assert.equal(claims.request.documentHash,digest);return true;},
 complete:async()=>{completed++;return true;},deny:async()=>{denied++;return true;},
 listProjects:async()=>({items:[{id:42,title:"Fixture only"}],nextId:null}),readProject:async(project:number)=>{projectReads++;return project===42?{id:42,title:"Fixture only"}:null;}};
const query=(patch:Record<string,string>={})=>new URLSearchParams({response_type:"code",client_id:doc,redirect_uri:uri,state:"test-state",code_challenge:mcpPkceChallenge("a".repeat(64))!,code_challenge_method:"S256",scope:"scripture:read draft:commentary",resource,...patch});
const post=(path:string,p:Record<string,string>,headers:Record<string,string>={origin})=>new Request(origin+path,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",...headers},body:new URLSearchParams(p)});
const noFetch=async<T,>(fn:()=>Promise<T>)=>{const before:number=calls;const r=await fn();assert.equal(calls,before,"preflight rejection must not resolve metadata");return r;};
reserved=false;assert.equal(await noFetch(()=>beginMcpAuthorization(query(),deps)),null);reserved=true;
loggedIn=false;assert.equal(await noFetch(()=>beginMcpAuthorization(query(),deps)),null);loggedIn=true;
for(const patch of [{client_id:id},{client_id:"https://other.example.invalid/client.json"},{redirect_uri:"https://evil.example.invalid/cb"},{scope:"draft:translation"},{code_challenge:"bad"},{resource:"https://evil.example.invalid/mcp"}] as Record<string,string>[]){
 assert.equal(await noFetch(()=>beginMcpAuthorization(query(patch),deps)),null);
}
assert.equal(registry.preflightAuthorization(query(),now),true);assert.equal(calls,0);
const one=await registry.authorization(query(),()=>now);assert.deepEqual(one?.clients.map(c=>c.id),[id]);calls=0;
for(const m of ["unavailable","changed","cached","no-store","expire","replace-session"]){
 mode=m;now=t0;replaced=false;const before:number=calls;assert.equal(await beginMcpAuthorization(query(),deps),null);assert.equal(calls,before+1);assert.equal(registered,0);
}
mode="mutate-input";now=t0;replaced=false;mutableInput=query();
let before:number=calls;const selection=await beginMcpAuthorization(mutableInput,deps);assert(selection?.kind==="selection");assert.equal(calls,before+1);assert.equal(registered,0);assert.deepEqual(selection.scopes,["scripture:read","draft:commentary"]);assert.equal(mutableInput.get("scope"),"scripture:read");mode="good";
const select=(token:string,project="42")=>post("/oauth/select-project",{selection:token,decision:"continue",project});
const corrupt=(s:string)=>s.slice(0,-1)+(s.endsWith("A")?"B":"A");
assert.equal((await noFetch(()=>handleMcpProjectSelection(select(corrupt(selection.token)),deps)) as Response).status,403);
assert.equal((await noFetch(()=>handleMcpProjectSelection(select(selection.token,"0"),deps)) as Response).status,400);
loggedIn=false;assert.equal((await noFetch(()=>handleMcpProjectSelection(select(selection.token),deps)) as Response).status,403);loggedIn=true;
replaced=true;assert.equal((await noFetch(()=>handleMcpProjectSelection(select(selection.token),deps)) as Response).status,403);replaced=false;
now=t0+60_000;assert.equal((await noFetch(()=>handleMcpProjectSelection(select(selection.token),deps)) as Response).status,403);now=t0;
mode="replace-session";before=calls;assert.equal((await handleMcpProjectSelection(select(selection.token),deps) as Response).status,403);assert.equal(calls,before+1);assert.equal(projectReads,0);replaced=false;
mode="changed";before=calls;assert.equal((await handleMcpProjectSelection(select(selection.token),deps) as Response).status,403);assert.equal(calls,before+1);assert.equal(projectReads,0);
mode="good";before=calls;const review=await handleMcpProjectSelection(select(selection.token),deps);assert(!(review instanceof Response)&&review.kind==="review");assert.equal(calls,before+1);assert.equal(registered,1);assert.equal(projectReads,1);
const consent=(token:string)=>post("/oauth/consent",{intent:token,decision:"approve"});
assert.equal((await noFetch(()=>handleMcpConsentDecision(consent(selection.token),deps))).status,403);
assert.equal((await noFetch(()=>handleMcpConsentDecision(consent(corrupt(review.review.token)),deps))).status,403);
reserved=false;assert.equal((await noFetch(()=>handleMcpConsentDecision(consent(review.review.token),deps))).status,429);reserved=true;
mode="replace-session";before=calls;assert.equal((await handleMcpConsentDecision(consent(review.review.token),deps)).status,403);assert.equal(calls,before+1);assert.equal(completed,0);replaced=false;
mode="unavailable";before=calls;assert.equal((await handleMcpConsentDecision(consent(review.review.token),deps)).status,403);assert.equal(calls,before+1);assert.equal(completed,0);
mode="good";before=calls;const approved=await handleMcpConsentDecision(consent(review.review.token),deps);assert.equal(approved.status,303);assert.equal(calls,before+1);assert.equal(completed,1);assert(approved.headers.get("location")?.startsWith(uri+"?code="));
before=calls;const readReview=await prepareMcpConsentReview(query({scope:"scripture:read"}),null,deps);assert(readReview);assert.equal(calls,before+1);assert.equal(registered,2);
let exchanged:TokenExchange|undefined,rotated:TokenRotation|undefined;
const td={origin,clients:[staticClient],requestRegistry:registry,now:()=>now,reserve:async()=>reserved,exchange:async(x:TokenExchange)=>{exchanged=x;return {status:"issued",expiresIn:899,scope:"scripture:read"}},rotate:async(x:TokenRotation)=>{rotated=x;return {status:"issued",expiresIn:899,scope:"scripture:read"}}};
const code={grant_type:"authorization_code",client_id:doc,code:mintMcpAuthorizationCode().token,redirect_uri:uri,code_verifier:"a".repeat(64),resource};
for(const patch of [{client_id:id},{client_id:"https://malicious.example.invalid/metadata"},{redirect_uri:"https://evil.example.invalid/cb"},{code_verifier:"bad"},{code:"bad"},{resource:"https://wrong.example.invalid/mcp"}] as Record<string,string>[])assert.notEqual((await noFetch(()=>handleMcpTokenRequest(post("/oauth/token",{...code,...patch}),td)) as Response).status,200);
mode="cached";before=calls;assert.equal((await handleMcpTokenRequest(post("/oauth/token",code),td)).status,401);assert.equal(calls,before+1);assert.equal(exchanged,undefined);
mode="good";before=calls;assert.equal((await handleMcpTokenRequest(post("/oauth/token",code),td)).status,200);assert.equal(calls,before+1);assert.equal(exchanged!.clientId,id);assert.equal(exchanged!.documentHash,digest);
const refresh={grant_type:"refresh_token",client_id:doc,refresh_token:mintMcpRefreshToken().token,resource};
before=calls;assert.equal((await handleMcpTokenRequest(post("/oauth/token",refresh),td)).status,200);assert.equal(calls,before+1);assert.equal(rotated!.externalClientId,doc);
assert.equal((await noFetch(()=>handleMcpTokenRequest(post("/oauth/token",{...code,client_id:staticId,redirect_uri:staticClient.redirectUris[0]}),td))).status,200);
// Compose with the real pinning adapter but use only synthetic DNS/HTTPS
// dependencies. Invalid inputs must not reach even the lookup callback.
let dns=0,http=0,privateAnswer=false;
const pinned=createMcpRequestLocalRegistry([staticClient],[{policy,documentHash:digest}],(policies,external)=>resolvePinnedMcpCimd(policies,external,{
 now:()=>now,
 lookup:async host=>{dns++;assert.equal(host,"reviewed.example.invalid");return [{address:privateAnswer?"127.0.0.1":"8.8.8.8",family:4}];},
 request:async target=>{http++;assert.equal(target.url,doc);assert.equal(target.hostname,"reviewed.example.invalid");assert.equal(target.address,"8.8.8.8");
 return {requestedUrl:doc,responseUrl:doc,status:200,contentType:"application/json",bytes,fetchedAt:now,cacheControl:"max-age=60",ageSeconds:0};}
}))!;
assert.equal(await beginMcpAuthorization(query({redirect_uri:"https://evil.example.invalid/cb"}),{...deps,requestRegistry:pinned}),null);assert.equal(dns,0);
privateAnswer=true;assert.equal(await beginMcpAuthorization(query(),{...deps,requestRegistry:pinned}),null);assert.equal(dns,1);assert.equal(http,0);
privateAnswer=false;assert.equal((await beginMcpAuthorization(query(),{...deps,requestRegistry:pinned}))?.kind,"selection");assert.equal(dns,2);assert.equal(http,1);
assert(!("client_id_metadata_document_supported" in mcpAuthorizationServerMetadata(origin)!));
console.log("Request-local synthetic CIMD resolver PASS: budget/session/MAC and exact policy preflight before transport, one fresh reviewed fetch per valid request, no expired/cached/failure/alias fallback, current session recheck, token/receipt identity and static isolation.");
