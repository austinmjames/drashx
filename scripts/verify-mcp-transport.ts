import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createDrashMcpRequestHandler,MCP_ENDPOINT,MCP_RESOURCE_METADATA,type McpGatewayDependencies} from "../lib/mcp-request-handler";
async function main(){
 // Synthetic in-memory tokens only, no actual issuance or network calls.
 const token="dxmcp_"+"A".repeat(43),other="dxmcp_"+"E".repeat(43);
 const hash=(v:string)=>"sha256:"+createHash("sha256").update(v).digest("hex");
 let calls=0,authorized=0,budget=0,stored=0,denyBudget=false;
 const results=new Map<string,unknown>();
 const deps:McpGatewayDependencies={enabled:true,authorizeAndReserve:async v=>{budget++;assert.match(v,/^sha256:[a-f0-9]{64}$/);if(denyBudget)return {status:"limited"};authorized++;assert.notEqual(v,token);if(v===hash(token))return {status:"allowed",scope:{projectId:10,canRead:true,canCommentary:true,canTranslation:false}};if(v===hash(other))return {status:"allowed",scope:{projectId:null,canRead:true,canCommentary:false,canTranslation:false}};return {status:"unauthorized"};},
  storeDraft:async draft=>{calls++;assert.equal(draft.projectId,10);assert.equal(draft.tokenHash,hash(token));const prior=results.get(draft.requestId);
   if(prior)return prior;stored++;const receipt={draftId:"27600000-0000-4000-8000-000000000090",requestId:draft.requestId,status:"unverified_draft"};results.set(draft.requestId,receipt);return receipt;}
 };
 const handle=createDrashMcpRequestHandler(deps);
 const req=(body:unknown,opts:{modern?:boolean;auth?:string|null;origin?:string;extra?:Record<string,string>;url?:string}={})=>{
  const modern=opts.modern??true,r=body as {method:string;params?:Record<string,unknown>};
  const params=modern?{...r.params,_meta:{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{name:"Synthetic",version:"1.0"},"io.modelcontextprotocol/clientCapabilities":{}}}:r.params;
  const headers:Record<string,string>={"Content-Type":"application/json",Accept:"application/json, text/event-stream","MCP-Protocol-Version":modern?"2026-07-28":"2025-11-25"};
  if(modern){headers["Mcp-Method"]=r.method;if(typeof r.params?.name==="string")headers["Mcp-Name"]=r.params.name;}
  if(opts.auth!==null)headers.Authorization="Bearer "+(opts.auth??token);
  if(opts.origin)headers.Origin=opts.origin;
  return new Request(opts.url??MCP_ENDPOINT,{method:"POST",headers:{...headers,...opts.extra},body:JSON.stringify({...r,params})});
 };
 const rpc=(method:string,params:Record<string,unknown>={})=>({jsonrpc:"2.0",id:1,method,params});
 async function result(response:Response){
  const text=await response.text();
  if(response.headers.get("content-type")?.includes("text/event-stream")){
   const lines=text.split("\n").filter(l=>l.startsWith("data:"));return JSON.parse(lines.at(-1)!.slice(5).trim());
  }
  return text?JSON.parse(text):null;
 }
 const denied=await handle(req(rpc("tools/list"),{auth:null}));assert.equal(denied.status,401);assert(denied.headers.get("www-authenticate")?.includes(MCP_RESOURCE_METADATA));assert.equal(authorized,0);
 assert.equal((await handle(req(rpc("tools/list"),{auth:"eyJ.jwt.token"}))).status,401);
 const beforeMalformed=budget;
 assert.equal((await handle(req(rpc("tools/list"),{auth:"dxmcp_"+"B".repeat(43)}))).status,401);
 assert.equal((await handle(req(rpc("tools/list"),{auth:token.toUpperCase()}))).status,401);
 assert.equal(budget,beforeMalformed);
 assert.equal((await handle(req(rpc("tools/list"),{extra:{"Content-Type":"application/jsonp"}}))).status,415);
 assert.equal((await handle(req(rpc("tools/list"),{extra:{Authorization:"bearer "+token,"Content-Type":"application/json; charset=UTF-8"}}))).status,200);
 assert.equal((await handle(req(rpc("tools/list"),{origin:"https://evil.example"}))).status,403);
 assert.equal((await handle(req(rpc("tools/list"),{extra:{Cookie:"session=synthetic"}}))).status,400);
 assert.equal((await handle(req(rpc("tools/list"),{url:MCP_ENDPOINT+"?token=ignored"}))).status,400);
 denyBudget=true;assert.equal((await handle(req(rpc("tools/list")))).status,429);denyBudget=false;
 assert.equal((await handle(req(rpc("tools/list"),{auth:"dxmcp_"+"I".repeat(43)}))).status,401);
 assert.equal((await handle(req(rpc("subscriptions/listen")))).status,404);
 const discover=await handle(req(rpc("server/discover")));assert.equal(discover.status,200);
 const modernList=await result(await handle(req(rpc("tools/list"))));
 assert.deepEqual(modernList.result.tools.map((x:{name:string})=>x.name),["get_verse_original","search_passages","create_commentary_draft"]);
 const anonymousList=await result(await handle(req(rpc("tools/list"),{auth:other})));
 assert.deepEqual(anonymousList.result.tools.map((x:{name:string})=>x.name),["get_verse_original","search_passages"]);
 const legacy=await result(await handle(req(rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"Synthetic legacy",version:"1"}}),{modern:false})));
 assert.equal(legacy.result.protocolVersion,"2025-11-25");
 const legacyList=await result(await handle(req(rpc("tools/list"),{modern:false})));
 assert.deepEqual(legacyList.result.tools.map((x:{name:string})=>x.name),["get_verse_original","search_passages","create_commentary_draft"]);
 const read=await result(await handle(req(rpc("tools/call",{name:"get_verse_original",arguments:{bookSlug:"genesis",chapter:1,verseStart:1}}))));
 const readValue=read.result.structuredContent;assert.equal(readValue.verses[0].osis,"Gen.1.1");
 const args={projectId:10,requestId:"27600000-0000-4000-8000-000000000001",sourceOsis:"Gen.1.1",sourceTextHash:readValue.verses[0].sourceTextHash,body:"Unverified synthetic note"};
 const write=(v:unknown,auth=token,extra?:Record<string,string>)=>handle(req(rpc("tools/call",{name:"create_commentary_draft",arguments:v}),{auth,extra}));
 const crossed=await result(await write({...args,projectId:11}));assert(crossed.result?.isError);assert.equal(calls,0);
 const wrong=await result(await write({...args,sourceTextHash:"sha256:"+"f".repeat(64)}));assert(wrong.result?.isError);assert.equal(calls,0);
 const forged=await write(args,token,{"Mcp-Name":"get_verse_original"});assert.equal(forged.status,400);assert.equal(calls,0);
 const blocked=await result(await write(args,other));assert(blocked.error||blocked.result?.isError);assert.equal(calls,0);
 const saved=await result(await write(args));assert.equal(saved.result.structuredContent.status,"unverified_draft");
 const retry=await result(await write(args));assert.deepEqual(retry.result.structuredContent,saved.result.structuredContent);assert.equal(stored,1);
 const huge=await write({...args,body:"x".repeat(41_000)});assert.equal(huge.status,413);
 assert.equal((await createDrashMcpRequestHandler({...deps,enabled:false})(req(rpc("tools/list")))).status,404);
 assert(budget>0);console.log("MCP SDK modern/legacy stateless transport, no-token/scope/origin/budget/header mismatch, exact public source and draft-only dispatch PASS");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
