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
const translating=true;let edition=null,edited=null,baseEdition="standard",abbreviation=null,editionYear=null;
const notes=[];
const writes=[];
const bom=JSON.parse(readFileSync("data/texts/tanakh/genesis.json","utf8"));
const project={id:10,slug:"dxt-fixture",title:"DXT Base QA fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const payload=async()=>{const chunks=[];for await(const c of req)chunks.push(c);return JSON.parse(Buffer.concat(chunks));};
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
    case "books": return send([{id:69,work_id:1,slug:"genesis",title:"Genesis",osis_code:"Gen",sort_order:1,works:{title:"Hebrew Bible",language_code:"he",sort_order:0},chapters:Array.from({length:50},(_,i)=>({number:i+1}))}]);
    case "project_books": return send([{book_id:69}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:100+n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send(Array.from({length:50},(_,i)=>i+1).filter(number=>number>=low&&number<=high).map(number=>({id:100+number,number})));
    }
    case "verses": {
      let chapter=Number(params.get("chapter_id")?.slice(3))-100||1;
      const rows=bom.verses.filter(v=>v.chapter===chapter).map(v=>({id:chapter*1000+v.number,number:v.number,suffix:"",osis_id:v.osisId,original_text:v.original,verse_translations:[{body:v.translation,translation_id:77}]}));
      const wanted=Number(params.get("id")?.slice(3));return send(wanted? rows.filter(v=>v.id===wanted):rows);
    }
    case "work_base_translations": return send([{work_id:1,translation_id:77,translations:{title:"JPS 1917"}}]);
    case "translations": return send([{id:77,slug:"jps-1917",title:"JPS 1917"}]);
    case "named_project_translations_available": return send(true);
    case "my_project_named_translations": return send({editable:id===jewish,metadataAvailable:true,items:translating?[{workId:1,workSlug:"tanakh",workTitle:"Hebrew Bible",editionId:edition?18:null,name:edition,revision:edition?1:0,baseEdition,originalSlug:baseEdition==="dxt-2026"?"dxt-2026":"jps-1917",legacy:false,consistent:true,abbreviation,editionYear}]:[]});
    case "translation_draft_recovery_available": return send(translating);
    case "editable_translation_works": return send([{work:"tanakh",translation:"jps-1917"}]);
    case "project_translation_settings": return send(translating?[{edition:baseEdition,locked_at:edited?"2026-01-02T00:00:00Z":null}]:[]);
    case "project_dxt_base_available": return send(role==="owner"&&!edited);
    case "choose_project_translation": {const data=await payload();if(role!=="owner"||edited)return send(false);baseEdition=data.p_edition;return send(true);}
    case "project_dxt_base_chapter": {const data=await payload();const chapter=data.p_chapter-100;if(!authorized||baseEdition!=="dxt-2026")return send(null);return send({chapterId:data.p_chapter,editionSlug:"dxt-2026",verses:bom.verses.filter(v=>v.chapter===chapter).map(v=>({verseId:chapter*1000+v.number,osisId:v.osisId,sourceUnitKey:"dxt-fixture:"+v.osisId,sourceRef:"Genesis "+chapter+":"+v.number,body:"DXT fixture verse "+v.number,notes:v.number===1?[{id:"source-note-1",ordinal:1,label:"a",title:"Source note title",sourceId:null,anchor:null,type:"historical-context",body:"Inherited DXT source note.",sources:["Fixture source"]}]:[]}))});}
    case "project_verse_translations": return send(edited?[edited]:[]);
    case "studio_save_named_translation_metadata_checked":
    case "studio_save_named_translation_checked": {
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const info=JSON.parse(Buffer.concat(chunks));writes.push(info);
      if(!translating||role!=="owner")return send({code:"42501",message:"Denied"},403);
      edition??=info.p_name;abbreviation=info.p_abbreviation??null;editionYear=info.p_edition_year??null;edited={verse_id:info.p_verse,body:info.p_body,is_edited:true,base_edition:baseEdition,updated_at:"2026-01-02T00:00:00Z"};return send(18);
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
try {
 let ready=false;
 for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}
 assert(ready);browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280]){
   edition=null;edited=null;baseEdition="standard";abbreviation=null;editionYear=null;writes.length=0;
   const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
   const page=await c.newPage();page.setDefaultTimeout(20000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
   const route=base+"/projects/dxt-fixture/commentary/genesis/1";await page.goto(route);
   const verse=page.locator("article[id='Gen.1.1']");await verse.waitFor();
   const options=page.getByRole("button",{name:"Reader options",exact:true}).filter({visible:true});
   const badge=()=>page.locator('[data-reader-active="true"] [data-reader-translation-badge]').first();await badge().waitFor();assert.equal(await badge().innerText(),"JPS 1917");
   await options.first().click();
   const selector=page.getByRole("combobox",{name:"Base translation",exact:true});
   await selector.waitFor();await selector.click();await page.getByRole("option",{name:"DrashX Translation (DXT 2026)",exact:true}).click();
   await page.waitForFunction(()=>document.body.innerText.includes("DXT fixture verse 1"));
   assert.equal(baseEdition,"dxt-2026");await page.keyboard.press("Escape");
   await verse.getByText("DXT fixture verse 1",{exact:true}).first().waitFor();assert.equal(await badge().innerText(),"DXT");
   const sourceNotes=verse.getByText("DXT 2026 source notes (1)",{exact:true});await sourceNotes.waitFor();await sourceNotes.click();
   await verse.getByText("Inherited DXT source note.",{exact:true}).waitFor();
   const edit=verse.getByRole("button",{name:"Edit translation for Genesis 1:1",exact:true});
   await edit.press("Enter");
   const dialog=page.getByRole("dialog").filter({visible:true});
   await dialog.getByRole("textbox",{name:"Edited translation name"}).fill("My Genesis");
   if(width>=768){await dialog.getByRole("button",{name:/Expand edition details/i}).click();await dialog.getByRole("textbox",{name:"Abbreviation",exact:true}).fill("MGT");await dialog.getByRole("textbox",{name:"Edition year",exact:true}).fill("2026");}
   await dialog.getByRole("button",{name:"Continue editing",exact:true}).click();
   const field=page.getByRole("textbox",{name:"English translation",exact:true});
   assert.match(await field.innerText()||await field.inputValue(),/DXT fixture verse 1/);
   await field.fill("My edited Genesis verse.");
   await page.getByRole("button",{name:"Save translation",exact:true}).click();
   await page.getByText("Translation saved.",{exact:true}).first().waitFor();
   assert.equal(writes[0].p_edition,"dxt-2026");assert.equal(writes[0].p_body,"My edited Genesis verse.");
   await page.reload();await verse.getByText("My edited Genesis verse.",{exact:true}).first().waitFor();assert.equal(await badge().innerText(),width>=768?"MGT 2026":"My Ge…");assert.match(await options.first().getAttribute("title"),/My Genesis/);
   await options.first().click();
   await page.getByRole("dialog",{name:"Reader options",exact:true}).waitFor();
   await page.waitForTimeout(500);assert.equal(await selector.count(),0,"Locked project must not show base selector");
   await page.keyboard.press("Escape");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
   await c.close();console.log(width+"px: owner chooses DXT, inherits source notes, saves named edit, locked selector hidden PASS");
 }
 const c=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:"block"});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await c.addCookies([{name:"sb-127-auth-token",value:session(christian),url:base}]);const page=await c.newPage();
 await page.goto(base+"/projects/dxt-fixture/commentary/genesis/1");
 const verse=page.locator("article[id='Gen.1.1']");await verse.getByText("My edited Genesis verse.",{exact:true}).first().waitFor();
 assert.equal(await verse.getByRole("button",{name:/Edit translation/}).count(),0);await c.close();console.log("Viewer reads DXT project without editing PASS");
}finally{await browser?.close();app.kill();api.close();}
