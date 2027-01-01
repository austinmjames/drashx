// Missing text checks (#185): one chapter and a whole book of an ASV project, against a made-up project and the real ASV file.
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
import { readMenuValue, selectMenuValue } from "./select-menu-test-helper.mjs";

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
const counts={17:27,18:35,23:39},own=new Map([[1703,{body:" \n"}],[1705,{body:"זֶה בְּנִי Οὗτός ἐστιν"}],[2314,{body:"My own verse"}],[1707,{body:"Jesus came  and touched the the men , saying"}],[1812,{body:"(What do you think"}]]);
const link=(source,target)=>[{source:[source],target:[target],links:[{id:"w-0",source:[{start:0,end:0}],target:[{start:0,end:0}]}]}];
const glossary=[{id:"g1",term:"λόγος",translation:"word; matter",locale:"grc",caseRule:"ignore"}],aligned=[{key:"Matt.17.2",body:link("φῶς","light")},{key:"Matt.18.4",body:link("φῶς","lamp")},{key:"Mark.9.3",body:link("φῶς","lamp")}];
const verses=chapter=>Array.from({length:counts[chapter]??0},(_,i)=>i+1).filter(number=>chapter!==18||number!==20).map(number=>({id:chapter*100+number,chapter_id:chapter,number,suffix:"",osis_id:`Matt.${chapter}.${number}`,omitted_in_base:number===21&&chapter===17,original_text:number===21&&chapter===17?"":"λόγος",
  verse_translations:[1811,2314].includes(chapter*100+number)?[]:[{body:`Standard text ${chapter}:${number}`,translation_id:1}]}));
