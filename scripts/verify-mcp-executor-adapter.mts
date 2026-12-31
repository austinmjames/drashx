import assert from "node:assert/strict";
import { createMcpExecutorAdapter, MCP_EXECUTOR_ROLE_CHECK_SQL, type McpExecutorConnection } from "../lib/mcp-executor-adapter";
import { mintMcpConsentIntent } from "../lib/mcp-consent-intent";
import { mcpPkceChallenge } from "../lib/mcp-oauth-contract";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
const login="drashx_mcp_login_approved",actorId="00000000-0000-4000-8000-000000000001",sessionId="00000000-0000-4000-8000-000000000002",clientId="00000000-0000-4000-8000-000000000003";
const hash=(n:number)=>"sha256:"+n.toString(16).padStart(64,"0");
let calls:{sql:string;values:readonly unknown[]}[]=[],released:boolean[]=[];
let okRole=true,failCommit=false,failOperation=false,malformedResult=false,connections=0;
const connect=async():Promise<McpExecutorConnection>=>{
 connections++;
 return {
  query:async(sql,values=[])=>{
   calls.push({sql,values});
   if(sql.includes("pg_catalog.pg_auth_members"))return {rows:[{ok:okRole}]};
   if(sql==="commit"&&failCommit)throw new Error("raw DB connection secret");
   if(sql.startsWith("select public.mcp_")){
    if(failOperation)throw new Error("raw private draft body");
    return {rows:malformedResult?[]:[{value:true}]};
   }
   return {rows:[]};
  },
  release:destroy=>released.push(!!destroy),
 };
};
assert.throws(()=>createMcpExecutorAdapter(connect,"postgres"),/unavailable/);
const adapter=createMcpExecutorAdapter(connect,login);
assert.equal(await adapter.reserve("authorize"),true);
assert.deepEqual(calls.slice(0,6).map(x=>x.sql),["begin","set local statement_timeout = '5s'","set local lock_timeout = '2s'","set local idle_in_transaction_session_timeout = '6s'","set local search_path = pg_catalog","set local role drashx_mcp_executor"]);
assert.deepEqual(calls[6].values,[login,"postgres"]);
assert.deepEqual(calls[7],{sql:"select public.mcp_oauth_attempt($1::text) as value",values:["authorize"]});
assert.equal(calls[8].sql,"commit");assert.deepEqual(released,[false]);
const registry=[{id:clientId,displayName:"Synthetic",redirectUris:["https://client.example.invalid/cb"],scopes:["scripture:read","draft:commentary"] as const}];
const request={clientId,redirectUri:registry[0].redirectUris[0],resource:"https://www.drashx.com/api/mcp",challenge:mcpPkceChallenge("a".repeat(64))!,state:"nonce-not-stored",scopes:["scripture:read","draft:commentary"] as ("scripture:read"|"draft:commentary")[]};
const intent=mintMcpConsentIntent({request,session:{actorId,sessionId},projectId:42},registry,randomBytes(32),1700000000000)!;
calls=[];assert.equal(await adapter.register(intent.intentHash,intent.claims),true);
let operation=calls.find(x=>x.sql.startsWith("select public."))!;
assert.equal(operation.values.length,15);assert.deepEqual(operation.values.slice(0,12),[intent.intentHash,actorId,sessionId,clientId,'Synthetic',request.redirectUri,request.resource,42,true,true,false,request.challenge]);
assert(!JSON.stringify(operation).includes(request.state));assert(!JSON.stringify(operation).includes(intent.token));assert(!JSON.stringify(operation).includes(intent.claims.nonce));
calls=[];await adapter.exchange({codeHash:hash(1),clientId,redirectUri:request.redirectUri,resource:request.resource,verifiedChallenge:request.challenge,accessHash:hash(2),refreshHash:hash(3)});
operation=calls.find(x=>x.sql.startsWith("select public."))!;assert(operation.sql.includes("mcp_exchange_code"));assert.deepEqual(operation.values,[hash(1),clientId,request.redirectUri,request.resource,request.challenge,hash(2),hash(3),null,null]);
calls=[];await adapter.rotate({refreshHash:hash(3),clientId,resource:request.resource,newAccessHash:hash(4),newRefreshHash:hash(5)});assert(calls.some(x=>x.sql.includes("mcp_rotate_refresh")));
calls=[];await adapter.authorizeAndReserve(hash(4));assert(calls.some(x=>x.sql.includes("mcp_rate_scope")));assert(!calls.some(x=>x.sql.includes("mcp_resource_scope")));
calls=[];const body="'; DROP TABLE auth.users; --";
await adapter.storeDraft({tokenHash:hash(4),projectId:42,requestId:clientId,kind:"commentary",sourceOsis:"Gen.1.1",sourceTextHash:hash(6),title:"Title",body});
operation=calls.find(x=>x.sql.startsWith("select public."))!;assert(operation.sql.includes("mcp_store_draft"));assert.equal(operation.values.at(-1),body);assert(!operation.sql.includes(body));
const before=connections;await assert.rejects(async()=>adapter.authorizeAndReserve("raw-token"),/unavailable/);assert.equal(connections,before);
okRole=false;calls=[];await assert.rejects(()=>adapter.reserve("token"),/unavailable/);assert(!calls.some(x=>x.sql.startsWith("select public.")));assert.equal(calls.at(-1)?.sql,"rollback");assert.equal(released.at(-1),true);
okRole=true;failCommit=true;calls=[];await assert.rejects(()=>adapter.reserve("token"),e=>e instanceof Error&&e.message==="MCP executor unavailable");assert.equal(calls.at(-1)?.sql,"rollback");assert.equal(released.at(-1),true);
failCommit=false;failOperation=true;await assert.rejects(()=>adapter.authorizeAndReserve(hash(4)),e=>e instanceof Error&&e.message==="MCP executor unavailable");assert.equal(released.at(-1),true);
failOperation=false;malformedResult=true;await assert.rejects(()=>adapter.authorizeAndReserve(hash(4)),/unavailable/);assert.equal(released.at(-1),true);
assert(!Object.hasOwn(adapter,"query"));assert(!Object.hasOwn(adapter,"resourceScope"));
const fixture=readFileSync("supabase/tests/mcp_executor_connection_role.sql","utf8");
const guards=[...fixture.matchAll(/-- BEGIN PINNED ROLE GUARD\n([\s\S]*?)\n-- END PINNED ROLE GUARD/g)].map(m=>m[1].trim());
assert.equal(guards.length,3);
for(const guard of guards)assert.equal(guard,MCP_EXECUTOR_ROLE_CHECK_SQL.replace("$1::text","'drashx_mcp_login_fixture'::text").replace("$2::text","current_database()::text").trim());
console.log("Dedicated MCP executor adapter PASS: fixed SQL/parameters, exact login and SET LOCAL ROLE guard, no arbitrary query, commit-before-response, rollback/destroy and sanitized errors.");
