import assert from "node:assert/strict";
import {verifiedMcpAppSession,createMcpAppConsentAdapter,type McpAppClient} from "../lib/mcp-app-session-adapter";
const provider="https://test-synthetic.supabase.co",actorId="00000000-0000-4000-8000-000000000001",sessionId="00000000-0000-4000-8000-000000000002",grantId="00000000-0000-4000-8000-000000000003";
const now=1700000000000,sec=now/1000;
const original={sub:actorId,session_id:sessionId,role:"authenticated",is_anonymous:false,iss:provider+"/auth/v1",aud:"authenticated",iat:sec-60,exp:sec+300};
let user:unknown={id:actorId,is_anonymous:false,email_confirmed_at:"2023-01-01T00:00:00Z"};
let claims:unknown={...original},userError:unknown=null,claimsError:unknown=null,rpcError:unknown=null,rpcData:unknown=grantId;
const calls:{operation:string;parameters:Record<string,unknown>}[]=[];
const client:McpAppClient={
 auth:{getUser:async()=>({data:{user},error:userError}),getClaims:async()=>({data:{claims},error:claimsError})},
 rpc:async(operation,parameters)=>{calls.push({operation,parameters});return {data:rpcData,error:rpcError}},
};
const hash=(n:number)=>"sha256:"+n.toString(16).padStart(64,"0");
assert.deepEqual(await verifiedMcpAppSession(client,provider,now),{actorId,sessionId});
assert.equal(await verifiedMcpAppSession(client,"http://test-synthetic.supabase.co",now),null);
assert.equal(await verifiedMcpAppSession(client,provider+"/",now),null);
assert.equal(await verifiedMcpAppSession(client,"https://other.example.invalid",now),null);
for(const c of [{sub:grantId},{session_id:null},{role:"service_role"},{is_anonymous:true},{is_anonymous:undefined},{iss:"https://evil.example.invalid/auth/v1"},{aud:"other"},{aud:["authenticated","other"]},{exp:sec},{iat:sec+10},{nbf:sec+1}]){
 claims={...original,...c};assert.equal(await verifiedMcpAppSession(client,provider,now),null,JSON.stringify(c));
}
claims={...original};claimsError=new Error("unsafe metadata");assert.equal(await verifiedMcpAppSession(client,provider,now),null);claimsError=null;
userError=new Error("unsafe user");assert.equal(await verifiedMcpAppSession(client,provider,now),null);userError=null;
user={id:actorId,is_anonymous:true,email_confirmed_at:"2023-01-01T00:00:00Z"};assert.equal(await verifiedMcpAppSession(client,provider,now),null);
user={id:actorId,is_anonymous:false,email_confirmed_at:null};assert.equal(await verifiedMcpAppSession(client,provider,now),null);
user={id:actorId,is_anonymous:false,email_confirmed_at:"2023-01-01T00:00:00Z"};
let adapter=createMcpAppConsentAdapter(client,provider,()=>now);
assert.equal(await adapter.complete(hash(1),hash(2)),false);assert.equal(calls.length,0);
assert.deepEqual(await adapter.currentSession(),{actorId,sessionId});claims={...original,session_id:grantId};
assert.equal(await adapter.complete(hash(1),hash(2)),false);assert.equal(calls.length,0);
claims={...original};assert(await adapter.currentSession());
const [one,two]=await Promise.all([adapter.complete(hash(1),hash(2)),adapter.complete(hash(1),hash(3))]);assert.deepEqual([one,two].sort(),[false,true]);assert.equal(calls.length,1);
assert.deepEqual(calls[0],{operation:"mcp_complete_consent_intent",parameters:{p_hash:hash(1),p_code_hash:hash(2),p_confirmed:true}});
rpcData=true;await adapter.currentSession();assert.equal(await adapter.deny(hash(3)),true);
assert.deepEqual(calls[1],{operation:"mcp_deny_consent_intent",parameters:{p_hash:hash(3)}});
await adapter.currentSession();rpcError=new Error("private DB error");assert.equal(await adapter.deny(hash(4)),false);rpcError=null;
await adapter.currentSession();rpcData={id:grantId};assert.equal(await adapter.complete(hash(5),hash(6)),false);
const scopes=["scripture:read","draft:commentary"] as const;
const before=calls.length;
assert.equal(await adapter.listProjects(scopes),null);
assert(await adapter.currentSession());assert.equal(await adapter.listProjects(["scripture:read"]),null);
assert.equal(calls.length,before);
rpcData={items:[{id:1,title:"First"},{id:2,title:"Second"}],nextId:2};
assert(await adapter.currentSession());assert.deepEqual(await adapter.listProjects(scopes,null,2),rpcData);
assert.deepEqual(calls.at(-1),{operation:"mcp_my_consent_projects",parameters:{p_commentary:true,p_translation:false,p_after:null,p_limit:2}});
for(const bad of [
 {items:[{id:1,title:"First",privateNote:"hidden"}],nextId:null},
 {items:[{id:2,title:"Second"},{id:1,title:"First"}],nextId:null},
 {items:[{id:1,title:"First"}],nextId:1},
 {items:[{id:1,title:"Bad\u202e"}],nextId:null},
 {items:[],nextId:null,privateNote:"hidden"},
]){
 rpcData=bad;assert(await adapter.currentSession());assert.equal(await adapter.listProjects(scopes,null,2),null);
}
rpcData={id:42,title:"Hebrew עברית"};
assert(await adapter.currentSession());assert.deepEqual(await adapter.readProject(42,scopes),rpcData);
assert.deepEqual(calls.at(-1),{operation:"mcp_my_consent_project",parameters:{p_commentary:true,p_translation:false,p_project:42}});
assert(await adapter.currentSession());assert.equal(await adapter.readProject(43,scopes),null);
assert(await adapter.currentSession());claims={...original,session_id:grantId};
assert.equal(await adapter.readProject(42,scopes),null);claims={...original};
console.log("MCP verified app session and authenticated consent bridge PASS: verified identity/claims, exact live session binding, fixed RPC mapping, no bearer/key forwarding or unsafe result.");
