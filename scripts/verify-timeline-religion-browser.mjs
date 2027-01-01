// The timeline opens on the project's religion, then the reader's own, then everything (#695).
// Optimized build against a disposable loopback fixture; no hosted accounts or database.
// Build: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4582 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture npm run build
// Run: node --import tsx scripts/verify-timeline-religion-browser.mjs
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {emptyDraft} from "../lib/public-profile.ts";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const id="10000000-0000-4000-8000-000000000001",user={id,email:"timeline-fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),soon=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:soon}),"fixture"].join("."),refresh_token:"fixture",expires_at:soon,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const privacy={slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true};
const accepted=[{slug:"privacy",version:notice.version},{slug:"terms",version:"2026-12-14.2"},{slug:"acceptable-use",version:"2026-12-14.2"}],project={id:10,slug:"fixture-project",title:"Fixture project",owner_id:id};
let religion="",denomination="",hasProject=false,projectTradition=null;
const fixture=createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let owner=false;try{owner=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub===id;}catch{}
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 if(name==="user")return owner?send(user):send({message:"Not signed in"},401);
 if(name==="legal_documents")return send([privacy]);
 if(!owner)return send([]);
 if(name==="legal_acceptances")return send(accepted.filter(row=>["slug","version"].every(key=>!url.searchParams.has(key)||url.searchParams.get(key)==="eq."+row[key])));
 if(name==="profiles")return send([{id,full_name:"Fixture Writer",collaboration_name:"Fixture Writer",collaboration_revision:0,updated_at:"2026-01-01T00:00:00Z",details_prompted_at:"2026-01-01T00:00:00Z"}]);
 if(name==="public_profile_drafts")return send([{...emptyDraft,religion,denomination,show_religion:false}]);
 if(name==="project_members")return send(hasProject?[{project_id:10,user_id:id,role:"owner"}]:[]);
 if(name==="projects")return send(hasProject?[project]:[]);
 if(name==="project_browse_traditions")return send(hasProject?[{tradition:projectTradition,projects:{slug:project.slug}}]:[]);
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4582,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT)||4581,base="http://127.0.0.1:"+port;let server,browser;
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/research/resources")).ok;}catch{await sleep(100);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const open=async(signedIn,width=390)=>{const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"});if(signedIn)await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await context.newPage();page.setDefaultTimeout(15000);await page.goto(base+"/research/maps-timelines?view=timeline");
  const filter=page.getByRole("button",{name:/^Filter timeline/});await filter.waitFor().catch(async e=>{console.log(page.url(),(await page.locator("body").innerText()).slice(0,600));throw e;});return {context,page,filter};};
 const chosen=async(expected,signedIn=true)=>{const {context,page,filter}=await open(signedIn);assert.equal(await filter.getAttribute("aria-label"),expected==="All religions"?"Filter timeline":"Filter timeline, 1 on",expected);
  await filter.click();await page.getByRole("dialog",{name:"Filter"}).getByRole("group",{name:"Religion"}).locator("[aria-pressed=true]",{hasText:expected}).waitFor();return {context,page};};
 for(const [label,set,expected] of [
  ["the project's religion comes first",()=>{hasProject=true;projectTradition="judaism";religion="Christianity";},"Jewish"],
  ["without one, the reader's own",()=>{projectTradition=null;},"Christian"],
  ["also when it is Islam and there is no project",()=>{hasProject=false;religion="Islam";},"Islamic"],
  ["a religion without its own events shows all",()=>{religion="Buddhism";},"All religions"],
  ["nothing chosen shows all",()=>{religion="";},"All religions"]]){set();const {context}=await chosen(expected);await context.close();console.log(label+" PASS");}
 religion="Islam";{const {context}=await chosen("All religions",false);await context.close();console.log("visitors see all PASS");}
 // The reader's related passages stay inside the same religion (AUS-301).
 for(const [label,choice,signedIn,scope,newTestament] of [["Judaism","Judaism",true,"tanakh",false],["Christianity","Christianity",true,"bible",true],["Islam","Islam",true,"quran",false],["none chosen","",true,null,false],["a visitor","Christianity",false,null,false]]){
  religion=choice;hasProject=false;projectTradition=null;const context=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:"block"});if(signedIn)await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await context.addInitScript(()=>localStorage.setItem("drashx:reader-panel-tab","research"));
  const page=await context.newPage();page.setDefaultTimeout(15000);const asked=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/research/verse");await page.goto(base+"/read/isaiah/40");await page.locator('[id="Isa.40.3-commentary-trigger"]').click();
  const answer=await asked;assert.equal(new URL(answer.url()).searchParams.get("collection"),scope,label);const slugs=(await answer.json()).passages.map(p=>p.slug);assert.equal(slugs.some(slug=>["matthew","mark","luke","john"].includes(slug)),newTestament,label);assert.equal(slugs.length>0,scope!=="quran",label);
  await page.getByRole("complementary",{name:"Research panel"}).getByRole("button",{name:"Filter research"}).waitFor();await context.close();console.log("reader, "+label+": related passages PASS");
 }
 // On a phone, the Research tab leaves out what only another religion believes, until the reader asks for it.
 {religion="Christianity";const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await context.addInitScript(()=>localStorage.setItem("drashx:reader-panel-tab","research"));
  const page=await context.newPage();page.setDefaultTimeout(15000);await page.goto(base+"/read/genesis/1");await page.locator('[id="Gen.1.5-commentary-trigger"]').click();
  const research=page.getByRole("dialog",{name:"Research"}),timeline=research.getByRole("region",{name:"Timeline"}),filter=research.getByRole("button",{name:/^Filter research/}),other=research.getByRole("switch",{name:"Include other religions"});
  await research.getByRole("region",{name:"Related passages"}).waitFor();assert.equal(await timeline.count(),0,"another religion's beliefs are shown");
  await filter.click();assert.equal(await other.isChecked(),false);await other.check();await timeline.getByText("Council in heaven").waitFor();await timeline.getByText(/Traditional date · Jewish/).waitFor();assert.equal(await filter.getAttribute("aria-label"),"Filter research, 1 on");
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:process.env.DRASHX_SHOTS+"/research-religion-390.png"});
  await other.uncheck();await timeline.waitFor({state:"detached"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await context.close();console.log("phone Research keeps to the religion until asked PASS");}
 religion="Islam";
 // It is only a starting point: all religions stay one choice away.
 {const {context,page}=await chosen("Islamic");await page.getByRole("button",{name:"Clear filters"}).click();await page.keyboard.press("Escape");const lookup=page.getByRole("searchbox",{name:"Find an event or year"});await lookup.fill("Fall of Samaria");await lookup.press("Enter");await page.getByRole("heading",{name:"Fall of Samaria"}).first().waitFor();await context.close();console.log("the default can be cleared PASS");}
}finally{await browser?.close();if(server?.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.close();}
