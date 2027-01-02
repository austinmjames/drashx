// Suggested edits to articles (#154): send, compare, accept, decline and withdraw on the article page, against a made-up project.
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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

const paragraphs=(...lines)=>({type:"doc",content:lines.map(text=>({type:"paragraph",content:[{type:"text",text}]}))});
const words=(title,...lines)=>({title,body:lines.join("\n"),document:paragraphs(...lines)});
const md5=value=>createHash("md5").update(JSON.stringify(value)).digest("hex");
// One article, and what the reply-only member proposes for it.
const original=words("The opening word",...Array.from({length:12},(_,i)=>`Paragraph ${i+1} stays as it is.`),"The first word is בְּרֵאשִׁית and the day of the LORD.");
let article=original,waiting=[],notes=[],toolsOn=true,refuse="",stamp=1;
const sent=[],settled=[];
const project={id:10,slug:"suggest-fixture",title:"Suggestion fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role,access_level:id===jewish?null:"reply_only",permissions:null}]:[]);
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
    case "verses": return send(Array.from({length:[0,20,27,5,21][n]??1},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`Joel.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:n===3&&i===0?"SPIRIT BOUNDARY TEXT":("Sample verse text "+(i+1)),translation_id:1}]})).filter(row=>!params.get("id")?.startsWith("eq.")||row.id===Number(params.get("id").slice(3))));
    case "work_base_translations": return send([{work_id:1,translation_id:1}]);
    case "translations": return send([{id:1,slug:"jps-1917",title:"JPS 1917"}]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:article.title,body:article.body,body_doc:article.document,hide_title:false,position:0,updated_at:`2026-12-30T10:00:0${stamp}Z`}]:[]);
    case "chapter_intro_notes": return send(authorized?notes:[]);
    case "reply_branch_capability":case "reply_thread_capability": return send(true);
    case "article_suggestions": return send(toolsOn&&authorized?{current:article,seen:md5(article),canSuggest:id===christian,waiting:waiting.filter(x=>role==="owner"||x.author===id).map(x=>({note:x.note,author:x.author,content:x.content,outdated:x.base!==md5(article),canDecide:role==="owner"}))}:null);
    case "suggest_article_edit": {
      const v=await input();sent.push(v);
      if(refuse||v.p_seen!==md5(article)) return send({code:refuse||"40001",message:"Article changed since it was shown"},409);
      const note=700+sent.length;notes=[...notes.map(x=>waiting.some(w=>w.note===x.id)?{...x,resolved_at:"2026-12-31T10:00:00Z"}:x),{id:note,parent_id:null,author_id:id,quote:null,body:v.p_reason||"Suggested an edit.",created_at:"2026-12-30T10:00:00Z",resolved_at:null,thread_root_id:null,mention_targets:[]}];
      waiting=[{note,author:id,base:v.p_seen,content:{title:v.p_title,body:v.p_body,document:v.p_document}}];
      return send(note);
    }
    case "settle_article_suggestion": {
      const v=await input(),row=waiting.find(x=>x.note===v.p_note);settled.push({...v,id});
      if(v.p_choice!=="withdraw"&&role!=="owner") return send({code:"42501",message:"No"},403);
      if(!row||(v.p_choice==="withdraw"&&row.author!==id)) return send({code:"55000",message:"Already decided"},409);
      if(v.p_choice==="accept"){if(v.p_seen!==md5(article)||row.base!==v.p_seen) return send({code:"40001",message:"Changed"},409);article=row.content;stamp++;}
      waiting=waiting.filter(x=>x!==row);notes=notes.map(x=>x.id===v.p_note?{...x,resolved_at:"2026-12-31T10:00:00Z"}:x);
      return send(true);
    }
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "project_reply_members": return send([jewish,christian].map(user_id=>({user_id})));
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
const root=base+"/projects/suggest-fixture";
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
 const page18=root+"/commentary/joel/3/introductions/18";
 const go=async page=>{await page.goto(page18);await page.locator("main:visible article").first().waitFor();await page.waitForTimeout(700);};
 async function write(page,text,reason=""){
  await page.getByRole("button",{name:"Suggest an edit"}).click();
  const box=page.getByRole("textbox",{name:"Article text"});await box.waitFor();await page.waitForTimeout(300);
  await box.click();await page.keyboard.press("Control+End");await page.keyboard.type(text);
  if(reason)await page.getByRole("textbox",{name:/^Reason/}).fill(reason);
 }
 const send=page=>page.getByRole("button",{name:"Send suggestion"}).click();
 for(const [width,scheme] of [[320,"light"],[390,"light"],[768,"dark"],[1280,"light"]]){
  article=original;waiting=[];notes=[];refuse="";
  const {c,page,errors}=await open(width,christian,scheme);await go(page);
  // The member cannot edit, but can suggest. Cancel returns focus, and a refused send keeps every word.
  assert.equal(await page.getByRole("button",{name:"Edit article"}).count(),0);
  await page.getByRole("button",{name:"Suggest an edit"}).click();await page.getByRole("textbox",{name:"Article text"}).waitFor();await page.waitForTimeout(300);
  assert.equal(await page.getByRole("button",{name:"Editor options"}).count(),0,"options that a suggestion cannot carry");await fits(page);
  await page.getByRole("button",{name:"Cancel"}).click();await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("aria-label")),"Suggest an edit");
  await write(page," Joel says so.","Adds the source");if(shots)await page.screenshot({path:`${shots}/article-write-${width}.png`});
  refuse="40001";await send(page);await page.getByText("The article changed while you were writing",{exact:false}).waitFor();
  assert.match(await page.getByRole("textbox",{name:"Article text"}).innerText(),/Joel says so\./,"a refused suggestion lost its words");
  assert.equal(await page.getByRole("textbox",{name:/^Reason/}).inputValue(),"Adds the source");
  refuse="";await send(page);
  const card=page.locator("main:visible [data-suggested-edit]");await card.waitFor();
  assert.equal(article,original,"the article changed before anyone accepted");
  const last=sent.at(-1);assert.equal(last.p_reason,"Adds the source");assert.equal(last.p_seen,md5(original));assert.equal(last.p_body,original.body+" Joel says so.");assert.equal(last.p_title,original.title);
  // Only the changed paragraph is repeated, and nothing is claimed about formatting.
  const shown=await card.innerText();assert.doesNotMatch(shown,/Paragraph 1 |Formatting/);assert.match(shown,/Joel says so\./);assert.match(shown,/Waiting for a project editor/);
  assert.equal(await card.getByRole("button",{name:"Accept edit"}).count(),0,"the member can accept their own suggestion");
  await page.getByText("Adds the source").waitFor();await fits(page);if(shots)await page.screenshot({path:`${shots}/article-member-${width}.png`});
  await card.getByRole("button",{name:"Withdraw"}).click();await card.waitFor({state:"detached"});assert.equal(settled.at(-1).p_choice,"withdraw");
  await write(page," Again.");await send(page);await card.waitFor();
  assert.deepEqual(errors,[]);await c.close();
  // An editor compares the wording, and one accept applies exactly it.
  const own=await open(width,jewish,scheme);await go(own.page);const offer=own.page.locator("main:visible [data-suggested-edit]");await offer.waitFor();
  assert.equal(await own.page.getByRole("button",{name:"Suggest an edit"}).count(),0);
  assert.match(await offer.locator("ins").innerText(),/Again\./);
  for(const name of ["Accept edit","Decline"]){const size=await offer.getByRole("button",{name}).boundingBox();assert(size.height>=(width<1024?44:32),name+" is too small");}
  await fits(own.page);if(shots)await own.page.screenshot({path:`${shots}/article-editor-${width}.png`});
  // Someone changed the article meanwhile: refused, then shown as outdated.
  article=words("Newer","A newer wording.");
  await offer.getByRole("button",{name:"Accept edit"}).click();await offer.getByText("The article changed since this was shown",{exact:false}).waitFor();assert.equal(article.title,"Newer");
  await go(own.page);await offer.getByText("so it cannot be accepted",{exact:false}).waitFor();assert.equal(await offer.getByRole("button",{name:"Accept edit"}).count(),0);
  article=original;await go(own.page);
  await offer.getByRole("button",{name:"Accept edit"}).click();await offer.waitFor({state:"detached"});
  await own.page.getByText("LORD. Again.",{exact:false}).first().waitFor();assert.equal(settled.at(-1).p_seen,md5(original));
  // Declining leaves the article alone.
  const kept=article;waiting=[{note:900,author:christian,base:md5(article),content:words("Another title","Something else")}];notes=[{id:900,parent_id:null,author_id:christian,quote:null,body:"Suggested an edit.",created_at:"2026-12-30T10:00:00Z",resolved_at:null,thread_root_id:null,mention_targets:[]}];
  await go(own.page);await offer.getByRole("button",{name:"Decline"}).click();await offer.waitFor({state:"detached"});assert.equal(article,kept);
  assert.deepEqual(own.errors,[]);await own.c.close();
  console.log(width+"px suggest, refuse, withdraw, compare, outdated, accept and decline PASS");
 }
 {// Switched off: nothing to suggest and nothing shown.
  toolsOn=false;waiting=[{note:901,author:christian,base:md5(article),content:words("Hidden","Hidden")}];
  const {c,page}=await open(1280,christian);await go(page);
  assert.equal(await page.locator("[data-suggested-edit]").count(),0);assert.equal(await page.getByRole("button",{name:"Suggest an edit"}).count(),0);await c.close();
 }
 console.log("Switched off leaves no trace PASS");
}finally{await browser?.close();app.kill();api.close();}
