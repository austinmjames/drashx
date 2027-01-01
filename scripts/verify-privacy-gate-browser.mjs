// Actual application proxy + acceptance page, loopback fixtures only.
// Build with the loopback API URL and run with node --import tsx.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {createHash} from "node:crypto";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {publicAssets} from "./verify-proxy-public-assets.ts";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as manifest,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const future={...legacy,version:manifest.version,publishedAt:manifest.publishedAt,title:manifest.title,sections:legacy.sections.map(item=>item.heading==="Cookies and analytics"?{...item,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:item)};
const body=documentBody(future);
assert.equal(createHash("sha256").update(body).digest("hex"),manifest.sha256);
const publication={slug:"privacy",version:manifest.version,published_at:manifest.publishedAt,title:manifest.title,body,requires_acceptance:true};
const user={id:"10000000-0000-4000-8000-000000000001",email:"fixture@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:user.id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
let mode="current",published=true,profileComplete=true,failAcceptances=0;
// Holds the acceptance and profile reads until both have been asked for. The published document is remembered for a minute. One that has to be let go early was waiting for the others.
const asked=[],together=new Set();let holding=false,early=0,letGo=()=>{},allThere=Promise.resolve();
const hold=()=>{together.clear();early=0;holding=true;allThere=new Promise(done=>{letGo=()=>{holding=false;done();};});};
const api=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
 asked.push(name);
 if(holding&&["legal_acceptances","profiles"].includes(name)){together.add(name);if(together.size===2)letGo();else await Promise.race([allThere,sleep(3000).then(()=>{if(holding)early++;})]);}
 const signedIn=req.headers.authorization?.split(".").length===3;
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));};
 if(name==="user")return signedIn?send(user):send({message:"Not signed in"},401);
 if(name==="legal_documents")return published?send([publication]):send([]);
 if(name==="legal_acceptances"){
   if(failAcceptances>0){failAcceptances--;return send({message:"temporary fixture error"},500);}
   const rows=requiredDocuments().filter(d=>d.slug!=="privacy").map(({slug,version})=>({slug,version}));
   if(mode==="legacy"||mode==="both")rows.push({slug:"privacy",version:legacy.version});
   if(mode==="current"||mode==="both"||mode==="transient")rows.push({slug:"privacy",version:future.version});
   return send(rows);
 }
 if(name==="profiles")return send([{id:user.id,full_name:profileComplete?"Fixture Account":null,details_prompted_at:profileComplete?"2026-01-01":null}]);
 return send([]);
});
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4567"), port=process.env.DRASHX_TEST_PORT??"4568",base="http://127.0.0.1:"+port;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready,"app ready");
 // Confirm actual static responses are identical and never consult Auth or
 // legal/profile state, even when the signed-in cookie needs legal acceptance.
 for(let seen=-1;seen!==asked.length;){seen=asked.length;await sleep(200);}
 const baseline=new Map();
 for(const path of publicAssets){
  asked.length=0;const response=await fetch(base+path,{redirect:"manual"});
  assert.equal(response.status,200,path);assert.equal(response.headers.get("x-content-type-options"),"nosniff",path);
  const bytes=Buffer.from(await response.arrayBuffer());assert(bytes.length>0,path);assert.equal(asked.length,0,path+" guest backend reads");
  baseline.set(path,{digest:createHash("sha256").update(bytes).digest("hex"),type:response.headers.get("content-type")});
  if(path.startsWith("/offline/"))assert.match(response.headers.get("x-robots-tag"),/noindex/);
  if(path==="/offline-sw.js"){assert.match(response.headers.get("cache-control"),/no-cache/);assert.equal(response.headers.get("service-worker-allowed"),"/");}
 }
 for(const [state,complete] of [["current",true],["legacy",false]]){
  mode=state;profileComplete=complete;
  for(const path of publicAssets){
   asked.length=0;
   const response=await fetch(base+path+"?probe="+state,{redirect:"manual",headers:{cookie:"sb-127-auth-token="+session}});
   assert.equal(response.status,200,path+" "+state);assert.equal(response.headers.getSetCookie().length,0,path+" no session write");
   const digest=createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
   assert.deepEqual({digest,type:response.headers.get("content-type")},baseline.get(path),path+" byte/content type parity");
   assert.equal(asked.length,0,path+" "+state+" backend reads");
  }
 }
 // A static-only file has no mutation action. Check unsupported POST parity
 // against the guest response, not an invented framework-specific status.
 const staticPost=async(cookie)=>{asked.length=0;const response=await fetch(base+"/offline/index.html",{method:"POST",redirect:"manual",headers:cookie?{cookie}:{}});
  const bytes=Buffer.from(await response.arrayBuffer());assert.equal(asked.length,0,"static POST has no backend calls");assert.equal(response.headers.getSetCookie().length,0,"static POST has no session writes");
  assert(response.status>=400||(response.status===200&&createHash("sha256").update(bytes).digest("hex")===baseline.get("/offline/index.html").digest),"unexpected static POST response");
  return response.status;
 };
 const guestPost=await staticPost(),signedPost=await staticPost("sb-127-auth-token="+session);
 assert.equal(signedPost,guestPost,"static unsupported method must not invoke account-dependent logic");
 console.log("Public static unsupported POST status "+guestPost+" for guest and signed-in, zero backend calls or session writes");
 // An attempted Server Action keeps the exact old legal guard; it is not
 // treated as an ordinary static asset fetch.
 asked.length=0;const actionResponse=await fetch(base+"/offline/index.html",{method:"POST",redirect:"manual",headers:{"next-action":"synthetic-action",cookie:"sb-127-auth-token="+session,"content-type":"text/plain"},body:"[]"});
 assert.equal(actionResponse.status,307,"stale action request retains legal gate");
 const actionLocation=new URL(actionResponse.headers.get("location"),base);
 assert.equal(actionLocation.pathname,"/legal/accept");assert.equal(actionLocation.searchParams.get("next"),"/offline/index.html");
 assert(asked.includes("user")&&asked.includes("legal_acceptances"),"action request still consults auth and legal");
 await actionResponse.body?.cancel();
 for(const path of publicAssets){
  asked.length=0;const head=await fetch(base+path,{method:"HEAD",redirect:"manual",headers:{cookie:"sb-127-auth-token="+session}});
  assert.equal(head.status,200,path+" HEAD");assert.equal(head.headers.getSetCookie().length,0);
  assert.equal((await head.arrayBuffer()).byteLength,0);assert.equal(asked.length,0,path+" HEAD backend calls");
 }
 console.log("Explicit Server Action header retains stale legal guard; fourteen static HEAD requests stay public PASS");
 console.log("14 public assets: guest/current/stale-cookie byte parity, unchanged security headers, no auth/legal/profile calls or cookies PASS");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [390,1280]){
  for(const m of ["current","transient","both","legacy","neither","unavailable","guest"]){
   mode=m;published=m!=="unavailable";profileComplete=true;failAcceptances=m==="transient"?1:0;
   const context=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});
   await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   if(m!=="guest")await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
   const page=await context.newPage();page.setDefaultTimeout(10000);
   const redirects=[],documentRequests=[];page.on("request",r=>{if(r.isNavigationRequest())documentRequests.push(new URL(r.url()).pathname);});page.on("framenavigated",f=>{if(f===page.mainFrame())redirects.push(new URL(f.url()).pathname);});
   if(m==="guest"){
    await page.goto(base+"/projects");await page.getByRole("heading",{name:"Log in",exact:true}).waitFor();
   }else if(m==="transient"){
    await page.goto(base+"/projects");await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();assert.equal(failAcceptances,0);assert.equal(documentRequests.includes("/legal/accept"),false);
   }else if(m==="current"||m==="both"){
    hold();await page.goto(base+"/projects");assert.equal(early,0,"the page checks wait for each other");assert.equal(together.size,2);await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();assert.equal(new URL(page.url()).pathname,"/projects");
    await page.goto(base+"/legal/accept?next=%2Fprojects");await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();
   }else{
    await page.goto(base+"/projects");await page.getByRole("heading",{name:m==="unavailable"?"Privacy check unavailable":"Accept the terms",exact:true}).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("next"),"/projects");
    if(m==="unavailable"){await page.getByRole("alert").filter({hasText:/The current agreement couldn’t be verified\. Try again shortly\.$/u}).waitFor();assert.equal(await page.getByRole("button",{name:"Accept terms",exact:true}).count(),0);}
    else await page.getByText("Privacy Policy · version "+manifest.version,{exact:true}).waitFor();
    await page.waitForTimeout(300);assert.equal(new URL(page.url()).pathname,"/legal/accept");
    await page.goto(base+"/legal/privacy");
    if(m==="unavailable")await page.getByRole("alert").filter({hasText:"The current privacy notice is temporarily unavailable."}).getByRole("button",{name:"Try again",exact:true}).waitFor();
    else await page.getByRole("heading",{name:"Privacy Policy",exact:true}).waitFor();
   }
   if(m==="unavailable"){
    // #588: Try again rechecks here, keeps the return path, and moves on only once acceptance is current.
    await page.goto(base+"/legal/accept?next=%2Fprojects");const retry=page.getByRole("button",{name:"Try again",exact:true});
    documentRequests.length=0;await retry.click();await page.getByRole("heading",{name:"Privacy check unavailable",exact:true}).waitFor();
    await page.waitForFunction(()=>location.search==="?next=%2Fprojects");assert.deepEqual([...new Set(documentRequests)],["/legal/accept"]);
    published=true;mode="legacy";await retry.click();await page.getByRole("heading",{name:"Accept the terms",exact:true}).waitFor();assert.equal(new URL(page.url()).searchParams.get("next"),"/projects");
    published=false;await page.reload();published=true;mode="current";await retry.click();await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();assert.equal(new URL(page.url()).pathname,"/projects");
    redirects.length=0;
   }
   const distinct=redirects.filter((path,i)=>!i||path!==redirects[i-1]);assert(distinct.length<=4,JSON.stringify({m,distinct}));console.log(width,m,"PASS",distinct.join(" → "));
   await context.close();
  }
 }
 // The page checks alone, without a browser: where each account is sent, and what the checks read to decide.
 // Redirects are followed by hand, so a loop shows as a repeated address.
 const visit=async path=>{const trail=[path];let read=[];
  for(let at=path;;){asked.length=0;const answer=await fetch(base+at,{redirect:"manual",headers:{cookie:"sb-127-auth-token="+session}});read=[...asked];await answer.body?.cancel();
   if(answer.status<300||answer.status>=400)return {status:answer.status,trail,read};
   const next=new URL(answer.headers.get("location"),base);assert.equal(next.origin,base);at=next.pathname+next.search;assert(!trail.includes(at)&&trail.length<4,"redirect loop: "+[...trail,at].join(" → "));trail.push(at);}};
 const accept="/legal/accept?next=%2Fprojects",details="/account/details?next=%2Fprojects";
 for(const [m,complete,path,want] of [
  ["current",false,"/projects",["/projects",details]],["current",true,"/projects",["/projects"]],["transient",false,"/projects",["/projects",details]],
  ["legacy",false,"/projects",["/projects",accept]],["neither",false,"/projects",["/projects",accept]],["unavailable",false,"/projects",["/projects",accept]],
  ["current",false,details,[details]],["legacy",false,details,[details,"/legal/accept?next="+encodeURIComponent(details)]],
 ]){
  mode=m;published=m!=="unavailable";profileComplete=complete;failAcceptances=m==="transient"?1:0;
  const {status,trail}=await visit(path);assert.equal(status,200);assert.deepEqual(trail,want,m+" "+path);console.log(m,complete?"complete":"incomplete",trail.join(" → "),"PASS");
 }
 // The check on its own, so a page's own reads are not mistaken for it: which records it asks for on each path.
 {const {default:loader}=await import("node:module"),load=loader._load;loader._load=function(id,...rest){return id==="server-only"?{}:load.call(this,id,...rest);}; // `server-only` has no plain Node build.
  process.env.NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:"+apiPort;process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="fixture";
  const {proxy}=await import("../proxy.ts"),{NextRequest}=await import("next/server.js");
  mode="current";published=true;profileComplete=false;failAcceptances=0;
  // Pages opened above may still be reading. Start once nothing has been asked for a while.
  for(let seen=-1;seen!==asked.length;){seen=asked.length;await sleep(500);}
  const reads=async path=>{asked.length=0;const answer=await proxy(new NextRequest(base+path,{headers:{cookie:"sb-127-auth-token="+session}}));const to=answer.headers.get("location");return [to&&new URL(to).pathname+new URL(to).search,[...asked].sort()];};
  for(const path of ["/join","/legal/privacy","/legal/accept?next=%2Fprojects","/login","/register","/auth/confirmed","/api/health"])assert.deepEqual(await reads(path),[null,["user"]],path);
  assert.deepEqual(await reads(details),[null,["legal_acceptances","legal_documents","user"]]);
  assert.deepEqual(await reads("/projects"),[details,["legal_acceptances","profiles","user"]],"the document read a moment ago is remembered");
  mode="legacy";assert.deepEqual(await reads("/projects"),[accept,["legal_acceptances","legal_acceptances","legal_documents","profiles","user"]],"a missing agreement is confirmed with a fresh document");mode="current";
  console.log("exempt paths read no agreement or profile, the details page reads no profile PASS");
 }
}finally{await browser?.close();app.kill();api.close();}
