import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import {defaultsForExport} from "../lib/project-export-options.ts";
import { createServer } from "node:http";
import {readFileSync} from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const accounts={
  "10000000-0000-4000-8000-000000000001":"Islam",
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

const notes=[];
const writes=[];
const bom=JSON.parse(readFileSync("data/texts/quran/al-baqarah.json","utf8"));
const project={id:10,slug:"quran-fixture",title:"Quran QA fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 2;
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
    case "books": return send(params.has("slug")&&params.get("slug")!=="eq.al-baqarah"?[]:[{id:69,work_id:7,slug:"al-baqarah",title:"Al-Baqarah",osis_code:"S002",sort_order:2,works:{title:"Quran",language_code:"ar",sort_order:3},chapters:[{number:2}]}]);
    case "project_books": return send([{book_id:69}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:100+n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send([2].filter(number=>number>=low&&number<=high).map(number=>({id:100+number,number})));
    }
    case "verses": {
      let chapter=Number(params.get("chapter_id")?.slice(3))-100||2;
      const rows=bom.verses.filter(v=>v.chapter===chapter).map(v=>({id:chapter*1000+v.number,number:v.number,suffix:"",osis_id:v.osisId,original_text:v.original,verse_translations:[{body:v.translation,translation_id:77}]}));
      const wanted=Number(params.get("id")?.slice(3));return send(wanted? rows.filter(v=>v.id===wanted):rows);
    }
    case "work_base_translations": return send([{work_id:7,translation_id:77,translations:{title:"ClearQuran (Allah Edition, 2026)"}}]);
    case "translations": return send([{id:77,slug:"clearquran-allah-2026",title:"ClearQuran (Allah Edition, 2026)"}]);
    case "named_project_translations_available": return send(true);
    case "my_project_named_translations": return send({editable:true,items:[]});
    case "commentaries": return send(authorized?notes.filter(n=>!params.has("id")||n.id===Number(params.get("id").slice(3))):[]);
    case "studio_save_commentary":
    case "studio_insert_commentary": {
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));writes.push(info);
      if(!authorized||role!=="owner"||info.p_project!==10||info.p_verse!==2001)return send({code:"42501",message:"Denied"},403);
      notes.push({id:200,project_id:10,verse_id:2001,author_id:id,title:info.p_title,body:info.p_body,body_doc:info.p_document,kind:info.p_style,sort_order:0,commentary_footnotes:info.p_notes,project_commentary_discussions:[]});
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
 browser=await chromium.launch(process.env.DRASHX_QURAN_CHROMIUM?{executablePath:process.env.DRASHX_QURAN_CHROMIUM,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]}:{executablePath:await bundled.executablePath(),args:bundled.args});
 if(process.argv.includes("--verify-lookup")){
  for(const width of [320,390,768,1280]){
   const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   const page=await c.newPage();page.setDefaultTimeout(20000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/browse/quran");
   const list=page.getByRole("list",{name:"Surahs"}),field=page.getByRole("searchbox",{name:"Find a surah or ayah"});
   await field.waitFor();assert.equal(await list.getByRole("link").count(),114);
   if(width===320||width===390){
    for(const direction of ["ltr","rtl"]){
     await page.evaluate(dir=>{document.documentElement.style.fontSize="200%";document.documentElement.dir=dir;},direction);
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+" "+direction+" Quran browse 200% horizontal overflow");
    }
    await page.evaluate(()=>{document.documentElement.style.fontSize="";document.documentElement.dir="ltr";});
   }
   for(const query of ["Al Baqara","البقرة","The Cow","2","٢"]){
    await field.fill(query);
    await list.getByRole("link",{name:/^2 Al-Baqarah Cow/}).waitFor();
    assert.equal(await list.getByRole("link").count(),1);
    assert.equal(await list.getByRole("link").first().getAttribute("href"),"/read/al-baqarah/2");
   }
   await field.fill("2:287");await list.getByText(/No matching surah or ayah/).waitFor();
   await field.fill("٢:٢٥٥-٢٥٦");
   await list.getByRole("link").first().waitFor();
   assert.equal(await list.getByRole("link").first().getAttribute("href"),"/read/al-baqarah/2?v=255-256");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await field.press("Enter");
   await page.waitForURL(url=>url.pathname==="/read/al-baqarah/2"&&url.searchParams.get("v")==="255-256");
   await page.locator("article[id='S002.2.255']").waitFor();
   const search=page.getByRole("combobox",{name:"Search DrashX"});
   await search.fill("2:255");await page.getByRole("option",{name:/Al-Baqarah 2:255/}).first().waitFor();await search.press("Enter");
   await page.waitForURL(url=>url.pathname==="/read/al-baqarah/2"&&url.searchParams.get("v")==="255");
   await page.getByRole("button",{name:/Choose book and chapter: Al-Baqarah/}).filter({visible:true}).first().click();
   const picker=page.getByRole("searchbox",{name:"Find a surah or ayah"});
   await picker.fill("2:1");await picker.press("Enter");
   await page.waitForURL(url=>url.pathname==="/read/al-baqarah/2"&&url.searchParams.get("v")==="1");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(base+"/read/genesis/1");
   await search.fill("Quran 2:255");await page.getByRole("option",{name:/Al-Baqarah 2:255/}).first().waitFor();await search.press("Enter");
   await page.waitForURL(url=>url.pathname==="/read/al-baqarah/2"&&url.searchParams.get("v")==="255");
   assert.deepEqual(errors,[]);await c.close();
   console.log(width+"px guest Quran browse, names, invalid ayah, Arabic digits/range, scoped and global search, reader picker PASS");
  }
 }
 if(process.argv.includes("--verify-guest")){
  for(const [width,actor] of [[320,null],[1280,null],[1280,Object.keys(accounts)[2]]]){
   const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);
   const page=await c.newPage();page.setDefaultTimeout(15000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/read/al-baqarah/2");
   const ayah=page.locator("article[id='S002.2.1']");
   await ayah.getByRole("button",{name:/Open commentary for Al-Baqarah.*2:1/}).click();
   await page.getByText("Start a project to write commentary. The reference translation is read-only.",{exact:true}).filter({visible:true}).waitFor();
   assert.equal(await page.getByText("Start a project to write commentary and edit the translation.",{exact:true}).count(),0);
   const cta=page.getByText("Start a project to write commentary. The reference translation is read-only.",{exact:true}).filter({visible:true}).locator("..").getByRole("link",{name:"Create project",exact:true});
   assert.match(await cta.getAttribute("href"),/book=al-baqarah&chapter=2&v=1/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.goto(base+"/read/genesis/1");
   const verse=page.locator("article[id='Gen.1.1']");
   await verse.getByRole("button",{name:/Open commentary for Genesis 1:1/}).click();
   await page.getByText("Start a project to write commentary and edit the translation.",{exact:true}).filter({visible:true}).waitFor();
   assert.equal(await page.getByText("Start a project to write commentary. The reference translation is read-only.",{exact:true}).count(),0);
   await page.goto(base+"/read/1-nephi/1");
   const bomVerse=page.locator("article[id='1Ne.1.1']");
   await bomVerse.getByRole("button",{name:/Open commentary for 1 Nephi 1:1/}).click();
   await page.getByText("Start a project to write commentary. Translation editing is not yet available for this text.",{exact:true}).filter({visible:true}).waitFor();
   assert.equal(await page.getByText("Start a project to write commentary and edit the translation.",{exact:true}).count(),0);
   assert.equal(await page.getByText("Start a project to write commentary. The reference translation is read-only.",{exact:true}).count(),0);
   assert.deepEqual(errors,[]);
   await c.close();
   console.log(width+"px "+(actor?"signed-in without project":"anonymous")+" Quran read-only, Genesis editable, Book of Mormon not-yet-available guest copy PASS");
  }
 }
 for(const [width,actor] of [[390,jewish],[1280,christian]]){
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  if(process.argv.includes("--verify-browse")) {
    await page.goto(base+"/browse?tradition=all");
    const islam=page.getByRole("list",{name:"Religions"}).getByRole("link",{name:"Islam",exact:true});
    await islam.waitFor(); await islam.click();
    await page.waitForURL(u=>u.pathname==="/browse/quran" || u.searchParams.get("tradition")==="islam");
    if(!page.url().endsWith("/browse/quran")){
      await page.getByRole("link",{name:"Quran",exact:true}).click();
    }
    await page.waitForURL(base+"/browse/quran");
    const list=page.getByRole("list",{name:"Surahs"});
    await list.getByRole("link",{name:/^2 Al-Baqarah Cow/}).waitFor();
    assert.equal(await list.getByRole("link").count(),114);
    assert.equal(await list.getByRole("link",{name:/^2 Al-Baqarah Cow/}).getAttribute("href"),"/read/al-baqarah/2");
    assert.equal(await page.getByRole("list",{name:"Available text"}).count(),0);
    assert.equal(await page.getByText("No texts are available here yet.",{exact:true}).count(),0);
    await page.goto(base+"/browse/book-of-mormon");
    await page.getByRole("list",{name:"Books"}).getByRole("link",{name:"1 Nephi",exact:true}).waitFor();
    assert.equal(await page.getByText("No texts are available here yet.",{exact:true}).count(),0);
    await page.goto(base+"/browse/book-of-mormon/1-nephi");
    await page.getByRole("list",{name:"Chapters"}).waitFor();
    assert.equal(await page.getByText(/English and English/).count(),0);
  }
  const url=base+"/projects/quran-fixture/commentary/al-baqarah/2";
  await page.goto(url);
  if(process.argv.includes("--verify-lookup")){
   const search=page.getByRole("combobox",{name:"Search DrashX"});
   await search.fill("2:255");await page.getByRole("option",{name:/Al-Baqarah 2:255/}).first().waitFor();await search.press("Enter");
   await page.waitForURL(url=>url.pathname==="/projects/quran-fixture/commentary/al-baqarah/2"&&url.searchParams.get("v")==="255");
   await page.goto(url);
   console.log(width+"px signed-in project retained for Quran numeric lookup PASS");
  }
  const verse=page.locator("article[id='S002.2.1']");
  await verse.waitFor();
  assert.ok((await verse.innerText()).includes(bom.verses[0].translation));
  assert.equal(await page.getByRole("button",{name:/Edit translation/}).count(),0);
  assert.equal(await verse.locator("[dir=rtl]").count()>0,true);
  const open=verse.getByRole("button",{name:/Open commentary for Al-Baqarah.*2:1/});
  await open.click();
  const noteText="Synthetic Quran QA note — editable commentary only";
  if(actor===jewish){
   const add=page.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true});
   await add.click();
   const editor=page.getByRole("region",{name:"Add commentary editor"});
   await editor.waitFor();
   await editor.getByRole("textbox",{name:"Commentary",exact:true}).fill(noteText);
   await editor.getByRole("button",{name:"Save commentary"}).click();
   await page.locator("#commentary-200").getByText(noteText,{exact:true}).waitFor();
   assert.equal(writes.length,1);
   assert.equal(writes[0].p_verse,2001);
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
  if(actor===jewish) {
   const reply=await c.request.post(base+"/projects/quran-fixture/export/pdf",{data:{intent:"preview",options:defaultsForExport("Quran QA",[69])}});
   assert.equal(reply.status(),400);
   assert.equal((await reply.json()).error,"Choose the books you want to export.");
  }
  assert.deepEqual(errors,[]);
  await c.close();
 }
 assert.equal(writes.length,1);
 console.log("PASS real signed-in editor Quran ayah-linked commentary owner save, viewer read-only, 390/1280.");
}finally{await browser?.close();app.kill();api.close();}
