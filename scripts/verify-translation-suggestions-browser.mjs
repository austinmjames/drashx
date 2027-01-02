// Suggested edits to a translation (#154): send, compare, accept, decline and withdraw in the project editor, against a made-up project.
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

// Joel 3:1 (verse 301), and what the reply-only member proposes for it. Null text means it still reads as the base.
const fresh={edition:"standard",body:null,notes:[]};
let now=fresh,waiting=[],toolsOn=true,refuse="",locked=true,next=700;
const sent=[],settled=[];
const same=(a,b)=>JSON.stringify([a.edition,a.body,a.notes])===JSON.stringify([b.edition,b.body,b.notes]);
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
    case "commentaries": return send([]);
    case "project_translation_settings": return send([{edition:"standard",locked_at:locked?"2026-12-01T00:00:00Z":null}]);
    case "project_verse_translations": return send(now.body===null?[]:[{verse_id:301,body:now.body,is_edited:true,updated_at:"2026-12-30T10:00:00Z"}]);
    case "project_verse_translation_footnotes": return send(now.notes.map(x=>({...x,verse_id:301})));
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "project_reply_members": return send([jewish,christian].map(user_id=>({user_id})));
    case "translation_suggestions": return send(toolsOn&&authorized?waiting.filter(x=>role==="owner"||x.author===id):null);
    case "suggest_translation_edit": {
      const v=await input();sent.push(v);
      if(refuse||!same(v.p_base,now)) return send({code:refuse||"40001",message:"Translation changed"},409);
      waiting=[{id:++next,verse:v.p_verse,author:id,base:v.p_base,body:v.p_body,notes:v.p_notes,reason:v.p_reason||null}];
      return send(next);
    }
    case "settle_translation_suggestion": {
      const v=await input(),row=waiting.find(x=>x.id===v.p_suggestion);settled.push({...v,id});
      if(v.p_choice!=="withdraw"&&role!=="owner") return send({code:"42501",message:"No"},403);
      if(!row||(v.p_choice==="withdraw"&&row.author!==id)) return send({code:"55000",message:"Already decided"},409);
      if(v.p_choice==="accept"){if(!same(row.base,now)) return send({code:"40001",message:"Changed"},409);now={edition:"standard",body:row.body,notes:row.notes};}
      waiting=waiting.filter(x=>x!==row);return send(301);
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
 const chapter=root+"/commentary/joel/3";
 const go=async page=>{await page.goto(chapter);
  // Neighbouring chapters load above and below; wait until the page stops moving.
  for(let still=0,was=-1;still<4;){await page.waitForTimeout(250);const now=await page.evaluate(()=>scrollY+document.body.scrollHeight);still=now===was?still+1:0;was=now;}};
 const suggestName="Suggest an edit to the translation for Joel 3:1";
 const offerOf=page=>page.locator("main:visible [data-suggested-edit]");
 async function write(page,text,reason=""){
  const trigger=page.getByRole("button",{name:suggestName,exact:true});
  if(await page.evaluate(()=>matchMedia("(hover:hover)").matches)){await page.mouse.move(0,0);await trigger.click();}
  else{// Touch screens have no pencil: hold the verse, then choose from its menu.
   const text=page.locator("[data-translation-affordance]",{has:trigger}).locator("[data-translation-press-target]");await text.evaluate(e=>e.scrollIntoView({block:"center"}));await page.waitForTimeout(500);const at=await text.boundingBox();
   const touch=await page.context().newCDPSession(page),menu=page.getByRole("group",{name:"Translation actions"});
   await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:at.x+20,y:at.y+10}]});await menu.waitFor();await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await touch.detach();
   await page.waitForTimeout(200);assert(await menu.isVisible(),"lifting the finger chose an action");
   await fits(page);await menu.getByRole("button",{name:"Suggest",exact:true}).tap();
  }
  const editor=page.getByRole("region",{name:"Suggest an edit editor"}),box=editor.getByRole("textbox",{name:"English translation"});await box.waitFor();await page.waitForTimeout(300);
  await box.click();await page.keyboard.press("Control+End");if(text)await page.keyboard.type(text);
  if(reason)await editor.getByRole("textbox",{name:/^Reason/}).fill(reason);
  return editor;
 }
 const send=editor=>editor.getByRole("button",{name:"Send suggestion"}).click();
 for(const [width,scheme] of [[320,"light"],[390,"light"],[768,"dark"],[1280,"light"]]){
  now=fresh;waiting=[];refuse="";locked=true;
  const {c,page,errors}=await open(width,christian,scheme);await go(page);
  assert.equal(await page.getByRole("button",{name:/^Edit translation/}).count(),0);
  // Unchanged wording never leaves the page; a refused send keeps every word.
  let editor=await write(page,""),count=sent.length;await send(editor);await editor.getByText("Change the wording before sending it.").waitFor();assert.equal(sent.length,count);
  await editor.getByRole("button",{name:"Cancel"}).click();await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("aria-label")),suggestName);
  editor=await write(page," as Joel says","Closer to the Hebrew");await fits(page);if(shots)await page.screenshot({path:`${shots}/translation-write-${width}.png`});
  refuse="40001";await send(editor);await editor.getByText("The translation changed while you were writing",{exact:false}).waitFor();
  assert.match(await editor.getByRole("textbox",{name:"English translation"}).innerText(),/as Joel says/,"a refused suggestion lost its words");
  assert.equal(await editor.getByRole("textbox",{name:/^Reason/}).inputValue(),"Closer to the Hebrew");
  refuse="";await send(editor);const card=offerOf(page);await card.waitFor();
  assert.equal(now,fresh,"the translation changed before anyone accepted");
  const last=sent.at(-1);assert.deepEqual(last.p_base,fresh);assert.match(last.p_body,/^And it shall come to pass afterward.* as Joel says$/s);assert.equal(last.p_verse,301);assert.equal(last.p_reason,"Closer to the Hebrew");
  const shown=await card.innerText();assert.match(shown,/as Joel says/);assert.match(shown,/Closer to the Hebrew/);assert.match(shown,/Waiting for someone who can edit the translation/);
  assert.equal(await card.getByRole("button",{name:"Accept edit"}).count(),0,"the member can accept their own suggestion");await fits(page);
  if(shots){await card.scrollIntoViewIfNeeded();await page.screenshot({path:`${shots}/translation-member-${width}.png`});}
  await card.getByRole("button",{name:"Withdraw"}).click();await card.waitFor({state:"detached"});assert.equal(settled.at(-1).p_choice,"withdraw");
  editor=await write(page," again");await send(editor);await card.waitFor();
  assert.deepEqual(errors,[]);await c.close();
  // Whoever can edit compares the wording, and one accept applies exactly it.
  const own=await open(width,jewish,scheme);await go(own.page);const offer=offerOf(own.page);await offer.waitFor();
  assert.equal(await own.page.getByRole("button",{name:/^Suggest an edit/}).count(),0);assert.match(await offer.locator("ins").innerText(),/again/);
  for(const name of ["Accept edit","Decline"]){const size=await offer.getByRole("button",{name}).boundingBox();assert(size.height>=(width<1024?44:32),name+" is too small");}
  await fits(own.page);if(shots)await own.page.screenshot({path:`${shots}/translation-editor-${width}.png`});
  // The verse changed meanwhile: refused, then shown as outdated.
  now={edition:"standard",body:"A newer wording",notes:[]};
  await offer.getByRole("button",{name:"Accept edit"}).click();await offer.getByText("The translation changed since this was suggested",{exact:false}).waitFor();assert.equal(now.body,"A newer wording");
  await go(own.page);await offer.getByText("so it cannot be accepted",{exact:false}).waitFor();assert.equal(await offer.getByRole("button",{name:"Accept edit"}).count(),0);
  // A project whose base translation is not settled yet says what to do first.
  now=fresh;locked=false;await go(own.page);await offer.getByText("Edit a verse first.",{exact:false}).waitFor();assert.equal(await offer.getByRole("button",{name:"Accept edit"}).count(),0);
  locked=true;await go(own.page);await offer.getByRole("button",{name:"Accept edit"}).click();await offer.waitFor({state:"detached"});
  assert.match(now.body,/^And it shall.* again$/s);await own.page.getByText(/visions; again$/).first().waitFor();
  const kept=now;waiting=[{id:900,verse:301,author:christian,base:now,body:"Something else",notes:[],reason:null}];
  await go(own.page);await offer.getByRole("button",{name:"Decline"}).click();await offer.waitFor({state:"detached"});assert.equal(now,kept);
  assert.deepEqual(own.errors,[]);await own.c.close();
  console.log(width+"px suggest, refuse, withdraw, compare, outdated, accept and decline PASS");
 }
 {// Switched off: nothing to suggest and nothing shown.
  toolsOn=false;waiting=[{id:901,verse:301,author:christian,base:now,body:"Hidden",notes:[],reason:null}];
  const {c,page}=await open(1280,christian);await go(page);
  assert.equal(await page.locator("[data-suggested-edit]").count(),0);assert.equal(await page.getByRole("button",{name:/^Suggest an edit/}).count(),0);await c.close();
 }
 console.log("Switched off leaves no trace PASS");
}finally{await browser?.close();app.kill();api.close();}
