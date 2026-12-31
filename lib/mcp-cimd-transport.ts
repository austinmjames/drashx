import {lookup} from "node:dns/promises";
import {request as httpsRequest,type RequestOptions} from "node:https";
import {BlockList,isIP} from "node:net";
import {checkServerIdentity} from "node:tls";
import {safeMcpCallbackOrigin} from "./mcp-oauth-contract";
import {selectPinnedMcpCimdPolicy,validatePinnedMcpCimd,type McpCimdPolicy,type McpCimdResult,type McpCimdSnapshot} from "./mcp-cimd-contract";

/** Isolated pinned transport. Unmounted and never invoked against an actual
 * provider by tests. Every outbound URL is selected from local operator
 * configuration before DNS; the HTTPS socket connects to the validated IP,
 * while SNI, Host and certificate identity stay pinned to the original DNS
 * hostname. No redirects, environment proxy, shared agent, URL fetch,
 * credentials/cookies, user parameters, or referenced metadata URIs. */
export type McpCimdDnsRecord={address:string;family:number};
export type McpCimdPinnedTarget={url:string;hostname:string;address:string;family:4|6;deadlineMs:number};
type TransportDependencies={
 lookup:(host:string)=>Promise<readonly McpCimdDnsRecord[]>;
 request:(target:McpCimdPinnedTarget)=>Promise<McpCimdSnapshot|null>;
 now?:()=>number;
 deadlineMs?:number;
};
const ipv4Deny=new BlockList();
for(const [network,prefix] of [
 ["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],["172.16.0.0",12],
 ["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],
 ["203.0.113.0",24],["224.0.0.0",4],["240.0.0.0",4],
] as const)ipv4Deny.addSubnet(network,prefix,"ipv4");
// Conservative global-unicast allowlist, then reject special purpose,
// documentation, tunneling and protocol ranges within it. No IPv4-mapped
// IPv6, NAT64, loopback, ULA, link-local or multicast.
const ipv6Global=new BlockList(),ipv6Deny=new BlockList();
ipv6Global.addSubnet("2000::",3,"ipv6");
for(const [network,prefix] of [["2001::",23],["2001:db8::",32],["2002::",16],["3fff::",20]] as const)ipv6Deny.addSubnet(network,prefix,"ipv6");
export function publicMcpCimdAddress(record:McpCimdDnsRecord):record is {address:string;family:4|6}{
 try{
  if(!record||typeof record.address!=="string"||record.address.includes("%")||isIP(record.address)!==record.family)return false;
  if(record.family===4)return !ipv4Deny.check(record.address,"ipv4");
  if(record.family===6)return ipv6Global.check(record.address,"ipv6")&&!ipv6Deny.check(record.address,"ipv6");
  return false;
 }catch{return false;}
}
async function within<T>(run:()=>Promise<T>,ms:number):Promise<T|null>{
 if(ms<=0)return null;
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([run(),new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),ms);})]);}
 catch{return null;}finally{if(timer)clearTimeout(timer);}
}
const maxBytes=5120;
function rawHeaderCount(raw:readonly string[],key:string):number{
 let n=0;for(let i=0;i<raw.length;i+=2)if(raw[i].toLowerCase()===key)n++;
 return n;
}

/** Pure options builder: the exact IP is the socket destination; TLS and
 * HTTP identity remain the reviewed DNS hostname. NO request-derived
 * proxy/agent/header or second DNS lookup. Exposed for deterministic QA. */
export function pinnedMcpCimdHttpsOptions(target:McpCimdPinnedTarget):RequestOptions|null{
 try{
  const url=new URL(target.url);
  if(!safeMcpCallbackOrigin(url.origin)||url.origin!=="https://"+target.hostname||url.href!==target.url||target.url.includes("?")||target.url.includes("#")||url.username||url.password||!target.hostname.includes(".")||isIP(target.hostname)||/(?:^|\.)(?:localhost|local|internal|home|lan)$/i.test(target.hostname)||
   url.pathname==="/"||!publicMcpCimdAddress(target)||!Number.isSafeInteger(target.deadlineMs)||target.deadlineMs<1||target.deadlineMs>3000)return null;
  return {
   hostname:target.address,port:443,family:target.family,path:url.pathname,method:"GET",
   servername:target.hostname,checkServerIdentity:(_host,cert)=>checkServerIdentity(target.hostname,cert),
   rejectUnauthorized:true,minVersion:"TLSv1.2",agent:false,
   headers:{Host:target.hostname,Accept:"application/json","Accept-Encoding":"identity",Connection:"close"},
  };
 }catch{return null;}
}

/** Fixed Node HTTPS adapter. Trusted target comes from the resolver below,
 * not the OAuth parameters. Use a fresh, direct socket to the pinned IP and
 * explicit certificate identity check; never call fetch with external URL.
 * All failures return null without propagating raw driver/secret details. */
