// Optional reproducible local browser QA. Requires a trusted preinstalled
// Chromium binary selected explicitly by DRASHX_LOCAL_CHROMIUM_PATH.
// All requests are intercepted synthetic fixtures; DNS is blocked and no
// real OAuth user/client, provider or DrashX deployment is accessed.
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {isAbsolute} from "node:path";
import {chromium} from "playwright-core";
import {createMcpRuntimeBindings} from "../lib/mcp-runtime-bindings";
import {createMcpHttpBoundary} from "../lib/mcp-http-boundary";
import type {McpExecutorConnection} from "../lib/mcp-executor-adapter";
import type {McpAppClient} from "../lib/mcp-app-session-adapter";
import {mcpPkceChallenge} from "../lib/mcp-oauth-contract";
const origin="https://www.drashx.com",provider="https://fhgjpkyjwnxysijcwjwl.supabase.co",login="drashx_mcp_login_fixture",host="aws-1-us-test-1.pooler.supabase.com";
const actor="00000000-0000-4000-8000-000000000001",session="00000000-0000-4000-8000-000000000002",clientId="00000000-0000-4000-8000-000000000003",grant="00000000-0000-4000-8000-000000000004",now=1700000000000;
const env={DRASHX_MCP_ENABLED:"1",VERCEL_ENV:"production",VERCEL_PROJECT_ID:"prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",NEXT_PUBLIC_SUPABASE_URL:provider,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_synthetic_fixture",DRASHX_MCP_PUBLIC_ORIGIN:origin,DRASHX_MCP_RESOURCE_URL:origin+"/api/mcp",DRASHX_MCP_EXECUTOR_LOGIN:login,DRASHX_MCP_EXECUTOR_HOST:host,DRASHX_MCP_EXECUTOR_DSN:"postgresql://"+login+".fhgjpkyjwnxysijcwjwl:synthetic-password-123@"+host+":6543/postgres?sslmode=verify-full",DRASHX_MCP_CONSENT_HMAC_KEY:randomBytes(32).toString("base64url")};
const callback="https://synthetic-client.example.invalid/cb?tenant=a%20b";
const registry=[{id:clientId,displayName:"Synthetic review client",redirectUris:[callback],scopes:["scripture:read","draft:commentary"] as const}];
const receipts=new Set<string>();let codes=0,denials=0;
const title="Mixed Hebrew עברית Greek λόγος "+"LongProjectName".repeat(10);
const connect=async():Promise<McpExecutorConnection>=>({query:async(sql,p=[])=>{
 if(sql.includes("pg_auth_members"))return {rows:[{ok:true}]};
 if(sql.includes("mcp_oauth_attempt"))return {rows:[{value:true}]};
 if(sql.includes("mcp_register_consent_intent")){assert.equal(p[7],42);receipts.add(String(p[0]));return {rows:[{value:true}]};}
 return {rows:[]};
},release:()=>{}});
const app:McpAppClient={auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false,email_confirmed_at:"2020-01-01T00:00:00Z"}},error:null}),getClaims:async()=>({data:{claims:{sub:actor,session_id:session,role:"authenticated",is_anonymous:false,iss:provider+"/auth/v1",aud:"authenticated",iat:now/1000-10,exp:now/1000+300}},error:null})},rpc:async(op,p)=>{
 if(op==="mcp_my_consent_projects")return {data:{items:[{id:42,title},{id:43,title:"Other project"}],nextId:null},error:null};
 if(op==="mcp_my_consent_project")return {data:p.p_project===42?{id:42,title}:null,error:null};
 if(!receipts.delete(String(p.p_hash)))return {data:null,error:"invalid"};
 if(op==="mcp_deny_consent_intent"){denials++;return {data:true,error:null};}
 codes++;return {data:grant,error:null};
}};
const bindings=createMcpRuntimeBindings({env,verifiedStaticRegistry:registry,connect,now:()=>now})!;
assert(bindings);
const http=createMcpHttpBoundary(bindings,async()=>app);
const state="synthetic-state-opaque",params=new URLSearchParams({response_type:"code",client_id:clientId,redirect_uri:callback,state,code_challenge:mcpPkceChallenge("a".repeat(64))!,code_challenge_method:"S256",scope:"scripture:read draft:commentary",resource:origin+"/api/mcp"});
const start=origin+"/oauth/authorize?"+params.toString();
const executablePath=process.env.DRASHX_LOCAL_CHROMIUM_PATH;
assert(executablePath&&isAbsolute(executablePath),"Set DRASHX_LOCAL_CHROMIUM_PATH to a trusted local Chromium binary");
for(const width of [320,390,768,1280])for(const colorScheme of ["light","dark"] as const){
 const browser=await chromium.launch({executablePath,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--single-process","--disable-gpu","--no-zygote","--host-resolver-rules=MAP * ~NOTFOUND"]});
 try{
  const context=await browser.newContext({viewport:{width,height:850},colorScheme});
  const unexpected:string[]=[];
  await context.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url()),headers=await req.allHeaders();
   if(u.origin===origin){
    if(u.pathname==="/favicon.ico"){await route.fulfill({status:204,body:""});return;}
    if(u.pathname==="/login"){await route.fulfill({status:200,contentType:"text/html",body:"<h1>Synthetic login</h1>"});return;}
    let request:Request;
    try{request=new Request(req.url(),{method:req.method(),headers,body:req.postData()??undefined});}catch(e){unexpected.push("request conversion");await route.abort();return;}
    const response=await http(request);
    if(req.method()==="POST"){assert.equal(headers.origin,origin);assert(!headers.referer||headers.referer===origin+"/");}

    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});return;
   }
   if(u.origin==="https://synthetic-client.example.invalid"&&u.pathname==="/cb"){
    await route.fulfill({status:200,contentType:"text/html",body:"<h1>Synthetic callback received</h1>"});return;
   }
   unexpected.push(u.origin+u.pathname);await route.abort();
  });
  const page=await context.newPage();const errors:string[]=[];page.on("pageerror",e=>errors.push("page error"));page.on("console",m=>{if(m.type()==="error"&&/Content Security Policy|form-action/i.test(m.text()))errors.push("CSP error");});
  const signedOut=await page.goto(start);assert.equal(signedOut?.status(),401);assert.equal(await page.getByRole("link",{name:"Go to sign in"}).getAttribute("href"),"/login");assert(!await page.locator("body").innerText().then(v=>v.includes(state)));
  await context.addCookies([{name:"synthetic_session",value:"fixture",url:origin,secure:true,sameSite:"Lax",httpOnly:true}]);
  const resp=await page.goto(start);assert.equal(resp?.status(),200);
  await page.getByRole("heading",{name:"Choose a private project"}).waitFor();
  assert.equal(await page.locator("input[type=radio]:checked").count(),0);
  assert(await page.locator("form").first().evaluate((e:HTMLFormElement)=>!e.checkValidity()));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width} ${colorScheme}`);
  await page.evaluate(()=>{document.documentElement.dir="rtl";});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`RTL overflow ${width} ${colorScheme}`);
  await page.getByRole("radio").first().check();
  for(const button of await page.getByRole("button").all()){const b=await button.boundingBox();assert(b&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1);}
  await page.getByRole("button",{name:"Review access"}).click();
  await page.getByRole("heading",{name:"Synthetic review client"}).waitFor({timeout:8000});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`review overflow ${width} ${colorScheme}`);
  await page.evaluate(()=>{document.documentElement.dir="rtl";});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const button of await page.getByRole("button").all()){const b=await button.boundingBox();assert(b&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1);}
  const outbound=page.waitForRequest(r=>new URL(r.url()).origin==="https://synthetic-client.example.invalid",{timeout:10000});
  const deny=width===390&&colorScheme==="dark";
  await page.getByRole("button",{name:deny?"Cancel":"Allow access"}).click({noWaitAfter:true});
  const actual=await outbound,actualHeaders=await actual.allHeaders();
  const record={url:actual.url(),method:actual.method(),referer:actualHeaders.referer,cookie:actualHeaders.cookie,body:actual.postData()};
  assert.equal(actual.redirectedFrom()?.method(),"POST");
  assert.equal(record.method,"GET");assert.equal(record.body,null);assert(!record.referer);assert(!record.cookie);
  const u=new URL(record.url);assert.equal(u.searchParams.get("state"),state);assert.equal(u.searchParams.get("tenant"),"a b");if(deny){assert.equal(u.searchParams.get("error"),"access_denied");assert.equal(u.searchParams.get("code"),null);}else assert(u.searchParams.get("code"));assert.equal(u.searchParams.get("iss"),origin+"/oauth");
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  await context.close();
  console.log(width,colorScheme,"PASS");
 }finally{await browser.close();}
}
assert.equal(codes,7);assert.equal(receipts.size,0);assert.equal(denials,1);
// Redirected navigations may bypass Playwright interception; synthetic
// .invalid DNS is blocked. The browser request event proves GET navigation,
// not a real third-party callback response.
console.log("REAL OFFLINE CHROMIUM PASS: 320/390/768/1280, light/dark, RTL overflow, required no-default choice, 44px controls, real form approve/deny POST and selected-origin CSP 303 GET, no referrer/cookie/body on callback. Synthetic only, no hosted route.");
