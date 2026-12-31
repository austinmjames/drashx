import {createHash} from "node:crypto";
import {McpServer,createMcpHandler,fromJsonSchema} from "@modelcontextprotocol/server";
import {parseReference} from "./references";
import {MCP_TOOL_REGISTRY,parseMcpToolCall,type McpToolScope} from "./mcp-tool-contract";
import {runMcpPublicSource} from "./mcp-public-source";

/** Private, unmounted transport adapter. Never accepts Supabase user JWTs.
 * The future OAuth resource issuer and distributed budget must be independently
 * reviewed before introducing an app route. No environment secrets here. */
export const MCP_ENDPOINT="https://www.drashx.com/api/mcp";
export const MCP_RESOURCE_METADATA="https://www.drashx.com/.well-known/oauth-protected-resource/api/mcp";
const MAX_BODY_BYTES=40_000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const allowedMethods=new Set(["server/discover","initialize","notifications/initialized","ping","tools/list","tools/call"]);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exactly=(v:Record<string,unknown>,fields:string[])=>Object.keys(v).length===fields.length&&fields.every(k=>Object.hasOwn(v,k));
type GrantScope={projectId:number|null;canRead:boolean;canCommentary:boolean;canTranslation:boolean};
type DraftStore={tokenHash:string;projectId:number;requestId:string;kind:"commentary"|"translation";sourceOsis:string;sourceTextHash:string;title:string;body:string};
type DraftReceipt={draftId:string;requestId:string;status:"unverified_draft"|"removed"};
export type McpGatewayDependencies={
 enabled:boolean;
 /** Mandatory atomic global/per-actor budget and current scope RPC. */
 authorizeAndReserve:(tokenHash:string)=>Promise<unknown>;
 /** The narrow executor RPC revalidates the token, actor, role, source and quota. */
 storeDraft:(request:DraftStore)=>Promise<unknown>;
};
function scope(value:unknown):GrantScope|null{
 if(!obj(value)||!exactly(value,["projectId","canRead","canCommentary","canTranslation"])||
  typeof value.canRead!=="boolean"||typeof value.canCommentary!=="boolean"||typeof value.canTranslation!=="boolean"||
  (value.projectId!==null&&(typeof value.projectId!=="number"||!Number.isSafeInteger(value.projectId)||value.projectId<1))||
  (value.projectId===null&&(value.canCommentary||value.canTranslation)))return null;
 return value as GrantScope;
}
const status=(code:number,headers:HeadersInit={})=>new Response(null,{status:code,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...headers}});
const challenge=()=>status(401,{"WWW-Authenticate":`Bearer resource_metadata="${MCP_RESOURCE_METADATA}"`});
function safeId(value:unknown):string|number|null {
 return typeof value==="string"&&value.length<=128?value:typeof value==="number"&&Number.isSafeInteger(value)?value:null;
}
function methodNotFound(id:unknown){return Response.json({jsonrpc:"2.0",id:safeId(id),error:{code:-32601,message:"Method not found"}},
 {status:404,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}
async function boundedBody(req:Request):Promise<unknown>{
 const length=req.headers.get("content-length");
 if(length!==null&&(!/^\d+$/u.test(length)||Number(length)>MAX_BODY_BYTES))throw new Error("size");
 if(!req.body)throw new Error("body");
 const reader=req.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
 let count=0,text="";
 try{while(true){const r=await reader.read();if(r.done)break;count+=r.value.byteLength;
  if(count>MAX_BODY_BYTES){await reader.cancel();throw new Error("size");}text+=decoder.decode(r.value,{stream:true});}
  text+=decoder.decode();return JSON.parse(text);
 }finally{reader.releaseLock();}
}
function receipt(v:unknown,expected:string):DraftReceipt|null{
 if(!obj(v)||!exactly(v,["draftId","requestId","status"])||typeof v.draftId!=="string"||!UUID.test(v.draftId)||
  v.requestId!==expected||(v.status!=="unverified_draft"&&v.status!=="removed"))return null;
 return {draftId:v.draftId,requestId:expected,status:v.status};
}
const ok=(value:Record<string,unknown>)=>({content:[{type:"text" as const,text:JSON.stringify(value)}],structuredContent:value});
const fail=(text:string)=>({isError:true,content:[{type:"text" as const,text}]});
export function createDrashMcpRequestHandler(deps:McpGatewayDependencies){
 return async (request:Request):Promise<Response>=>{
  if(!deps.enabled)return status(404);
  let url:URL;try{url=new URL(request.url);}catch{return status(400);}
  if(url.href!==MCP_ENDPOINT||request.headers.get("cookie")!==null)return status(400);
  const origin=request.headers.get("origin"),host=request.headers.get("host");
  if((origin!==null&&origin!=="https://www.drashx.com")||(host!==null&&host!=="www.drashx.com"))return status(403);
  if(request.method!=="POST")return status(405,{Allow:"POST"});
  // Opaque 256-bit dedicated resource token, never an app access token, OAuth
  // code, API key supplied as URL, or third-party credential passthrough.
  const match=/^([A-Za-z]+) (dxmcp_[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048])$/u.exec(request.headers.get("authorization")??"");
  if(!match||match[1].toLowerCase()!=="bearer")return challenge();
  const tokenHash="sha256:"+createHash("sha256").update(match[2],"utf8").digest("hex");
  let grant:GrantScope|null;
  try{
   const decision=await deps.authorizeAndReserve(tokenHash);
   if(obj(decision)&&exactly(decision,["status"])&&decision.status==="limited")return status(429,{"Retry-After":"60"});
   grant=obj(decision)&&exactly(decision,["status","scope"])&&decision.status==="allowed"?scope(decision.scope):null;
  }catch{return status(503);}
  if(!grant)return challenge();
  const granted:McpToolScope[]=[];
  if(grant.canRead)granted.push("scripture:read");
  if(grant.canCommentary)granted.push("draft:commentary");
  if(grant.canTranslation)granted.push("draft:translation");
  if(!granted.length)return status(403);
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")??""))return status(415);
  let parsed:unknown;try{parsed=await boundedBody(request);}catch(e){return status(e instanceof Error&&e.message==="size"?413:400);}
  if(!obj(parsed)||typeof parsed.method!=="string")return status(400);
  if(!allowedMethods.has(parsed.method))return methodNotFound(parsed.id);
  // SDK owns both protocol eras, header/body consistency and JSON-RPC
  // negotiation. We pre-bound and parsed the payload to refuse long-lived
  // subscriptions, not to invent a protocol implementation.
  const handler=createMcpHandler(()=>{
   const server=new McpServer({name:"drashx",version:"1.0.0"},{logger:{},maxToolInputElements:16});
   for(const tool of MCP_TOOL_REGISTRY){
    if(!granted.includes(tool.scope))continue;
    server.registerTool(tool.name,{title:tool.title,description:tool.description,annotations:tool.annotations,
     inputSchema:fromJsonSchema(tool.inputSchema as Parameters<typeof fromJsonSchema>[0])},async args=>{
     const call=parseMcpToolCall(tool.name,args,granted);if(!call)return fail("Invalid or unauthorized request.");
     try{
      if(call.name==="get_verse_original"||call.name==="search_passages"){
       const result=runMcpPublicSource(call);return result?ok(result):fail("Source unavailable for that exact reference.");
      }
      if(call.args.projectId!==grant.projectId)return fail("Project not authorized.");
      const [book,ch,verse]=call.args.sourceOsis.split(".");
      const ref=parseReference(`${book} ${ch}:${verse}`);
      if(!ref||ref.osis!==book||ref.chapter!==Number(ch)||ref.verseStart!==Number(verse))return fail("Source unavailable.");
      const source=runMcpPublicSource({name:"get_verse_original",args:{bookSlug:ref.slug,chapter:Number(ch),verseStart:Number(verse)}});
      if(source?.verses[0]?.osis!==call.args.sourceOsis||source.verses[0].sourceTextHash!==call.args.sourceTextHash)
       return fail("Source unavailable or changed. Read the original verse again.");
      const result=receipt(await deps.storeDraft({tokenHash,projectId:call.args.projectId,requestId:call.args.requestId,
       kind:call.name==="create_commentary_draft"?"commentary":"translation",sourceOsis:call.args.sourceOsis,
       sourceTextHash:call.args.sourceTextHash,title:call.args.title??"",body:call.args.body}),call.args.requestId);
      return result?ok(result):fail("Draft not confirmed. Retry with the same request ID.");
     }catch{return fail("Request could not be completed. No confirmation of a draft.");}
    });
   }
   return server;
  },{legacy:"stateless",responseMode:"json",maxRequestBodySize:MAX_BODY_BYTES,logger:{},onerror:()=>{}});
  try{
   // Remove authorization and all unrelated headers (including trace baggage)
   // before the SDK. Only protocol envelope headers are needed.
   const protocolHeaders=new Headers();
   for(const key of ["content-type","accept","mcp-protocol-version","mcp-method","mcp-name"]){
    const value=request.headers.get(key);if(value!==null)protocolHeaders.set(key,value);
   }
   if(obj(parsed.params)&&obj(parsed.params._meta)){
    const meta=parsed.params._meta;
    // Only the mandatory version/identity/capability envelope is used; do not
    // retain trace, baggage, provider account info, or arbitrary custom fields.
    parsed={...parsed,params:{...parsed.params,_meta:Object.fromEntries(Object.entries(meta).filter(([key])=>
     ["io.modelcontextprotocol/protocolVersion","io.modelcontextprotocol/clientInfo","io.modelcontextprotocol/clientCapabilities"].includes(key)))}};
   }
   const safeRequest=new Request(MCP_ENDPOINT,{method:"POST",headers:protocolHeaders,body:JSON.stringify(parsed)});
   const response=await handler.fetch(safeRequest,{parsedBody:parsed});
   // Only a bounded terminal response (legacy may use a short SSE response).
   // Long-lived subscription methods were refused before invoking the SDK.
   const bytes=response.body?await response.arrayBuffer():null;
   if(bytes&&bytes.byteLength>160_000)return status(500);
   const headers=new Headers(response.headers);headers.set("Cache-Control","private, no-store");headers.set("X-Content-Type-Options","nosniff");
   headers.delete("Set-Cookie");
   return new Response(bytes,{status:response.status,headers});
  }catch{return status(500);}finally{await handler.close().catch(()=>{});}
 };
}