async function pinnedHttps(target:McpCimdPinnedTarget):Promise<McpCimdSnapshot|null>{
 try{
  const options=pinnedMcpCimdHttpsOptions(target);if(!options)return null;
  return await new Promise<McpCimdSnapshot|null>(resolve=>{
   let done=false,timer:ReturnType<typeof setTimeout>|undefined;
   const finish=(snapshot:McpCimdSnapshot|null)=>{if(done)return;done=true;if(timer)clearTimeout(timer);resolve(snapshot);};
   const req=httpsRequest(options,res=>{
    // No redirect follow and no non-200 body read. An untrusted response
    // cannot trigger secondary network requests or grow memory.
    if(res.statusCode!==200){finish(null);res.destroy();return;}
    const h=res.headers,type=h["content-type"],length=h["content-length"],encoding=h["content-encoding"],age=h.age;
    if(typeof type!=="string"||!/^(?:application\/json|application\/[a-z0-9.+-]+\+json)(?:\s*;\s*charset=utf-8)?$/i.test(type)||
      (h["cache-control"]!==undefined&&typeof h["cache-control"]!=="string")||rawHeaderCount(res.rawHeaders,"content-type")!==1||
      (encoding!==undefined&&encoding.toLowerCase()!=="identity")||
      (length!==undefined&&(!/^\d{1,10}$/.test(length)||Number(length)>maxBytes))||
      rawHeaderCount(res.rawHeaders,"content-length")>1||rawHeaderCount(res.rawHeaders,"age")>1||
      (age!==undefined&&(!/^\d{1,10}$/.test(age)||Number(age)>86400))){finish(null);res.destroy();return;}
    let size=0;const chunks:Buffer[]=[];
    res.on("data",(chunk:Buffer)=>{
     size+=chunk.length;
     if(size>maxBytes){finish(null);res.destroy();return;}
     if(!done)chunks.push(chunk);
    });
    res.on("error",()=>finish(null));res.on("aborted",()=>finish(null));
    res.on("end",()=>{
     if(done)return;
     if(size<1||(length!==undefined&&size!==Number(length))){finish(null);return;}
     finish({requestedUrl:target.url,responseUrl:target.url,status:200,contentType:type,bytes:Buffer.concat(chunks,size),
      fetchedAt:Date.now(),cacheControl:typeof h["cache-control"]==="string"?h["cache-control"]:null,ageSeconds:age===undefined?0:Number(age)});
    });
   });
   req.on("error",()=>finish(null));
   timer=setTimeout(()=>{finish(null);req.destroy();},target.deadlineMs);
   req.end();
  });
 }catch{return null;}
}

/** No caller identity drives DNS except a verified exact policy match.
 * Reject a single private or malformed answer even if others are public;
 * use one deterministically preferred public IPv4 (otherwise IPv6) and
 * pin that address, never re-resolve inside TLS. Total bounded deadline,
 * no automatic retries. The returned verified candidate still does not
 * register a client or mint a receipt/token. */
export async function resolvePinnedMcpCimd(
 policies:readonly McpCimdPolicy[],externalClientId:string,
 deps:TransportDependencies={lookup:host=>lookup(host,{all:true,verbatim:true}),request:pinnedHttps},
):Promise<McpCimdResult>{
 try{
  const policy=selectPinnedMcpCimdPolicy(policies,externalClientId);
  if(!policy)return {status:"unapproved"};
  const hostname=new URL(policy.documentUrl).hostname,now=deps.now??Date.now;
  const setDeadline=deps.deadlineMs??3000;
  if(!Number.isSafeInteger(setDeadline)||setDeadline<1||setDeadline>3000)return {status:"unavailable"};
  // Monotonic elapsed time, not a caller-controlled future clock.
  const elapsedStart=performance.now();
  const records=await within(()=>deps.lookup(hostname),setDeadline);
  if(!Array.isArray(records)||records.length<1||records.length>8||!records.every(publicMcpCimdAddress))return {status:"unavailable"};
  const selected=[...records].sort((a,b)=>a.family-b.family||a.address.localeCompare(b.address))[0];
  const remaining=Math.floor(setDeadline-(performance.now()-elapsedStart));
  if(remaining<1)return {status:"unavailable"};
  const target:McpCimdPinnedTarget=Object.freeze({url:policy.documentUrl,hostname,address:selected.address,family:selected.family,deadlineMs:remaining});
  const snapshot=await within(()=>deps.request(target),remaining);
  if(!snapshot)return {status:"unavailable"};
  return validatePinnedMcpCimd([policy],externalClientId,snapshot,now());
 }catch{return {status:"unavailable"};}
}
