import { X509Certificate } from "node:crypto";
import { MCP_ENDPOINT } from "./mcp-request-handler";

/** Unmounted server-only, production-pinned configuration. No real values
 * provisioned; no request URL, Host, Origin, forwarded header or caller input
 * can select a target. Keep both app & database controls off before QA. */
const projectRef="fhgjpkyjwnxysijcwjwl";
const providerOrigin="https://"+projectRef+".supabase.co";
const productionProject="prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b";
const canonicalOrigin="https://www.drashx.com";
const dedicatedLogin=/^drashx_mcp_login(?:_[a-z0-9]{1,24})?$/;
const sharedPooler=/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/;
const directHost="db."+projectRef+".supabase.co";
const elevatedKeys=["SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SERVICE_KEY","SUPABASE_SECRET_KEY","NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY","NEXT_PUBLIC_SUPABASE_SECRET_KEY"] as const;
type Env=Readonly<Record<string,string|undefined>>;

export type McpExecutorConnectionOptions={
 host:string;port:number;database:"postgres";user:string;password:string;
 ssl:{rejectUnauthorized:true;ca?:string};
 connectionTimeoutMillis:2500;query_timeout:7000;max:2;idleTimeoutMillis:10000;
};
export type McpRuntimeConfiguration={
 origin:string;providerOrigin:string;issuer:string;resource:string;expectedLogin:string;
 consentKey:Uint8Array;
 executor:McpExecutorConnectionOptions;
};
const configured=(s:string|undefined,max:number)=>typeof s==="string"&&s.length>0&&s.length<=max&&s.trim()===s&&!/[\u0000-\u001f\u007f]/.test(s);
const canonicalKey=(value:string|undefined):Uint8Array|null=>{
 if(!value||!(/^[A-Za-z0-9_-]{43}$/).test(value))return null;
 const bytes=Buffer.from(value,"base64url");
 if(bytes.length!==32||bytes.toString("base64url")!==value||new Set(bytes).size<8)return null;
 return bytes;
};
function safePublishableKey(value:string|undefined):boolean{
 if(!configured(value,4096))return false;
 if(value!.startsWith("sb_publishable_")&&value!.length>16)return true;
 // Config-only check: never treat JWT decoding as authentication.
 try{
  const parts=value!.split(".");if(parts.length!==3||!parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p)))return false;
  const body=JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"));
  return body?.role==="anon";
 }catch{return false;}
}
function executorOptions(env:Env,login:string):McpExecutorConnectionOptions|null{
 const dsn=env.DRASHX_MCP_EXECUTOR_DSN,approvedHost=env.DRASHX_MCP_EXECUTOR_HOST;
 if(!configured(dsn,4096)||!configured(approvedHost,200)||!(approvedHost===directHost||sharedPooler.test(approvedHost!)))return null;
 try{
  const url=new URL(dsn!);
  if(url.protocol!=="postgresql:"||url.hostname!==approvedHost||url.pathname!=="/postgres"||url.hash||
   [...url.searchParams.keys()].length!==1||url.searchParams.getAll("sslmode").length!==1||url.searchParams.get("sslmode")!=="verify-full")return null;
  const port=Number(url.port);
  const direct=url.hostname===directHost;
  // Session pooler (5432) and transaction pooler (6543) are explicit operator
  // choices; no host/port guessed from region or caller-controlled input.
  if(direct?port!==5432:port!==5432&&port!==6543)return null;
  const user=decodeURIComponent(url.username),password=decodeURIComponent(url.password);
  if(user!==(direct?login:login+"."+projectRef)||!configured(password,512)||password.length<16||
     password===env.DRASHX_MCP_CONSENT_HMAC_KEY)return null;
  const pem=env.DRASHX_MCP_EXECUTOR_CA_PEM;
  let ca:string|undefined;
  if(pem!==undefined){
   if(pem.length>20_000||!pem.trim()||!/^\s*-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----\s*$/.test(pem))return null;
   const certs=pem.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g);
   if(!certs?.length||certs.length>5||certs.some(cert=>{try{return !new X509Certificate(cert).ca;}catch{return true;}}))return null;
   if(pem.replace(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,"").trim())return null;
   ca=pem;
  }
  // Explicit driver fields, never pass the URI as connectionString: URL
  // parameters must not override TLS verification or connection options.
  return {host:url.hostname,port,database:"postgres",user,password,ssl:{rejectUnauthorized:true,...(ca?{ca}:{})},
   connectionTimeoutMillis:2500,query_timeout:7000,max:2,idleTimeoutMillis:10000};
 }catch{return null;}
}

export function mcpRuntimeConfiguration(env:Env):McpRuntimeConfiguration|null{
 if(env.DRASHX_MCP_ENABLED!=="1"||env.VERCEL_ENV!=="production"||env.VERCEL_PROJECT_ID!==productionProject||
   (env.VERCEL_TARGET_ENV!==undefined&&env.VERCEL_TARGET_ENV!=="production")||
   env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"")!==providerOrigin||
   (env.NEXT_PUBLIC_SITE_URL!==undefined&&env.NEXT_PUBLIC_SITE_URL.replace(/\/$/,"")!==canonicalOrigin)||
   env.DRASHX_MCP_PUBLIC_ORIGIN!==canonicalOrigin||env.DRASHX_MCP_RESOURCE_URL!==MCP_ENDPOINT||
   elevatedKeys.some(k=>!!env[k])||
   !safePublishableKey(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||env.NEXT_PUBLIC_SUPABASE_ANON_KEY))return null;
 const login=env.DRASHX_MCP_EXECUTOR_LOGIN;
 if(!login||!dedicatedLogin.test(login))return null;
 const consentKey=canonicalKey(env.DRASHX_MCP_CONSENT_HMAC_KEY),executor=executorOptions(env,login);
 if(!consentKey||!executor)return null;
 return {origin:canonicalOrigin,providerOrigin,issuer:canonicalOrigin+"/oauth",resource:MCP_ENDPOINT,expectedLogin:login,consentKey,executor};
}
