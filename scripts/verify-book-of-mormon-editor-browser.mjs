import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {readFileSync} from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const accounts={
  "10000000-0000-4000-8000-000000000001":"Latter-day Saint",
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

// DRASHX_BOM_TRANSLATE=1: the database has this collection switched on for editing (#502).
const translating=process.env.DRASHX_BOM_TRANSLATE==="1";let edition=null,edited=null;
const notes=[];
const writes=[];
const bom=JSON.parse(readFileSync("data/texts/book-of-mormon/1-nephi.json","utf8"));
const project={id:10,slug:"bom-fixture",title:"Book of Mormon QA fixture",owner_id:jewish,created_at:"2026-01-01"};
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
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": return send([]);
    case "books": return send([{id:69,work_id:7,slug:"1-nephi",title:"1 Nephi",osis_code:"1Ne",sort_order:1,works:{title:"Book of Mormon",language_code:"en",sort_order:3},chapters:Array.from({length:22},(_,i)=>({number:i+1}))}]);
    case "project_books": return send([{book_id:69}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:100+n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send(Array.from({length:22},(_,i)=>i+1).filter(number=>number>=low&&number<=high).map(number=>({id:100+number,number})));
    }
    case "verses": {
      let chapter=Number(params.get("chapter_id")?.slice(3))-100||1;
      const rows=bom.verses.filter(v=>v.chapter===chapter).map(v=>({id:chapter*1000+v.number,number:v.number,suffix:"",osis_id:v.osisId,original_text:v.original,verse_translations:[{body:v.translation,translation_id:77}]}));
      const wanted=Number(params.get("id")?.slice(3));return send(wanted? rows.filter(v=>v.id===wanted):rows);
    }
    case "work_base_translations": return send([{work_id:7,translation_id:77,translations:{title:"Book of Mormon, 1920 edition"}}]);
    case "translations": return send([{id:77,slug:"bom-1920",title:"Book of Mormon, 1920 edition"}]);
    case "named_project_translations_available": return send(true);
    case "my_project_named_translations": return send({editable:id===jewish,items:translating?[{workId:7,workSlug:"book-of-mormon",workTitle:"Book of Mormon",editionId:edition?18:null,name:edition,revision:edition?1:0,baseEdition:"standard",originalSlug:"bom-1920",legacy:false,consistent:true}]:[]});
    case "translation_draft_recovery_available": return send(translating);
    case "project_translation_settings": return send(translating?[{edition:"standard",locked_at:edited?"2026-01-02T00:00:00Z":null}]:[]);
    case "project_verse_translations": return send(edited?[edited]:[]);
    case "studio_save_named_translation_checked": {
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const info=JSON.parse(Buffer.concat(chunks));writes.push(info);
      if(!translating||role!=="owner")return send({code:"42501",message:"Denied"},403);
      edition??=info.p_name;edited={verse_id:info.p_verse,body:info.p_body,is_edited:true,base_edition:"standard",updated_at:"2026-01-02T00:00:00Z"};return send(18);
    }
    case "commentaries": return send(authorized?notes.filter(n=>!params.has("id")||n.id===Number(params.get("id").slice(3))):[]);
    case "studio_save_commentary":
    case "studio_insert_commentary": {
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));writes.push(info);
      if(!authorized||role!=="owner"||info.p_project!==10||info.p_verse!==1001)return send({code:"42501",message:"Denied"},403);
      notes.push({id:200,project_id:10,verse_id:1001,author_id:id,title:info.p_title,body:info.p_body,body_doc:info.p_document,kind:info.p_style,sort_order:0,commentary_footnotes:info.p_notes,project_commentary_discussions:[]});
      return send(200);
    }
    case "chapter_intro_articles": return send([]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4877,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4878",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  cwd:process.env.DRASHX_TEST_APP_ROOT??process.cwd(),
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_NAMED_TRANSLATIONS_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});






