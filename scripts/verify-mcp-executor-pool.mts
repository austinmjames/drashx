import assert from "node:assert/strict";
import {createMcpExecutorPool} from "../lib/mcp-executor-pool.mjs";
import type {McpExecutorConnectionOptions} from "../lib/mcp-runtime-configuration";
const options:McpExecutorConnectionOptions={host:"synthetic.example.invalid",port:6543,database:"postgres",user:"drashx_mcp_login_test",password:"not-a-real-credential-1234",
 ssl:{rejectUnauthorized:true},connectionTimeoutMillis:2500,query_timeout:7000,max:2,idleTimeoutMillis:10000};
let constructs=0,connects=0,closes=0,fail=false,last:Record<string,unknown>|undefined;
const released:boolean[]=[],queries:unknown[]=[];
class FakePool{
 constructor(config:Record<string,unknown>){constructs++;last=config;}
 on(event:string,_fn:()=>void){assert.equal(event,"error");}
 async connect(){connects++;if(fail)throw new Error("sensitive fake driver details");return {query:async(sql:string,values:unknown)=>{queries.push([sql,values]);return {rows:[{value:true}]}},release:(destroy:boolean)=>released.push(destroy)}}
 async end(){closes++;}
}
const lazy=createMcpExecutorPool(FakePool);assert.equal(constructs,0);
const first=await lazy.connect(options);assert.equal(constructs,1);assert.equal(connects,1);
assert.deepEqual(last?.ssl,{rejectUnauthorized:true});assert.equal(last?.max,2);assert(!Object.hasOwn(last!,"connectionString"));assert(!Object.hasOwn(last!,"options"));
await first.query("select public.mcp_oauth_attempt($1::text)",["token"]);first.release(true);assert.deepEqual(queries,[["select public.mcp_oauth_attempt($1::text)",["token"]]]);assert.deepEqual(released,[true]);
const second=await lazy.connect(options);second.release(false);assert.equal(constructs,1);assert.equal(connects,2);
await assert.rejects(()=>lazy.connect({...options,host:"changed.example.invalid"}),/unavailable/);assert.equal(connects,2);
fail=true;await assert.rejects(()=>lazy.connect(options),e=>e instanceof Error&&e.message==="MCP executor connection unavailable");fail=false;
await lazy.close();assert.equal(closes,1);
await assert.rejects(()=>lazy.connect({...options}),/unavailable/);assert.equal(constructs,1);
const unsafe=createMcpExecutorPool(FakePool);await assert.rejects(()=>unsafe.connect({...options,ssl:{rejectUnauthorized:false}} as unknown as McpExecutorConnectionOptions),/unavailable/);assert.equal(constructs,1);
console.log("Unmounted lazy pg pool driver PASS: validated TLS fields only, process-pinned target, connection reuse/cleanup, no URI overrides or raw driver errors.");
