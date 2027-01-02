// Verify actual project-creation form, failed server action, and one-time focused error (GH #332).
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const actor="33200000-0000-4000-9000-000000000001", user={id:actor,email:"section-fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-12-30",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const exp=Math.floor(Date.now()/1000)+3600,session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const source={id:42,slug:"fixture-source",title:"Arabic fixture source",language_code:"ar",license:"public-domain",attribution:"Synthetic fixture only"};
const trail=[{id:51,slug:"root",title:"Root",kind:"part",depth:1},{id:52,slug:"chapter",title:"Chapter",kind:"chapter",depth:2}];
const attempted=[];
let databaseWrites=0;
const api=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 const send=(data,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(data));};
 const input=async()=>{const parts=[];for await(const part of req)parts.push(part);return JSON.parse(Buffer.concat(parts).toString()||"{}");};
 let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 switch(name){
  case "user":return id===actor?send(user):send({message:"Not signed in"},401);
  case "legal_documents":return send(legal);
  case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
  case "profiles":return send(id===actor?[{id:actor,full_name:"Section Fixture",details_prompted_at:"2026-01-01"}]:[]);
  case "works":return send(url.searchParams.get("slug")==="eq.fixture-source"?[source]:[]);
  case "read_section_path":{const v=await input();return send(v.p_work_id===42&&JSON.stringify(v.p_slugs)===JSON.stringify(["root","chapter"])?trail:[]);}
  case "sections":return send([]);
  case "section_texts":return send([{language_code:"ar",direction:"rtl",body:"نص للاختبار"}]);
  case "section_translation_capability":{const v=await input();return send(v.p_section===52);}
  case "create_section_translation_project":{const v=await input();attempted.push({...v,id});return send({code:"XX000",message:"Disposable simulated write failure"},400);}
  case "projects":if(req.method==="POST")databaseWrites++;return send([]);
  default:return send([]);
 }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4576),base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<90&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||await bundled.executablePath(),args:process.env.DRASHX_CHROMIUM_PATH?["--no-sandbox"]:bundled.args});
 for(const width of [320,390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:560},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/projects/new?sectionWork=fixture-source&sectionPath=root%2Fchapter");
  await page.getByText("Starting source: Arabic fixture source · Chapter",{exact:true}).waitFor();
  const title="Failed section "+width;await page.getByLabel("Project name",{exact:true}).fill(title);
  const count=attempted.length;await page.getByRole("button",{name:"Create project",exact:true}).click();
  const error=page.getByText("The project could not be saved. Try again.",{exact:false});await error.waitFor();
  await page.waitForFunction(()=>{const active=document.activeElement;return active?.getAttribute("tabindex")==="-1"&&active.textContent.includes("The project could not be saved.")&&!new URL(location.href).searchParams.has("saveFailed");});
  const rect=await error.boundingBox();assert(rect&&rect.y>=0&&rect.y+rect.height<=560,"save error is in view");
  assert.equal(attempted.length,count+1);assert.equal(attempted.at(-1).p_section,52);assert.equal(attempted.at(-1).p_title,title);assert.equal(attempted.at(-1).id,actor);assert.equal(databaseWrites,0);
  const u=new URL(page.url());assert.equal(u.searchParams.get("sectionWork"),"fixture-source");assert.equal(u.searchParams.get("sectionPath"),"root/chapter");assert.equal(u.searchParams.get("error"),"save");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.reload();await error.waitFor();await page.waitForTimeout(250);
  assert(!await page.evaluate(()=>document.activeElement?.textContent?.includes("The project could not be saved.")&&document.activeElement?.getAttribute("tabindex")==="-1"),"reload must not steal focus again");
  assert.deepEqual(errors,[]);await c.close();
  console.log(width+"px actual section project failure preserves source, focuses visible one-time message, reload quiet, no writes PASS");
 }
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