let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,actor] of [[390,jewish],[1280,christian]]){
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  if(translating){
   await page.goto(base+"/projects/bom-fixture/commentary/1-nephi/1");
   const verse=page.locator("article[id='1Ne.1.1']");await verse.waitFor();
   const edit=verse.getByRole("button",{name:"Edit translation for 1 Nephi 1:1",exact:true});
   assert.equal(await page.getByText("Translation editing is not yet available for this text.",{exact:false}).count(),0);
   if(actor===jewish){
    await verse.getByRole("button",{name:/Open commentary for 1 Nephi 1:1/}).focus();await edit.press("Enter");const dialog=page.getByRole("dialog").filter({visible:true});
    await dialog.getByRole("textbox",{name:"Edited translation name"}).fill("My Nephi");await dialog.getByRole("button",{name:"Continue editing",exact:true}).click();
    const field=page.getByRole("textbox",{name:"English translation",exact:true});assert.match(await field.innerText()||await field.inputValue(),/goodly parents/i);
    await field.fill("I, Nephi, was born of good parents.");
    if(process.env.DRASHX_BOM_SHOT)await page.screenshot({path:process.env.DRASHX_BOM_SHOT});
    await page.getByRole("button",{name:"Save translation",exact:true}).click();await page.getByText("Translation saved.",{exact:true}).first().waitFor();
    assert.deepEqual([writes[0].p_work,writes[0].p_name,writes[0].p_book,writes[0].p_verse,writes[0].p_edition,writes[0].p_expected_updated_at],[7,"My Nephi","1-nephi",1001,"standard",null]);
    await page.reload();
   }else assert.equal(await edit.count(),0);
   await verse.getByText("I, Nephi, was born of good parents.",{exact:true}).first().waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await c.close();
   console.log(width+"px switched on: "+(actor===jewish?"owner names and saves a Book of Mormon translation":"viewer reads it and cannot edit")+" PASS");continue;
  }
  if(process.argv.includes("--verify-browse")) {
    await page.goto(base+"/browse?tradition=all");
    const lds=page.getByRole("list",{name:"Religions"}).getByRole("link",{name:"Latter Day Saints",exact:true});
    await lds.waitFor();
    assert.equal(await lds.getAttribute("href"),"/browse?tradition=latter-day-saint");
    await lds.click();
    await page.waitForURL(base+"/browse?tradition=latter-day-saint");
    await page.getByRole("link",{name:"Book of Mormon",exact:true}).click();
    await page.waitForURL(base+"/browse/book-of-mormon");
    const list=page.getByRole("list",{name:"Books"});
    await list.getByRole("link",{name:"1 Nephi",exact:true}).waitFor();
    assert.equal(await list.getByRole("link").count(),15);
    assert.equal(await page.getByRole("list",{name:"Available text"}).count(),0);
    await list.getByRole("link",{name:"1 Nephi",exact:true}).click();
    await page.waitForURL(base+"/browse/book-of-mormon/1-nephi");
    const chapters=page.getByRole("list",{name:"Chapters"});
    await chapters.waitFor();
    assert.equal(await chapters.getByRole("link").count(),22);
    assert.equal(await chapters.getByRole("link",{name:"1 Nephi 1",exact:true}).getAttribute("href"),"/read/1-nephi/1");
    console.log(width+"px canonical LDS religion → Book of Mormon → 1 Nephi → chapters PASS");
  }
  const url=base+"/projects/bom-fixture/commentary/1-nephi/1";
  if(width<768){
   // A tap at the very moment the page learns it is on a phone must still open the panel (#734).
   const early=await c.newPage();early.setDefaultTimeout(8000);
   await early.addInitScript(()=>{const listen=MediaQueryList.prototype.addEventListener;MediaQueryList.prototype.addEventListener=function(...args){
    const trigger=document.querySelector('[id="1Ne.1.1-commentary-trigger"]');
    if(trigger&&!window.__tapped&&Object.keys(trigger).some(key=>key.startsWith("__reactProps"))){window.__tapped=true;trigger.click();}
    return listen.apply(this,args);};});
   await early.goto(url);await early.waitForFunction(()=>window.__tapped);await early.waitForTimeout(800);
   assert(await early.getByRole("dialog",{name:"Commentary"}).isVisible(),"the first tap after loading did not open Commentary");await early.close();
   console.log("390px first tap during page start opens Commentary PASS");
  }
  await page.goto(url);
  const verse=page.locator("article[id='1Ne.1.1']");
  await verse.waitFor();
  assert.match(await verse.innerText(),/goodly parents/i);
  assert.equal(await verse.getByRole("button",{name:/Edit translation/}).count(),0);
  assert.equal(await page.getByText("Translation editing is temporarily unavailable. Reload to check the edition.",{exact:true}).count(),0);
  if(actor===jewish) {
    await verse.getByText("Translation editing is not yet available for this text. You can still add commentary.",{exact:true}).waitFor();
  } else {
    assert.equal(await verse.getByText("Translation editing is not yet available for this text. You can still add commentary.",{exact:true}).count(),0);
  }
  const open=verse.getByRole("button",{name:/Open commentary for 1 Nephi 1:1/});
  await open.click();
  const noteText="Synthetic BOM QA note — editable commentary only";
  if(actor===jewish){
   const add=page.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true});
   await add.waitFor();
   const row=page.locator("[data-commentary-heading]").filter({visible:true}),title=row.getByRole("heading",{name:/1 Nephi 1:1$/});
   // Measured in one go: the panel can still be settling, and two separate reads would catch it in two places.
   const [heading,target]=await title.evaluate((element,button)=>[element,button].map(item=>{const {x,y,width,height}=item.getBoundingClientRect();return {x,y,width,height};}),await add.elementHandle());
   assert.equal(await add.count(),1);
   assert(target.height>=44&&Math.abs(heading.y+heading.height/2-target.y-target.height/2)<3&&target.x>heading.x+heading.width,"Add commentary sits beside the verse (#721)");
   // At double text size the phone panel must wrap, not run off the side (#731).
   if(width<700){await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});await page.waitForTimeout(250);
    for(const [part,box] of [["heading",page.locator("dialog[open] [data-studio-sheet-heading]")],["project",page.locator("dialog[open] [data-studio-project-context]")],["Add commentary",add]]){const b=await box.boundingBox();assert(b.x>=0&&b.x+b.width<=width+1,part+" runs off the screen at double text size");}
    await page.evaluate(()=>{document.documentElement.style.fontSize="";});await page.waitForTimeout(250);}
   await add.click();
   const editor=page.getByRole("region",{name:"Add commentary editor"});
   await editor.waitFor();
   await editor.getByRole("textbox",{name:"Commentary",exact:true}).fill(noteText);
   await editor.getByRole("button",{name:"Save commentary"}).click();
   await page.locator("#commentary-200").getByText(noteText,{exact:true}).waitFor();
   assert.equal(writes.length,1);
   assert.equal(writes[0].p_verse,1001);
   assert.equal(writes[0].p_project,10);
   assert.equal(writes[0].p_body,noteText);
   assert.equal(writes[0].p_document.type,"doc");
   console.log("390px owner saved note via real UI and signed-in server action + synthetic RPC");
  }else{
   await page.locator("#commentary-200").getByText(noteText,{exact:true}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true}).count(),0);
   console.log("1280px viewer reads saved verse note but cannot add commentary");
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  await c.close();
 }
 assert.equal(writes.length,1);
 if(!translating)console.log("PASS real signed-in editor 1 Nephi verse-linked commentary owner save, viewer read-only, 390/1280.");
}finally{await browser?.close();app.kill();api.close();}
