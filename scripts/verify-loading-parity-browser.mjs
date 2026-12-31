// Loading screens (#499): Settings, Notifications, Articles and Export keep their title, frame and first controls in place while a slow server answers.
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const accounts={
  "10000000-0000-4000-8000-000000000001":"Judaism",
  "10000000-0000-4000-8000-000000000002":"Christianity",
  "10000000-0000-4000-8000-000000000003":"Islam",
};
const [jewish,christian]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}

let toolsOn=true;const writes=[];
// Matthew 17, 18 and 23. The ASV leaves out 17:21, 18:11 and 23:14.
const counts={17:27,18:35,23:39},own=new Map([[1703,{body:" \n"}],[1705,{body:"זֶה בְּנִי Οὗτός ἐστιν"}],[2314,{body:"My own verse"}]]);
const verses=chapter=>Array.from({length:counts[chapter]??0},(_,i)=>i+1).filter(number=>chapter!==18||number!==20).map(number=>({id:chapter*100+number,chapter_id:chapter,number,suffix:"",osis_id:`Matt.${chapter}.${number}`,omitted_in_base:number===21&&chapter===17,original_text:number===21&&chapter===17?"":"λόγος",
  verse_translations:[1811,2314].includes(chapter*100+number)?[]:[{body:`Standard text ${chapter}:${number}`,translation_id:1}]}));
const project={id:10,slug:"loading-fixture",title:"Loading fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");if(!path.pathname.endsWith("/user"))await sleep(500);
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": return send([]);
    case "books": return send([{id:1,work_id:1,slug:"matthew",title:"Matthew",osis_code:"Matt",sort_order:1,works:{title:"New Testament",language_code:"grc",sort_order:2},chapters:Object.keys(counts).map(number=>({number:Number(number)}))}]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      const bounds=params.getAll("number"),low=Number(bounds.find(x=>x.startsWith("gte."))?.slice(4)??1),high=Number(bounds.find(x=>x.startsWith("lte."))?.slice(4)??99),exact=Number(bounds.find(x=>x.startsWith("eq."))?.slice(3)||0);
      return send(Object.keys(counts).map(Number).filter(number=>exact?number===exact:number>=low&&number<=high).map(number=>({id:number,number})));
    }
    case "verses": {
      const many=params.get("chapter_id")?.match(/^in\.\((.*)\)$/)?.[1].split(",").map(Number);
      return send(many?many.flatMap(verses).slice(Number(params.get("offset")??0),Number(params.get("offset")??0)+Number(params.get("limit")??1000)):verses(n));
    }
    case "project_translation_settings": return send([{edition:"asv-1901",locked_at:null}]);
    case "project_verse_translations": if(req.method!=="GET")writes.push(req.method);return send(authorized?[...own].map(([verse_id,row])=>({verse_id,project_id:10,is_edited:true,...row})):[]);
    case "read_project_document": return send(authorized&&toolsOn?{canEdit:role==="owner",revision:0,body:[]}:null);
    case "list_project_alignments": return send([]);
    case "work_base_translations": return send([{work_id:1,translation_id:1}]);
    case "translations": return send([{id:1,slug:"web",title:"World English Bible"}]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4574",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  cwd:process.env.DRASHX_TEST_APP_ROOT??process.cwd(),
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});

const shots=process.env.DRASHX_SHOTS;
const project_="/projects/loading-fixture";
const routes=[["/settings","Settings",'[role="tablist"]'],["/review","Notifications",'nav[aria-label="Notification type"]'],[project_+"/articles","Articles",'section[aria-label="Project articles"]'],[project_+"/export","Export",'section[aria-labelledby="export-settings"]']];
// What a person sees of the page: its title, its frame and the first block under the title.
const layout=([title])=>{
 const main=[...document.querySelectorAll("main")].find(x=>x.getClientRects().length),h1=main?.querySelector("h1");
 if(!h1)return {title:null,frame:main?"untitled":null};
 const box=x=>{const r=x.getBoundingClientRect();return {left:Math.round(r.left),top:Math.round(r.top+scrollY),width:Math.round(r.width)};},row=[...main.children].find(x=>x.contains(h1)),body=row.nextElementSibling;
 // The first real block: a two-column page starts with its left column.
 const first=body&&["grid","flex"].includes(getComputedStyle(body).display)&&body.children.length?body.firstElementChild:body;
 return {title:h1.textContent,frame:box(main),h1:{...box(h1),width:0},first:first&&box(first),loading:main.getAttribute("aria-busy")==="true"||title!==h1.textContent};
};
let browser;const wrong=[];
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||await bundled.executablePath(),args:process.env.DRASHX_CHROMIUM_PATH?["--no-sandbox"]:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<1024,isMobile:width<768,colorScheme,serviceWorkers:"block",reducedMotion:width===320?"reduce":"no-preference"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  for(const [path,title,ready] of routes){
   const page=await c.newPage();page.setDefaultTimeout(20000);
   await page.addInitScript(()=>{window.__shift=0;new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.__shift+=entry.value;}).observe({type:"layout-shift",buffered:true});});
   await page.goto(base+path,{waitUntil:"commit"});
   await page.waitForFunction(()=>[...document.querySelectorAll("main .skeleton-slot")].some(x=>x.getClientRects().length));await page.waitForTimeout(250);
   const before=await page.evaluate(layout,[title]);
   // The right title from the first drawing, and nothing from the old header.
   assert.equal(before.title,title,`${path} ${width}`);assert.equal(before.loading,true,path+" is still loading");
   assert.doesNotMatch(await page.locator("body").innerText(),/^(Read|Projects|Library)$/m,"No retired header names");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"no sideways scroll while loading");
   if(shots)await page.screenshot({path:`${shots}/${title.toLowerCase()}-${width}-loading.png`});
   await page.locator(ready).filter({visible:true}).first().waitFor();await page.waitForTimeout(1500);
   const after=await page.evaluate(layout,[title]);
   // The header's placeholder is a pixel shorter than the header, so allow two.
   for(const part of ["frame","h1","first"])for(const side of ["left","top","width"])if(!(Math.abs(before[part]?.[side]-after[part]?.[side])<=2))wrong.push(`${path} ${width}: ${part} ${side} ${before[part]?.[side]} while loading, ${after[part]?.[side]} when ready`);
   const shift=await page.evaluate(()=>window.__shift);assert(shift<.02,`${path} ${width}: shift ${shift}`);
   if(shots)await page.screenshot({path:`${shots}/${title.toLowerCase()}-${width}-ready.png`});
   await page.close();
  }
  await c.close();console.log(width+"px title, frame and first block stay in place PASS");
 }));
 assert.deepEqual(wrong,[]);
}finally{await browser?.close();app.kill();api.close();}
