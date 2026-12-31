// Project glossary (#184): add, edit, search and remove terms, against a made-up project that keeps what is saved.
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

let toolsOn=true,glossary={revision:0,body:[]};const saves=[];
const project={id:10,slug:"glossary-fixture",title:"Glossary fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "read_project_document": return send(authorized&&toolsOn?{canEdit:role==="owner",...glossary}:null);
    case "save_project_document": {
      const value=await input();saves.push({id,...value});
      if(role!=="owner")return send({code:"42501",message:"Project tools unavailable"},403);
      if(value.p_revision!==glossary.revision)return send({code:"40001",message:"Project document changed"},409);
      glossary={revision:glossary.revision+1,body:value.p_body};return send(glossary.revision);
    }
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
const address=base+"/projects/glossary-fixture/tools/glossary";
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
 const {default:axe}=await import("axe-core");
 for(const [width,scheme,rtl] of [[320,"dark",true],[390,"light",false],[768,"dark",false],[1280,"light",false]]){
  glossary={revision:0,body:[]};
  const {c,page,errors}=await open(width,jewish,scheme);if(rtl)await page.addInitScript(()=>addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";}));
  const main=page.locator("main:visible"),field=name=>main.getByRole("textbox",{name}),rows=main.locator("li").filter({has:page.getByRole("button",{name:/^Edit /})});
  await page.goto(address);await main.getByText("No terms yet.").waitFor();await page.waitForTimeout(600);
  const add=main.getByRole("button",{name:"Add term"});
  const focused=name=>page.waitForFunction(name=>(document.activeElement?.getAttribute("aria-label")??document.activeElement?.textContent)===name,name);
  async function enter(term,translation,extra={}){
    await add.focus();await page.keyboard.press("Enter");await field(/^Original term/).waitFor();
    assert(await field(/^Original term/).evaluate(el=>el===document.activeElement),"the first box is ready to type in");
    await page.keyboard.insertText(term);await page.keyboard.press("Tab");await page.keyboard.insertText(translation);
    for(const [name,value] of Object.entries(extra))await field(new RegExp("^"+name)).fill(value);
  }
  await enter("חֶסֶד","steadfast love; kindness",{Tags:"Psalms, ספר תהילים, psalms",Note:"Not mercy alone.\nראו תהלים קלו"});
  await fits(page);for(const button of await main.getByRole("button").all()){const box=await button.boundingBox();if(box)assert(box.height>=44&&box.width>=44,"44px "+await button.getAttribute("aria-label"));}
  if(shots)await page.screenshot({path:`${shots}/glossary-form-${width}.png`,fullPage:true});
  await page.keyboard.press("Tab");await main.getByRole("button",{name:"Save term"}).focus();await page.keyboard.press("Enter");await rows.nth(0).waitFor();
  assert.deepEqual(glossary.body.map(({id,...rest})=>rest),[{term:"חֶסֶד",translation:"steadfast love; kindness",locale:"he",context:null,caseRule:"ignore",note:"Not mercy alone.\nראו תהלים קלו",tags:["Psalms","ספר תהילים"]}]);
  await focused("Add term");
  assert.equal(await rows.nth(0).locator('bdi[lang="he"]').first().getAttribute("dir"),"rtl");assert.equal(await rows.nth(0).getByRole("list",{name:"Tags"}).getByRole("listitem").count(),2);
  await enter("λόγος","word");await main.getByRole("button",{name:"Save term"}).click();await rows.nth(1).waitFor();
  // The same term again is refused in plain words, and what was typed stays.
  await enter("חֶסֶד","mercy");await main.getByRole("button",{name:"Save term"}).click();await main.getByText("This term is already in the glossary for that language and context.",{exact:false}).waitFor();
  assert.equal(await field(/^Translation/).inputValue(),"mercy");await main.getByRole("button",{name:"Cancel"}).click();await focused("Add term");
  // Search reads terms without points, translations, notes and tags, and never the hidden id.
  const search=main.getByRole("searchbox",{name:"Search terms"}).or(main.getByRole("textbox",{name:"Search terms"}));
  for(const [query,count] of [["חסד",1],["KINDNESS",1],["alone",1],["תהילים",1],["ΛΟΓΟΣ",1],["word",1],[glossary.body[0].id.slice(0,8),0],["",2]]){
    await search.fill(query);await page.waitForFunction(n=>[...document.querySelectorAll("main")].find(x=>x.getClientRects().length).querySelectorAll('button[aria-label^="Edit "]').length===n,count);
  }
  // Edit, then remove after confirming.
  await main.getByRole("button",{name:"Edit חֶסֶד"}).click();assert.equal(await field(/^Tags/).inputValue(),"Psalms, ספר תהילים");
  await field(/^Tags/).fill("Law");await field(/^Translation/).fill("covenant love");await main.getByRole("button",{name:"Save term"}).click();await main.getByText("covenant love").waitFor();await focused("Edit חֶסֶד");
  assert.deepEqual(glossary.body[0].tags,["Law"]);assert.match(glossary.body[0].note,/קלו/);
  await page.evaluate(axe.source);assert.deepEqual(await main.evaluate(async el=>(await globalThis.axe.run(el)).violations.map(v=>v.id+": "+v.nodes[0].html.slice(0,160))),[]);
  await fits(page);if(shots)await page.screenshot({path:`${shots}/glossary-list-${width}.png`});
  await main.getByRole("button",{name:"Delete λόγος"}).click();const dialog=page.getByRole("dialog",{name:"Delete this term?"}).or(page.getByRole("alertdialog",{name:"Delete this term?"}));
  await dialog.getByRole("button",{name:"Cancel"}).click();assert.equal(glossary.body.length,2);
  await main.getByRole("button",{name:"Delete λόγος"}).click();await dialog.getByRole("button",{name:"Delete term"}).click();await page.waitForFunction(()=>!document.querySelector('button[aria-label="Delete λόγος"]'));assert.equal(glossary.body.length,1);
  // Someone else saves first: nothing is overwritten and the typing stays.
  glossary={revision:glossary.revision+1,body:[...glossary.body,{id:"other",term:"תּוֹרָה",translation:"teaching",locale:"he",context:null,caseRule:"ignore"}]};const kept=structuredClone(glossary);
  await enter("שָׁלוֹם","peace");await main.getByRole("button",{name:"Save term"}).click();await main.getByText("Someone else changed this list.",{exact:false}).waitFor();
  assert.deepEqual(glossary,kept);assert.equal(await field(/^Original term/).inputValue(),"שָׁלוֹם");
  await page.reload();await main.getByText("teaching").waitFor();assert.equal(await rows.count(),2);
  assert.deepEqual(errors,[]);await c.close();console.log(width+"px add, edit, search, remove and concurrent save PASS");
 }
 {// People who only read see the terms and no way to change them.
  const before=saves.length,{c,page}=await open(390,christian),main=page.locator("main:visible");await page.goto(address);await main.getByText("covenant love").waitFor();await page.waitForTimeout(600);
  assert.equal(await main.getByRole("button",{name:/^(Add|Edit|Delete)/}).count(),0);await main.getByRole("list",{name:"Tags"}).getByText("Law").waitFor();
  assert.equal(saves.length,before);if(shots)await page.screenshot({path:shots+"/glossary-viewer-390.png"});await c.close();
 }
 {// Someone outside the project, and a project with tools switched off, get nothing.
  const outside=await open(1280,Object.keys(accounts)[2]);await outside.page.goto(address);await outside.page.waitForTimeout(600);assert.equal(await outside.page.getByText("covenant love").count(),0);await outside.c.close();
  toolsOn=false;const off=await open(1280,jewish);await off.page.goto(address);await off.page.waitForTimeout(600);assert.equal(await off.page.getByText("covenant love").count(),0);await off.c.close();
 }
 console.log("Viewers, outsiders and switched-off projects PASS");
}finally{await browser?.close();app.kill();api.close();}
