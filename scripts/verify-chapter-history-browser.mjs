// Chapter history (#153): compare and restore from the project editor, against a made-up project.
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

const lists=[],restores=[];let slow=0;let toolsOn=true,noted=null;
const doc=text=>({type:"doc",content:[{type:"paragraph",content:[{type:"text",text}]}]});
const words=(body,extra={})=>({title:null,body,document:doc(body),style:"note",end:null,notes:[],...extra});
// What each entry says now, and its earlier versions, newest first.
const entry={commentary:words("The opening word is בְּרֵאשִׁית and the day of the LORD."),translation:{body:"I will pour out my spirit",edition:"standard",notes:[]},article:{title:"On the Day",body:"Essay text",document:doc("Essay text")}};
const seen=kind=>createHash("md5").update(JSON.stringify(entry[kind])).digest("hex");
const revisions=[];
function add(kind,entityId,chapter,content,by,verse=null){revisions.unshift({id:revisions.length+1,kind,entityId,chapter,content,title:kind==="article"?entry.article.title:"",replacedAt:"2026-12-2"+Math.min(9,revisions.length)+"T10:"+String(revisions.length%60).padStart(2,"0")+":00Z",replacedBy:by,canRestore:kind!=="translation",reference:{slug:"joel",title:"Joel",chapter,verse}});}
for(let i=0;i<32;i++)add("translation",201,2,{body:"Older "+i,edition:"standard",notes:[]},christian,"1");
add("translation",301,3,{body:"I shall pour out יְהוָה and λόγος",edition:"standard",notes:[]},christian,"1");
add("article",18,3,{title:"The Day",body:"Essay text",document:doc("Essay text")},christian);
add("translation",301,3,{body:"I will pour my spirit",edition:"standard",notes:[{sort_order:1,body:"Or: breath"}]},"99999999-0000-4000-8000-000000000001","1");
add("commentary",22,3,words("The first word is רֵאשִׁית and the day of the LORD.",{notes:[{sort_order:1,body:"See Amos 5:18."}]}),christian,"1");
const project={id:10,slug:"history-fixture",title:"History fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"בְּרֵאשִׁית λόγος Fixture commentary",kind:"note",body:noted?noted.body:"The matching private commentary. בְּרֵאשִׁית λόγος %_",sort_order:0,author_id:id,project_commentary_discussions:[],commentary_footnotes:noted?.notes??[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "project_tools_available": return send(authorized&&toolsOn);
    case "studio_member_names": return send([{user_id:jewish,display_name:"Miriam Cohen"},{user_id:christian,display_name:"Daniel Price"}]);
    case "list_project_revisions": {
      const {p_before,p_chapter=null,p_kind,p_entity}=await input();if(!p_kind)lists.push({id,p_chapter});
      return send(role==="owner"?revisions.filter(x=>(!p_before||x.id<p_before)&&(p_chapter===null||x.chapter===p_chapter)&&(!p_kind||x.kind===p_kind&&x.entityId===p_entity)).slice(0,30).map(({content:_c,chapter:_h,...item})=>item):null);
    }
    case "read_project_revision": {
      const {p_revision}=await input();if(p_revision===slow)await sleep(900);const row=revisions.find(x=>x.id===p_revision);
      return send(role==="owner"&&row?{kind:row.kind,entityId:row.entityId,content:row.content,current:entry[row.kind],seen:seen(row.kind)}:null);
    }
    case "restore_commentary_wording": {
      const value=await input();restores.push(value);
      if(value.p_seen!==seen("commentary")) return send({code:"40001",message:"Entry changed since it was shown"},409);
      add("commentary",22,3,entry.commentary,jewish,"1");
      entry.commentary={title:value.p_title||null,body:value.p_body,document:value.p_document,style:value.p_style,end:value.p_end,notes:value.p_notes};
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
const root=base+"/projects/history-fixture",history=root+"/tools/history";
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
  const {c,page,errors}=await open(width,jewish,scheme);
  // From the chapter being edited to that chapter's history.
  await page.goto(root+"/commentary/joel/3");
  const link=page.getByRole("link",{name:/^Version history for Joel 3/}).filter({visible:true}).first();await link.waitFor();await fits(page);
  // The reader adds the previous chapter above once it has loaded; wait for that to finish.
  await page.locator('[data-reader-chapter][data-chapter="2"]').waitFor();await page.waitForTimeout(600);await link.waitFor();
  const size=await link.boundingBox();assert(size.width>=44&&size.height>=44,"44px link");
  if(shots&&width===390)await page.screenshot({path:shots+"/history-editor-390.png"});
  await link.click();await page.waitForURL(u=>u.pathname.endsWith("/tools/history")&&u.searchParams.get("chapter")==="3");
  const list=page.getByRole("region",{name:"Earlier versions"});await list.waitFor();
  const text=await list.innerText();
  assert.match(text,/Commentary, changed .* by Daniel Price/);assert.match(text,/Translation, changed .* by a former member/);assert.match(text,/Article, changed/);assert.doesNotMatch(text,/Older/);
  assert.equal(lists.at(-1).p_chapter,3);
  const rows=list.locator("li"),note=rows.filter({hasText:"Commentary, changed"}).first();
  const start=structuredClone(entry.commentary),count=await rows.count();
  await rows.filter({hasText:"Commentary, changed"}).last().locator("summary").click();
  const last=rows.filter({hasText:"Commentary, changed"}).last();
  await last.locator("del").first().waitFor();assert.match(await last.innerText(),/Footnote 1/);
  assert.equal(await last.locator("del").first().evaluate(x=>getComputedStyle(x).textDecorationLine),"line-through");
  // A verse translation this person may not edit is readable but offers no restore.
  const verse=rows.filter({hasText:"Translation, changed"}).first();await verse.locator("summary").click();
  await verse.getByText("You can’t edit this, so you can’t restore it.").waitFor();assert.equal(await verse.getByRole("button",{name:"Restore version"}).count(),0);
  // Two saved versions of the same verse, the earlier one first, whichever row is open.
  const pick=verse.getByRole("combobox",{name:"Compare with"});assert.equal(await readMenuValue(pick),"current");assert((await pick.boundingBox()).height>=44);
  const ids=revisions.filter(x=>x.entityId===301).map(x=>x.id);assert.equal(ids.length,2);
  await selectMenuValue(pick,String(ids[1]));await verse.getByRole("heading",{name:/^What changed between Dec .* and Dec /}).waitFor();
  const words2=()=>verse.locator("p[dir=auto]").first().evaluate(p=>({removed:[...p.querySelectorAll("del")].map(x=>x.textContent).join(" "),added:[...p.querySelectorAll("ins")].map(x=>x.textContent).join(" ")}));
  let shown=await words2();assert.match(shown.removed,/\[removed\] .*shall/);assert.match(shown.removed,/λόγος/);assert.match(shown.added,/\[added\] .*spirit/);
  assert.equal(await verse.getByRole("button",{name:"Restore version"}).count(),0);await fits(page);
  if(shots)await verse.screenshot({path:`${shots}/history-versions-${width}.png`});
  const twin=rows.filter({hasText:"Translation, changed"}).last();await twin.locator("summary").click();const second=twin.getByRole("combobox",{name:"Compare with"});await second.waitFor();
  await selectMenuValue(second,String(ids[0]));await twin.getByRole("heading",{name:/^What changed between/}).waitFor();
  assert.equal(await twin.locator("p[dir=auto]").first().innerText(),await verse.locator("p[dir=auto]").first().innerText(),"The same two versions read the same from either row");
  await page.evaluate(()=>document.documentElement.dir="rtl");await page.waitForTimeout(200);await fits(page);await page.evaluate(()=>document.documentElement.removeAttribute("dir"));
  // Choosing again before the first answer arrives shows only the last choice.
  slow=ids[1];await selectMenuValue(pick,"current");await selectMenuValue(pick,String(ids[1]));await selectMenuValue(pick,"current");
  await verse.getByRole("heading",{name:"What changed since this version"}).waitFor();await page.waitForTimeout(2200);slow=0;
  assert.equal(await verse.getByRole("heading",{name:/between/}).count(),0);await verse.getByText("You can’t edit this, so you can’t restore it.").waitFor();
  // A version removed meanwhile is reported, and the current wording can still be chosen.
  const gone=revisions.splice(revisions.findIndex(x=>x.id===ids[1]),1)[0];await selectMenuValue(pick,String(ids[1]));await verse.getByText("One of these versions is no longer available.").waitFor();
  await selectMenuValue(pick,"current");await verse.locator("ins").first().waitFor();
  revisions.push(gone);revisions.sort((a,b)=>b.id-a.id);
  const essay=rows.filter({hasText:"Article, changed"}).first();await essay.locator("summary").click();await essay.getByRole("heading",{name:"Title"}).waitFor();assert.equal(await essay.getByRole("combobox").count(),0,"Nothing else to compare with");
  await fits(page);
  if(shots)await page.screenshot({path:`${shots}/history-chapter-${width}.png`,fullPage:true});
  // Someone saves while the comparison is open: nothing is replaced, and the newer wording is shown.
  const newer=words("A newer thought about the day of the LORD.");entry.commentary=newer;
  await last.getByRole("button",{name:"Restore version"}).click();
  const dialog=page.getByRole("dialog",{name:"Restore this version?"}).or(page.getByRole("alertdialog",{name:"Restore this version?"}));
  const tries=restores.length;await dialog.getByRole("button",{name:"Cancel"}).click();assert.equal(restores.length,tries);
  await last.getByRole("button",{name:"Restore version"}).click();await dialog.getByRole("button",{name:"Restore version"}).click();
  await last.getByText("This entry changed after you opened this version. Nothing was replaced.").waitFor();
  assert.equal(restores.length,tries+1);assert.deepEqual(entry.commentary,newer);assert.equal(await last.getByRole("button",{name:"Restore version"}).count(),0);
  if(shots&&width===390)await last.screenshot({path:shots+"/history-changed-390.png"});
  await last.getByRole("button",{name:"Try again"}).click();await last.getByText("newer").first().waitFor();
  // Now it restores, and what it replaced can be put back.
  await last.getByRole("button",{name:"Restore version"}).click();await dialog.getByRole("button",{name:"Restore version"}).click();
  await page.getByText("Version restored.").waitFor();
  assert.match(entry.commentary.body,/^The first word is רֵאשִׁית/);assert.deepEqual(entry.commentary.notes.map(x=>x.body),["See Amos 5:18."]);
  await page.waitForFunction(n=>document.querySelectorAll('section[aria-label="Earlier versions"] li').length===n,count+1);
  await note.locator("summary").click();await note.getByText("newer").first().waitFor();
  await note.getByRole("button",{name:"Restore version"}).click();await dialog.getByRole("button",{name:"Restore version"}).click();
  await page.waitForFunction(n=>document.querySelectorAll('section[aria-label="Earlier versions"] li').length===n,count+2);
  assert.equal(entry.commentary.body,newer.body);
  // Back to the state the next width expects.
  entry.commentary=start;
  // The whole project, a page at a time.
  await page.getByRole("link",{name:"Whole project"}).click();await page.waitForURL(u=>!u.search);
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Earlier versions"] li').length===30);
  assert.equal(lists.at(-1).p_chapter,null);
  await page.getByRole("button",{name:"Show earlier versions"}).click();
  await page.waitForFunction(n=>document.querySelectorAll('section[aria-label="Earlier versions"] li').length===n,revisions.length);
  assert.equal(await page.getByRole("button",{name:"Show earlier versions"}).count(),0);
  await page.goto(history+"?book=joel&chapter=4");await page.getByText("No earlier versions in this chapter.").waitFor();await fits(page);
  assert.deepEqual(errors,[]);await c.close();
  console.log(width+"px chapter history, comparison, concurrent edit, restore and undo PASS");
 }
 {// People who only read get neither the button nor the page.
  const {c,page}=await open(1280,christian);await page.goto(root+"/commentary/joel/3");
  await page.getByRole("button",{name:/^View articles for Joel 3/}).first().waitFor();assert.equal(await page.getByRole("link",{name:/^Version history/}).count(),0);
  const before=lists.length;await page.goto(history+"?book=joel&chapter=3");assert.equal(await page.getByRole("region",{name:"Earlier versions"}).count(),0);assert.equal(lists.length,before);await c.close();
 }
 {// Switched off: no button and no page, even for the owner.
  toolsOn=false;const {c,page}=await open(1280,jewish);await page.goto(root+"/commentary/joel/3");
  await page.getByRole("button",{name:/^View articles for Joel 3/}).first().waitFor();assert.equal(await page.getByRole("link",{name:/^Version history/}).count(),0);
  const before=lists.length;await page.goto(history);assert.equal(lists.length,before);await c.close();
 }
 console.log("Viewers and switched-off projects have no history PASS");
 // With several chapters on the page, every verse action says which passage it is for (#223).
 toolsOn=true;
 for(const width of [390,1280]){
  const {c,page,errors}=await open(width,jewish);await page.goto(root+"/commentary/joel/3");
  await page.locator('[data-reader-chapter][data-chapter="2"]').waitFor();await page.waitForTimeout(600);
  const names=await page.evaluate(()=>[...document.querySelectorAll("main button,main a[href]")].filter(el=>el.checkVisibility()).map(el=>el.getAttribute("aria-label")??"").filter(name=>/verse|\d+:\d+|^(Open commentary|Edit translation|Permalink|Save passage)/i.test(name)));
  for(const action of ["Open commentary for","Edit translation for"])for(const verse of ["Joel 2:1","Joel 3:1"])assert.equal(names.filter(name=>name===`${action} ${verse}`).length,1,`${action} ${verse}`);
  assert.deepEqual(names.filter(name=>/^(Open commentary|Edit translation|Permalink|Save passage)/.test(name)&&!/Joel \d+:\d+/.test(name)),[],"no action without its passage");
  assert.equal(new Set(names).size,names.length,"no two actions share a name");
  await page.getByRole("button",{name:"Open commentary for Joel 3:2",exact:true}).click();
  const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});await panel.waitFor();
  await panel.getByRole("heading",{name:"Joel 3:2",exact:true}).waitFor();
  await panel.getByRole("button",{name:/^Add commentary/}).first().click();
  // The dialog keeps its name once the editor fills the phone, and the editor is described by its passage.
  const editor=panel.getByRole("region",{name:"Add commentary editor"});await editor.waitFor();
  assert.match(await editor.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby")).textContent),/^Joel 3:2/);
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log("Verse actions and the commentary editor name their passage across chapters PASS");
 // A footnote number in the commentary moves the commentary only: the reader beside it, or behind the phone sheet, stays put.
 noted={body:"Abraham was before Adam {{fn:4}}\n"+"A long line of commentary.\n".repeat(60)+"See {{fn:1}} too.",notes:[1,2,3,4].map(sort_order=>({sort_order,body:"Note "+sort_order}))};
 for(const width of [390,768,1280]){
  const {c,page,errors}=await open(width,jewish);await page.setViewportSize({width,height:600});await page.goto(root+"/commentary/joel/3");await page.waitForTimeout(700);
  await page.getByRole("button",{name:"Open commentary for Joel 3:1",exact:true}).click();
  const pane=page.locator(".studio-commentary-surface:visible"),link=pane.getByRole("link",{name:"Footnote 4"}),note=pane.getByRole("list",{name:"Footnotes"}).getByRole("listitem").filter({hasText:"Note 4"});
  await pane.getByRole("button",{name:/^View more/}).click();await link.waitFor();await page.waitForTimeout(500);
  const read=()=>page.evaluate(()=>[scrollY,document.querySelector(".studio-commentary-surface:is(aside,:popover-open,[open])")?.getBoundingClientRect().top]),inPane=target=>target.evaluate(el=>{const box=el.getBoundingClientRect(),view=el.closest(".studio-commentary-surface").getBoundingClientRect();return box.top>=view.top&&box.bottom<=Math.min(view.bottom,innerHeight)+1;});
  // Neighbouring chapters load as the page moves; wait until they have.
  let place=await read();for(let still=0;still<4;){await page.waitForTimeout(250);const next=await read();still=String(next)===String(place)?still+1:0;place=next;}const address=page.url();
  assert(!await inPane(note),"the note starts out of sight");
  await link.click();await page.waitForTimeout(400);assert(await inPane(note),"the note is shown "+width);assert.deepEqual(await read(),place,"the reader stays where it was "+width);assert(await note.evaluate(el=>el===document.activeElement));assert.equal(page.url(),address);
  if(shots)await page.screenshot({path:`${shots}/footnote-${width}.png`});
  await pane.getByRole("link",{name:"Footnote 1"}).press("Enter");await page.waitForTimeout(200);assert.match(await page.evaluate(()=>document.activeElement.textContent),/Note 1/);assert.deepEqual(await read(),place,"nor by keyboard "+width);
  await fits(page);assert.deepEqual(errors,[]);await c.close();
 }
 noted=null;console.log("Commentary footnotes move the commentary panel only PASS");
}finally{await browser?.close();app.kill();api.close();}