const project={id:10,slug:"checks-fixture",title:"Checks fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "read_project_document": {const chunks=[];for await(const chunk of req)chunks.push(chunk);const {p_kind}=JSON.parse(Buffer.concat(chunks)||"{}");return send(authorized&&toolsOn?{canEdit:role==="owner",revision:0,body:p_kind==="glossary"?glossary:[]}:null);}
    case "list_project_alignments": return send(authorized&&toolsOn?aligned:null);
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
const checks=base+"/projects/checks-fixture/tools/checks";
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
 const links=(page,name)=>page.getByRole("list",{name}).getByRole("link").evaluateAll(all=>all.map(link=>link.getAttribute("aria-label")));
 const {default:axe}=await import("axe-core");
 for(const [width,scheme,rtl] of [[320,"dark",true],[390,"light",false],[768,"dark",false],[1280,"light",false]]){
  const {c,page,errors}=await open(width,jewish,scheme);if(rtl)await page.addInitScript(()=>addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";}));
  const main=page.locator("main:visible");
  await page.goto(checks+"?book=matthew&chapter=17");await main.getByRole("heading",{name:/^Missing text/}).waitFor();await page.waitForTimeout(600);
  assert.deepEqual(await links(main,/Saved with no text/),["Go to Matthew 17:3"]);
  assert.deepEqual(await links(main,/Missing from your base edition/),["Go to Matthew 17:21"]);
  assert.match(await main.innerText(),/Missing text\s*2 verses/);await fits(page);
  for(const link of await main.getByRole("link",{name:/^Go to/}).all()){const box=await link.boundingBox();assert(box.width>=44&&box.height>=44,"44px");}
  if(shots)await page.screenshot({path:`${shots}/checks-chapter-${width}.png`});
  await page.evaluate(axe.source);assert.deepEqual(await main.evaluate(async el=>(await globalThis.axe.run(el)).violations.map(v=>v.id+": "+v.nodes[0].html.slice(0,160))),[]);
  // Spacing and punctuation, in edited verses only, each a link.
  for(const name of [/Extra space/,/Space before punctuation/,/Word repeated/])assert.deepEqual(await links(main,name),["Go to Matthew 17:7"]);
  // Every glossary and linked-word finding opens its verse. A book outside the project has no page to open.
  assert.equal((await links(main,/without the expected wording for λόγος/)).length,25);
  assert.deepEqual(await links(main,"φῶς as lamp"),["Go to Matt 18:4"]);assert.match(await main.getByRole("list",{name:"φῶς as lamp"}).innerText(),/Mark 9:3/);
  assert.equal(await main.getByRole("link",{name:"Go to Matt 18:4"}).getAttribute("href"),"/projects/checks-fixture/commentary/matthew/18?v=4#verse-number-4");
  // One check at a time. The choice stays for the whole book.
  const show=main.getByRole("combobox",{name:"Show"});assert.equal(await readMenuValue(show),"all");assert((await show.boundingBox()).height>=44);
  await selectMenuValue(show,"punctuation");await main.getByRole("heading",{name:/^Missing text/}).waitFor({state:"detached"});
  assert.deepEqual(await main.getByRole("heading",{level:2}).allInnerTexts().then(all=>all.map(x=>x.replace(/\s+/g," ").trim())),["Spacing and punctuation 3 issues"]);await fits(page);
  if(shots)await page.screenshot({path:`${shots}/checks-filter-${width}.png`});
  await selectMenuValue(show,"all");await main.getByRole("heading",{name:/^Missing text/}).waitFor();
  // The whole book, by keyboard, then straight to a verse in the editor.
  await main.getByRole("link",{name:"Whole book",exact:true}).focus();await page.keyboard.press("Enter");await page.waitForURL(u=>u.searchParams.get("scope")==="book");
  await main.getByText("Numbering gap in the available verse records: 18:20. Check the source before treating these as missing.").waitFor();
  assert.deepEqual(await links(main,/Saved with no text/),["Go to Matthew 17:3"]);
  assert.deepEqual(await links(main,/^No translation|No translation/),["Go to Matthew 18:11"]);
  assert.deepEqual(await links(main,/Missing from your base edition/),["Go to Matthew 17:21"]);
  assert.deepEqual(await links(main,/base edition has no such verse/),["Go to Matthew 23:14"]);
  assert.deepEqual(await links(main,/Bracket not opened or closed/),["Go to Matthew 18:12"]);
  assert.equal(await main.getByRole("link",{name:"Whole book",exact:true}).getAttribute("aria-current"),"page");await fits(page);
  if(shots)await page.screenshot({path:`${shots}/checks-book-${width}.png`});
  await main.getByRole("link",{name:"Go to Matthew 17:3"}).focus();await page.keyboard.press("Enter");
  await page.waitForURL(u=>u.pathname.endsWith("/commentary/matthew/17")&&u.searchParams.get("v")==="3");
  await page.locator('[id="Matt.17.3"]').waitFor();await page.waitForFunction(()=>{const box=document.getElementById("Matt.17.3").getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight;});
  await page.goBack();await main.getByText("Numbering gap in the available verse records: 18:20. Check the source before treating these as missing.").waitFor();
  assert.deepEqual(errors,[]);await c.close();console.log(width+"px missing text, whole book and jump to verse PASS");
 }
 {// A fixed verse leaves the list, and people who only read see the same report.
  own.set(1703,{body:"Moses and Elijah"});own.set(1811,{body:"Mine"});own.set(1721,{body:"Mine"});own.delete(2314);
  const {c,page}=await open(1280,christian),main=page.locator("main:visible");
  await page.goto(checks+"?book=matthew&chapter=17");await main.getByText("Every available verse has text and matches the base edition.").waitFor();
  await page.goto(checks+"?book=matthew&scope=book");await main.getByText("Numbering gap in the available verse records: 18:20. Check the source before treating these as missing.").waitFor();assert.deepEqual(await links(main,/No translation/),["Go to Matthew 23:14"]);assert.equal(await main.getByRole("list",{name:/Saved with no text/}).count(),0);await c.close();
 }
 {// Someone outside the project, and a project with tools switched off, get nothing.
  const outside=await open(1280,Object.keys(accounts)[2]);await outside.page.goto(checks+"?book=matthew&scope=book");await outside.page.waitForTimeout(600);assert.equal(await outside.page.getByText("Missing text").count(),0);await outside.c.close();
  toolsOn=false;const off=await open(1280,jewish);await off.page.goto(checks+"?book=matthew&chapter=17");await off.page.waitForTimeout(600);assert.equal(await off.page.getByText("Missing text").count(),0);await off.c.close();
 }
 assert.deepEqual(writes,[],"checking writes nothing");
 console.log("Fixed verses, viewers, outsiders and switched-off projects PASS");
}finally{await browser?.close();app.kill();api.close();}
