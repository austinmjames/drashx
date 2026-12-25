// Real optimized Next UI, delayed disposable auth/report fixture. No hosted data.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const publication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const adminId="10000000-0000-4000-8000-000000000001",regularId="10000000-0000-4000-8000-000000000002";
const users=[adminId,regularId];
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
 const exp=Math.floor(Date.now()/1000)+3600;
 return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
let reportClosed=false,held=null,fail=false,writes=0;
const api=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
 let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const send=(data,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
 const request=async()=>{let raw="";for await(const part of req)raw+=part;return JSON.parse(raw);};
 switch(path){
  case "user":return users.includes(id)?send(makeUser(id)):send({message:"Not signed in"},401);
  case "profiles":return send(users.includes(id)?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
  case "legal_documents":return send(publication);
  case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})));
  case "my_admin_access":return send(id===adminId?{openReports:reportClosed?0:1}:null);
  case "admin_message_reports":{
   const x=await request();if(id!==adminId)return send({code:"42501"},403);
   return send(x.p_closed===reportClosed?[{id:1,reason:"spam",body:"Synthetic report for audit only",at:"2026-12-24T00:00:00Z",closedAt:reportClosed?"2026-12-24T01:00:00Z":null,sender:{name:"Sample sender",handle:"sample-sender",avatar:null},reporter:{name:"Sample reporter",handle:"sample-reporter",avatar:null},senderReports:1}]:[]);
  }
  case "admin_set_report_closed":{
   const x=await request();if(id!==adminId)return send({code:"42501"},403);assert.equal(x.p_report,1);writes++;
   await new Promise(resolve=>held=resolve);held=null;if(fail){fail=false;return send(false);}reportClosed=x.p_closed;return send(true);
  }
  default:return send([]);
 }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4572",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
 env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
 stdio:["ignore","inherit","inherit"]
});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login")).ok;}catch{await sleep(150)}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,theme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]]){
  reportClosed=false;writes=0;
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,colorScheme:theme});await c.addCookies([{name:"sb-127-auth-token",value:session(adminId),url:base}]);
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(10000);const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/admin");
  await p.getByRole("heading",{name:"Admin",exact:true}).waitFor();await p.getByText("Synthetic report for audit only").waitFor();
  const close=p.getByRole("button",{name:"Close report",exact:true});const before=await close.boundingBox();fail=true;await close.click();
  for(let i=0;i<80&&!held;i++)await sleep(50);assert(held);assert(await close.isDisabled());
  const busy=await close.getAttribute("aria-busy"),spinner=await close.locator('svg[class*="animate-spin"]').count();
  const after=await close.boundingBox();assert(Math.abs(before.width-after.width)<1&&Math.abs(before.height-after.height)<1);
  assert.equal(busy,"true");assert.equal(spinner,1);assert.match(await p.getByRole("status").filter({hasText:"Closing report"}).textContent(),/Closing report/);
  assert.equal(writes,1);held();await p.getByRole("alert").filter({hasText:"That did not work. Refresh and try again."}).waitFor();assert(await close.isEnabled());
  await close.click();for(let i=0;i<80&&!held;i++)await sleep(50);assert(held);held();await p.getByText("No open reports.",{exact:true}).waitFor();
  await p.getByRole("link",{name:"Closed",exact:true}).click();await p.getByText("Synthetic report for audit only").waitFor();
  const reopen=p.getByRole("button",{name:"Reopen report",exact:true});await reopen.click();for(let i=0;i<80&&!held;i++)await sleep(50);assert(held);assert.equal(await reopen.getAttribute("aria-busy"),"true");assert.equal(await reopen.locator('svg[class*="animate-spin"]').count(),1);assert.match(await p.getByRole("status").filter({hasText:"Reopening report"}).textContent(),/Reopening report/);held();await p.getByText("No closed reports.",{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await c.close();console.log(width,theme,"owner-only report failure, close/reopen, no overflow PASS");
 }
 const outsider=await browser.newContext();await outsider.addCookies([{name:"sb-127-auth-token",value:session(regularId),url:base}]);const out=await outsider.newPage();await out.goto(base+"/admin");await out.getByText("We couldn’t find that page",{exact:true}).waitFor();assert.equal(await out.getByText("Synthetic report for audit only").count(),0);await outsider.close();console.log("Non-admin denied with no report content PASS");
}finally{held?.();await browser?.close();app.kill();api.close();}
