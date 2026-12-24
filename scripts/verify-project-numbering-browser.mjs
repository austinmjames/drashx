import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import {execFileSync} from "node:child_process";
import {mkdtemp, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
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
let numbering;
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})));
    case "public_profile_drafts": return send(accounts[id]?[{religion:accounts[id],search_discoverable:false}]:[]);
    case "project_credit_candidates": return send({enabled:false});
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized?[project]:[]);
    case "project_verse_numbering": {
      if (req.method==="POST") {
        if(role!=="owner") return send({code:"42501"},403);
        const chunks=[];
        for await(const chunk of req) chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));
        assert.equal(row.project_id,10);
        assert(["hebrew","english"].includes(row.numbering));
        numbering=row.numbering;
        return send([{project_id:10}]);
      }
      return send(authorized && numbering ? [{project_id:10,numbering}] : []);
    }
    case "books": return send([{id:1,work_id:1,slug:"joel",title:"Joel",osis_code:"Joel",sort_order:29,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[1,2,3,4].map(number=>({number}))}]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send(null);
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "search_public_profiles": return send([{handle:"sample-reader",public_name:"Sample Reader"}]);
    case "search_project_writing": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));
      if(!authorized || info.p_slug!==project.slug) return send([]);
      return send([
        {kind:"article",entry_id:18,book:"genesis",chapter:1,label:"Fixture article"},
        {kind:"commentary",entry_id:22,book:"genesis",chapter:1,verse:1,label:"Fixture commentary"},
      ].filter(row=>info.p_type==="all"||info.p_type===row.kind));
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4530",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"dev","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++) {try {ready=(await fetch(base,{signal:AbortSignal.timeout(15000)})).ok;}catch{await sleep(200);}}
  assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  const dir=await mkdtemp(join(tmpdir(),"drashx-numbering-browser-"));
  try {
    const owner=await browser.newContext({viewport:{width:390,height:880},hasTouch:true,colorScheme:"dark"});
    await owner.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const phone=await owner.newPage();phone.setDefaultTimeout(18000);
    await phone.goto(base+"/projects/search-fixture?tab=settings");
    const control=phone.getByRole("combobox",{name:"Verse numbering"});
    await control.waitFor();
    assert.equal(await readMenuValue(control),"hebrew");
    await selectMenuValue(control,"english");
    await phone.getByRole("button",{name:"Save verse numbering"}).tap();
    await phone.getByText("Verse numbering saved.",{exact:true}).waitFor();
    assert.equal(numbering,"english");
    assert.equal(await readMenuValue(control),"english");
    const canonical=base+"/projects/search-fixture/commentary/joel/3?v=1#verse-number-1";
    await phone.goto(canonical);
    const search=phone.getByRole("combobox",{name:"Search DrashX"});
    await search.evaluate(el=>el.blur());
    await phone.getByText("Current passage: Yoel 2",{exact:true}).waitFor({state:"attached"});
    await phone.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    const verse=phone.locator("article[id='Joel.3.1']").getByRole("button",{name:"Open commentary for Yoel 2:28",exact:true});
    await phone.locator("article[id='Joel.3.1']").getByRole("button",{name:"Edit translation for Yoel 2:28",exact:true}).waitFor();
    await verse.waitFor();
    const targetSize=await verse.evaluate(button=>({width:button.offsetWidth,height:button.offsetHeight,rootFont:getComputedStyle(document.documentElement).fontSize}));
    assert(targetSize.width>=44&&targetSize.height>=44,`Commentary target size: ${JSON.stringify(targetSize)}`);
    await verse.tap();
    const dialog=phone.getByRole("dialog",{name:"Commentary"});
    await dialog.getByRole("heading",{name:"Yoel 2:28",exact:true}).waitFor();
    await dialog.getByText("Fixture commentary",{exact:true}).waitFor();
    await dialog.getByRole("button",{name:"Back to reader"}).click();
    await search.fill("Joel 2:28");
    const hit=phone.getByRole("option",{name:/Yoel 2:28/}).first();
    await hit.waitFor();
    await search.press("ArrowDown");
    await search.press("Enter");
    await phone.waitForURL(/joel\/3\?v=1#verse-number-1$/);
    await phone.getByRole("button",{name:"Page options",exact:true}).tap();
    const read=phone.getByRole("button",{name:"Browse books",exact:true});
    await read.tap();
    const picker=phone.getByRole("dialog");
    await picker.getByRole("button",{name:"Tanakh",exact:true}).tap();
    await picker.getByRole("button",{name:"Nevi'im",exact:true}).tap();
    await picker.getByRole("button",{name:"Yoel",exact:true}).tap();
    assert.equal(await picker.getByRole("button",{name:"Chapter 4",exact:true}).count(),0);
    await picker.getByRole("button",{name:"Chapter 3",exact:true}).tap();
    await phone.waitForURL(/joel\/4\?v=1#verse-number-1$/);
    await phone.getByText("Current passage: Yoel 3",{exact:true}).waitFor({state:"attached"});
    await phone.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await owner.close();

    const viewer=await browser.newContext({viewport:{width:1280,height:900}});
    await viewer.addCookies([{name:"sb-127-auth-token",value:session(christian),url:base}]);
    const desktop=await viewer.newPage();desktop.setDefaultTimeout(18000);
    await desktop.goto(base+"/projects/search-fixture?tab=settings");
    await desktop.getByText("Standard English Bible numbering",{exact:true}).waitFor();
    assert.equal(await desktop.getByRole("button",{name:"Save verse numbering"}).count(),0);
    await desktop.goto(canonical);
    await desktop.getByText("Current passage: Joel 2",{exact:true}).waitFor({state:"attached"});
    await desktop.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await desktop.locator("article[id='Joel.3.1']").getByRole("button",{name:"Open commentary for Joel 2:28",exact:true}).waitFor();
    await desktop.goto(base+"/projects/search-fixture/export");
    await selectMenuValue(desktop.getByRole("combobox",{name:"Export range",exact:true}),"chapters");
    await selectMenuValue(desktop.getByRole("combobox",{name:"Book",exact:true}),"1");
    await desktop.getByLabel("First chapter").fill("2");
    await desktop.getByLabel("Last chapter").fill("2");
    await desktop.getByText("Text settings",{exact:true}).click();
    const exportNumbering=desktop.getByRole("combobox",{name:"Verse numbering",exact:true});
    await exportNumbering.waitFor();
    assert.equal(await readMenuValue(exportNumbering),"project");
    async function pdf(file) {
      const [response]=await Promise.all([desktop.waitForResponse(r=>r.url().endsWith("/export/pdf")&&r.request().method()==="POST"),
        desktop.getByRole("button",{name:"Build preview"}).click()]);
      assert.equal(response.status(),200);
      assert.match(response.headers()["content-type"],/pdf/);
      const path=join(dir,file);
      await writeFile(path,await response.body());
      return execFileSync("pdftotext",[path,"-"],{encoding:"utf8"});
    }
    const inherited=await pdf("inherited.pdf");
    assert.match(inherited,/Joel 2:28/);
    assert.match(inherited,/SPIRIT BOUNDARY TEXT/);
    assert.match(inherited,/Chapter 2/);
    assert.match(inherited,/Fixture article/);
    await selectMenuValue(desktop.getByRole("combobox",{name:/Article placement/}),"separate");
    const separate=await pdf("separate.pdf");
    const sheet=separate.split("\f");
    assert(sheet.findIndex(text=>text.includes("Fixture article"))<sheet.findIndex(text=>text.includes("SPIRIT BOUNDARY TEXT")));
    await selectMenuValue(exportNumbering,"hebrew");
    const override=await pdf("override.pdf");
    assert.doesNotMatch(override,/SPIRIT BOUNDARY TEXT/);
    assert.equal(numbering,"english","export overrides must not change the project");
    await viewer.close();
    console.log("Phone owner setting and canonical search; desktop viewer and both actual PDF modes passed.");
  } finally {await rm(dir,{recursive:true,force:true});}
} finally {await browser?.close();app.kill();api.closeAllConnections();api.close();}
