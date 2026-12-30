// The manuscript outline (#159): sections linked to chapters and nested sections, saved and reopened, against a made-up project.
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

const seed=[{id:"a",parentId:null,sortOrder:0,title:"Part one"},{id:"b",parentId:"a",sortOrder:0,title:"מבוא לספר"}];
let stored={revision:1,body:seed},saves=0;
const project={id:10,slug:"outline-fixture",title:"Outline fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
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
  const input=async()=>{const chunks=[];for await(const chunk of req)chunks.push(chunk);return JSON.parse(Buffer.concat(chunks)||"{}");};
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": return send([]);
    case "books": return send([{id:1,work_id:1,slug:"joel",title:"Joel",osis_code:"Joel",sort_order:29,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[1,2,3,4].map(number=>({number}))}]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send([1,2,3,4].filter(number=>number>=low&&number<=high).map(number=>({id:number,number})));
    }
    case "verses": return send(Array.from({length:[0,20,27,5,21][n]??1},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`Joel.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:n===3&&i===0?"SPIRIT BOUNDARY TEXT":("Sample verse text "+(i+1)),translation_id:1}]})));
    case "work_base_translations": return send([{work_id:1,translation_id:1}]);
    case "translations": return send([{id:1,slug:"jps-1917",title:"JPS 1917"}]);
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"בְּרֵאשִׁית λόγος Fixture commentary",kind:"note",body:"The matching private commentary. בְּרֵאשִׁית λόγος %_",sort_order:0,author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "read_project_document": return send(authorized?{canEdit:role==="owner",...stored}:null);
    case "save_project_document": {
      const value=await input();assert.equal(value.p_kind,"outline");
      if(role!=="owner")return send({code:"42501",message:"Denied"},403);
      if(value.p_revision!==stored.revision)return send({code:"40001",message:"Changed"},409);
      stored={revision:stored.revision+1,body:value.p_body};saves++;return send(stored.revision);
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4576",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  cwd:process.env.DRASHX_TEST_APP_ROOT??process.cwd(),
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});

const shots=process.env.DRASHX_SHOTS;
const root=base+"/projects/outline-fixture",outline=root+"/tools/outline";
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||await bundled.executablePath(),args:process.env.DRASHX_CHROMIUM_PATH?["--no-sandbox"]:bundled.args});
 async function open(width,userId,colorScheme="light"){
  const c=await browser.newContext({viewport:{width,height:860},deviceScaleFactor:shots?2:1,hasTouch:width<1024,isMobile:width<768,colorScheme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  return {c,page,errors};
 }
 const fits=async page=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"no sideways scroll");
 for(const [width,scheme] of [[390,"light"],[768,"dark"],[1280,"light"]]){
  stored={revision:1,body:seed};const before=saves;
  const {c,page,errors}=await open(width,jewish,scheme);
  await page.goto(outline);
  const region=page.getByRole("region",{name:"Outline",exact:true}),part=region.getByRole("button",{name:/^Part one/}),save=region.getByRole("button",{name:"Save outline"});
  const button=name=>region.getByRole("button",{name,exact:true});
  await part.click();
  // A plan made before sections could be linked opens unchanged, with nothing to open yet.
  assert.equal(await region.getByRole("link",{name:/^Open/}).count(),0);assert.equal(await save.isDisabled(),true);
  for(const name of ["Add inside","Link chapter","Rename","Delete"]){const box=await button(name).boundingBox();assert(box.height>=44&&box.width>=44,name+" 44px");}
  // A section inside the selected one, in Greek.
  await button("Add inside").click();await region.getByLabel("New section inside").fill("  Λόγος   α ");await button("Add").click();
  await region.getByRole("button",{name:"Λόγος α",exact:true}).waitFor();
  // Link the section to a chapter; Cancel changes nothing.
  await button("Link chapter").click();await region.getByRole("combobox",{name:"Chapter"}).click();await page.getByRole("option",{name:"3",exact:true}).click();
  await fits(page);if(shots)await page.screenshot({path:`${shots}/outline-link-${width}.png`});
  await button("Cancel").click();assert.equal(await region.getByRole("link",{name:/^Open/}).count(),0);
  await button("Link chapter").click();await region.getByRole("combobox",{name:"Chapter"}).click();await page.getByRole("option",{name:"3",exact:true}).click();
  await region.locator("form").filter({has:page.getByRole("combobox",{name:"Chapter"})}).getByRole("button",{name:"Link chapter"}).click();
  await region.getByRole("button",{name:/^Part one\s*Joel 3$/}).waitFor();
  // Leaving with unsaved changes asks first, and staying keeps them.
  let asked=0;const stay=dialog=>{asked++;void dialog.dismiss();};page.on("dialog",stay);
  await region.getByRole("link",{name:"Open Joel 3"}).click();await page.waitForTimeout(400);assert.equal(asked,1);assert(page.url().endsWith("/tools/outline"));page.off("dialog",stay);
  await region.getByText("You have unsaved changes.").waitFor();
  await save.click();await page.getByText("Outline saved.").waitFor();assert.equal(saves,before+1);
  const {id,...child}=stored.body.find(x=>x.title==="Λόγος α");assert(id);assert.deepEqual(child,{parentId:"a",sortOrder:1,title:"Λόγος α"});
  assert.deepEqual(stored.body.find(x=>x.id==="a"),{...seed[0],book:"joel",chapter:3});assert.deepEqual(stored.body.find(x=>x.id==="b"),seed[1]);
  await fits(page);if(shots)await page.screenshot({path:`${shots}/outline-saved-${width}.png`});
  // It is still there after a reload, and opens the chapter in the editor.
  await page.reload();await region.getByRole("button",{name:/^Part one\s*Joel 3$/}).click();
  await region.getByRole("link",{name:"Open Joel 3"}).click();await page.waitForURL(u=>u.pathname.endsWith("/commentary/joel/3"));
  // Removing the link leaves the section as it was.
  await page.goto(outline);await region.getByRole("button",{name:/^Part one/}).click();await button("Change chapter").click();await button("Remove link").click();
  await save.click();await page.getByText("Outline saved.").waitFor();assert.deepEqual(stored.body.find(x=>x.id==="a"),seed[0]);
  assert.deepEqual(errors,[]);await c.close();
  console.log(width+"px outline: add inside, link, unsaved warning, save, reopen, open chapter and remove link PASS");
 }
 {// People who only read see the plan and its links, and cannot change it.
  stored={revision:4,body:[{...seed[0],book:"joel",chapter:2},seed[1]]};
  const {c,page}=await open(390,christian);await page.goto(outline);
  await page.getByRole("link",{name:"Open Joel 2"}).waitFor();await page.getByText("מבוא לספר").waitFor();
  assert.equal(await page.getByRole("button",{name:"Save outline"}).count(),0);assert.equal(await page.getByLabel("New section").count(),0);await fits(page);await c.close();
  console.log("Viewers read the outline and its links only PASS");
 }
}finally{await browser?.close();app.kill();api.close();}
