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
// Holds the agreement, acceptance and profile reads until all three have been asked for. One that has to be let go early was waiting for the others.
const together=new Set();let holding=false,early=0,letGo=()=>{},allThere=Promise.resolve();
const hold=()=>{together.clear();early=0;holding=true;allThere=new Promise(done=>{letGo=()=>{holding=false;done();};});};
const api=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
 if(holding&&["legal_documents","legal_acceptances","profiles"].includes(name)){together.add(name);if(together.size===3)letGo();else await Promise.race([allThere,sleep(3000).then(()=>{if(holding)early++;})]);}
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
 if(name==="profiles")return send([{id:user.id,full_name:"Fixture Account",details_prompted_at:profileComplete?"2026-01-01":null}]);
 return send([]);
});
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4567"), port=process.env.DRASHX_TEST_PORT??"4568",base="http://127.0.0.1:"+port;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready,"app ready");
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
    hold();await page.goto(base+"/projects");assert.equal(early,0,"the page checks wait for each other");assert.equal(together.size,3);await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();assert.equal(new URL(page.url()).pathname,"/projects");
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
}finally{await browser?.close();app.kill();api.close();}
