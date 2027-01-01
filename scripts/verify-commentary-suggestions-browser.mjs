// Suggested edits to commentary (#154): send, compare, accept, decline and withdraw in the project editor, against a made-up project.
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

const doc=text=>({type:"doc",content:[{type:"paragraph",content:[{type:"text",text}]}]});
const words=(body,notes=[])=>({title:null,body,document:doc(body),style:"note",end:null,notes});
const md5=value=>createHash("md5").update(JSON.stringify(value)).digest("hex");
// One note by the owner, and what the other member proposes for it.
let note=words("The first word is בְּרֵאשִׁית and the day of the LORD."),waiting=[],replies=[],toolsOn=true,refuse="";
const sent=[],decided=[],deletions=[];let settleBeforeDelete=false;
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:note.title,kind:note.style,body:note.body,body_doc:note.document,end_verse_id:note.end,sort_order:0,author_id:jewish,project_commentary_discussions:replies,commentary_footnotes:note.notes}]:[]);
    case "project_commentary_discussions": {
      if(req.method==="DELETE"){
        const reply=Number(params.get("id").slice(3));deletions.push({reply,unresolved:params.get("resolved_at")});
        if(settleBeforeDelete){settleBeforeDelete=false;waiting=waiting.filter(x=>x.reply!==reply);replies=replies.map(x=>x.id===reply?{...x,resolved_at:"2026-12-31T10:00:00Z"}:x);}
        const own=replies.some(x=>x.id===reply&&x.author_id===id&&(params.get("resolved_at")!=="is.null"||!x.resolved_at));
        if(own){replies=replies.filter(x=>x.id!==reply);waiting=waiting.filter(x=>x.reply!==reply);}return send(own?[{id:reply}]:[]);
      }
      return send(replies);
    }
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "project_reply_members": return send([jewish,christian].map(user_id=>({user_id})));
    case "commentary_suggestions": return send(toolsOn&&authorized?waiting.filter(x=>role==="owner"||x.author===id).map(x=>({...x,current:note,seen:md5(note),outdated:x.base!==md5(note),canDecide:role==="owner"})):null);
    case "withdraw_commentary_suggestion": {
      const v=await input();deletions.push({reply:v.p_reply,guarded:true});
      if(settleBeforeDelete){settleBeforeDelete=false;waiting=waiting.filter(x=>x.reply!==v.p_reply);replies=replies.map(x=>x.id===v.p_reply?{...x,resolved_at:"2026-12-31T10:00:00Z"}:x);}
      const own=toolsOn&&authorized&&v.p_project===10&&v.p_entry===22&&waiting.some(x=>x.reply===v.p_reply&&x.author===id&&x.entry===v.p_entry)&&replies.some(x=>x.id===v.p_reply&&x.author_id===id&&!x.resolved_at);
      if(own){replies=replies.filter(x=>x.id!==v.p_reply);waiting=waiting.filter(x=>x.reply!==v.p_reply);}return send(own);
    }
    case "read_commentary_for_suggestion": return send(toolsOn&&id===christian?{content:note,seen:md5(note)}:null);
    case "suggest_commentary_edit": {
      const v=await input();sent.push(v);
      if(refuse||v.p_seen!==md5(note)) return send({code:refuse||"40001",message:"Entry changed since it was shown"},409);
      const reply=700+sent.length;replies=[...replies.filter(x=>x.author_id!==id),{id:reply,author_id:id,body:v.p_reason||"Suggested an edit.",created_at:"2026-12-30T10:00:00Z",resolved_at:null,reply_to_id:null,thread_root_id:null}];
      waiting=[{reply,entry:22,author:id,createdAt:"2026-12-30T10:00:00Z",base:v.p_seen,content:{title:v.p_title||null,body:v.p_body,document:v.p_document,style:v.p_style,end:v.p_end,notes:v.p_notes}}];
      return send(reply);
    }
    case "decide_commentary_suggestion": {
      const v=await input(),row=waiting.find(x=>x.reply===v.p_reply);decided.push({...v,id});
      if(role!=="owner") return send({code:"42501",message:"No"},403);
      if(!row) return send({code:"55000",message:"Already decided"},409);
      if(v.p_accept&&v.p_seen!==md5(note)) return send({code:"40001",message:"Changed"},409);
      if(v.p_accept)note=row.content;
      waiting=waiting.filter(x=>x!==row);replies=replies.map(x=>x.id===v.p_reply?{...x,resolved_at:"2026-12-31T10:00:00Z"}:x);
      return send(22);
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
 async function openNote(page,width){
  await page.goto(chapter);await page.waitForTimeout(700);
  await page.getByRole("button",{name:/^Open commentary for Joel 3:1/}).first().click();
  const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
  await panel.locator("#commentary-22").waitFor();return panel;
 }
 const act=async(page,panel,name)=>{await panel.locator("#commentary-22").hover();await panel.getByRole("button",{name:"Commentary options"}).click();await page.getByRole("dialog",{name:"Commentary actions"}).getByRole("button",{name}).click();};
 async function suggest(page,panel,text,reason=""){
  await act(page,panel,"Suggest an edit");
  const editor=panel.getByRole("region",{name:"Suggest an edit editor"}),box=editor.getByRole("textbox",{name:/^Commentary/});await box.waitFor();
  await box.click();await page.keyboard.press("Control+End");await page.keyboard.type(text);
  if(reason)await editor.getByRole("textbox",{name:/^Reason/}).fill(reason);
  return editor;
 }
 const original=note;
 for(const [width,scheme] of (process.env.DX_WITHDRAW_ONLY?[]:[[390,"light"],[768,"dark"],[1280,"light"]])){
  note=original;waiting=[];replies=[];refuse="";
  const {c,page,errors}=await open(width,christian,scheme);
  // The member cannot edit the note, but can suggest; a refused send keeps every word.
  let panel=await openNote(page,width);
  let editor=await suggest(page,panel," Joel says so.","Adds the source");
  assert.equal(await panel.locator("[data-suggested-edit]").count(),0);
  refuse="40001";await editor.getByRole("button",{name:"Send suggestion"}).click();
  await editor.getByText("The commentary changed while you were writing",{exact:false}).waitFor();
  assert.match(await editor.getByRole("textbox",{name:/^Commentary/}).innerText(),/Joel says so\./,"a refused suggestion lost its words");
  assert.equal(await editor.getByRole("textbox",{name:/^Reason/}).inputValue(),"Adds the source");
  refuse="";await editor.getByRole("button",{name:"Send suggestion"}).click();
  let card=panel.locator("[data-suggested-edit]");await card.waitFor();
  assert.equal(note,original,"the note changed before anyone accepted");
  const last=sent.at(-1);assert.equal(last.p_reason,"Adds the source");assert.match(last.p_body,/^The first word is בְּרֵאשִׁית and the day of the LORD\. Joel says so\.$/u);assert.equal(last.p_seen,md5(original));assert.doesNotMatch(await panel.locator("[data-suggested-edit]").innerText(),/Formatting/,"only words changed");
  assert.equal(await card.getByRole("button",{name:"Accept edit"}).count(),0,"the member can accept their own suggestion");
  assert.match(await card.innerText(),/Waiting for/);await fits(page);
  if(shots)await page.screenshot({path:`${shots}/suggest-member-${width}.png`});
  await card.getByRole("button",{name:"Withdraw"}).click();await card.waitFor({state:"detached"});assert.equal(replies.length,0);
  editor=await suggest(page,panel," Again.");await editor.getByRole("button",{name:"Send suggestion"}).click();await card.waitFor();
  assert.deepEqual(errors,[]);await c.close();
  // The author compares the wording, and one accept applies exactly it.
  const own=await open(width,jewish,scheme);panel=await openNote(own.page,width);card=panel.locator("[data-suggested-edit]");await card.waitFor();
  assert.match(await card.locator("ins").innerText(),/Again\./);assert.equal(await card.locator("del").count(),1);
  for(const name of ["Accept edit","Decline"]){const size=await card.getByRole("button",{name}).boundingBox();assert(size.height>=(width<1024?44:32),name+" is too small");}
  await fits(own.page);if(shots)await own.page.screenshot({path:`${shots}/suggest-author-${width}.png`});
  // Someone changed the note meanwhile: refused, then shown as outdated.
  const before=note;note=words("A newer wording.");
  await card.getByRole("button",{name:"Accept edit"}).click();await card.getByText("The commentary changed since this was shown",{exact:false}).waitFor();assert.equal(note.body,"A newer wording.");
  panel=await openNote(own.page,width);await card.getByText("so it cannot be accepted",{exact:false}).waitFor();assert.equal(await card.getByRole("button",{name:"Accept edit"}).count(),0);
  note=before;panel=await openNote(own.page,width);
  await card.getByRole("button",{name:"Accept edit"}).click();await card.waitFor({state:"detached"});
  await panel.getByText("LORD. Again.",{exact:false}).first().waitFor();assert.equal(decided.at(-1).p_seen,md5(before));
  // Declining leaves the note alone.
  waiting=[{reply:900,entry:22,author:christian,createdAt:"2026-12-30T10:00:00Z",base:md5(note),content:words("Something else")}];replies=[{id:900,author_id:christian,body:"Suggested an edit.",created_at:"2026-12-30T10:00:00Z",resolved_at:null,reply_to_id:null,thread_root_id:null}];
  const kept=note;panel=await openNote(own.page,width);await card.getByRole("button",{name:"Decline"}).click();await card.waitFor({state:"detached"});assert.equal(note,kept);
  // The author edits their own note directly.
  await panel.locator("#commentary-22").hover();await panel.getByRole("button",{name:"Commentary options"}).click();assert.equal(await own.page.getByRole("button",{name:"Suggest an edit"}).count(),0);
  assert.deepEqual(own.errors,[]);await own.c.close();
  console.log(width+"px suggest, refuse, withdraw, compare, outdated, accept and decline PASS");
 }
 // A stale withdrawal form cannot delete a normal reply, a settled suggestion, or a suggestion settled after lookup.
 for(const width of [390,1280]){
  note=original;waiting=[];replies=[];refuse="";
  const {c,page,errors}=await open(width,christian);let panel=await openNote(page,width);
  const editor=await suggest(page,panel," Keep requested wording.");
  await editor.getByRole("button",{name:"Send suggestion"}).click();
  let card=panel.locator("[data-suggested-edit]");await card.waitFor();
  const actual=waiting[0].reply,ordinary=999;
  replies.push({id:ordinary,author_id:christian,body:"Ordinary reply remains",created_at:"2026-12-30T10:00:00Z",resolved_at:null,reply_to_id:null,thread_root_id:null});
  const before=deletions.length;
  await card.locator('input[name="reply"]').evaluate((el,id)=>el.value=String(id),ordinary);
  await card.getByRole("button",{name:"Withdraw"}).click();
  await card.getByText("That suggestion is no longer available.",{exact:false}).waitFor();
  assert.equal(deletions.length,before+1);assert.equal(deletions.at(-1).guarded,true,"a forged withdrawal reached an unguarded delete endpoint");
  assert(replies.some(x=>x.id===ordinary),"ordinary reply disappeared");
  await card.locator('input[name="reply"]').evaluate((el,id)=>el.value=String(id),actual);
  settleBeforeDelete=true;
  await card.getByRole("button",{name:"Withdraw"}).click();
  await page.waitForTimeout(600);assert(replies.some(x=>x.id===actual&&x.resolved_at),"a simultaneously settled suggestion was deleted: "+JSON.stringify(deletions.at(-1)));await card.getByText(/could not be saved|no longer available/).waitFor();
  assert(replies.some(x=>x.id===actual&&x.resolved_at),"a simultaneously settled suggestion was deleted");
  assert.equal(deletions.at(-1).guarded,true,"withdrawal must use the guarded atomic operation");
  panel=await openNote(page,width);assert.equal(await panel.locator("[data-suggested-edit]").count(),0);
  assert(replies.some(x=>x.id===ordinary));assert.deepEqual(errors,[]);await c.close();
  console.log(width+"px forged and simultaneous settled withdrawal guarded PASS");
 }
 {// Switched off: nothing to suggest and nothing shown.
  toolsOn=false;waiting=[{reply:901,entry:22,author:christian,createdAt:"2026-12-30T10:00:00Z",base:md5(note),content:words("Hidden")}];
  const {c,page}=await open(1280,christian);const panel=await openNote(page,1280);
  assert.equal(await panel.locator("[data-suggested-edit]").count(),0);
  if(await panel.getByRole("button",{name:"Commentary options"}).count()){await panel.locator("#commentary-22").hover();await panel.getByRole("button",{name:"Commentary options"}).click();assert.equal(await page.getByRole("button",{name:"Suggest an edit"}).count(),0);}
  await c.close();
 }
 console.log("Switched off leaves no trace PASS");
}finally{await browser?.close();app.kill();api.close();}
