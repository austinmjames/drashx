// A visitor writes beside a verse without an account, then signs in, creates a project and imports (AUS-292).
// Optimized local build with both gates on; the real import functions run in a disposable PGlite database. No hosted service.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz");
const actor="26700000-0000-4000-8000-000000000001",user={id:actor,email:"starter-fixture@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{},created_at:"2026-12-28T19:00:00Z"};
await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[actor,user.email]);
await db.query("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d",[actor]);
const source=JSON.parse(await readFile("data/texts/tanakh/job.json","utf8")).verses.find(v=>v.osisId==="Job.2.1");
const work=(await db.query("select id from public.works where slug='tanakh'")).rows[0].id;
const book=(await db.query("select id from public.books where work_id=$1 and slug='job'",[work])).rows[0].id;
const chapter=(await db.query("insert into public.chapters(book_id,number) values($1,2) on conflict(book_id,number) do update set number=excluded.number returning id",[book])).rows[0].id;
const verse=(await db.query("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Job.2.1',$2) on conflict(osis_id) do update set original_text=excluded.original_text returning id",[chapter,source.original])).rows[0].id;
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
await db.query("update private.guest_reader_import_controls set enabled=true");
let chain=Promise.resolve(),inserts=0,inviteWrites=0,requests=[],lose=false;
function asActor(sql,params=[]){const job=async()=>{await db.exec("begin;set local role authenticated");try{await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[actor,JSON.stringify({sub:actor,role:"authenticated"})]);const result=await db.query(sql,params);await db.exec("commit");return result.rows;}catch(e){await db.exec("rollback");throw e;}};const result=chain.then(job);chain=result.catch(()=>{});return result;}
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{const parts=[];for await(const p of req)parts.push(p);return JSON.parse(Buffer.concat(parts).toString()||"{}");};
 if(req.method!=="GET"&&name!=="user")requests.push([name,id??null]);
 try{
  if(name==="user")return id===actor?send(user):send({message:"Not signed in"},401);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(id===actor?requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})):[]);
  if(name==="profiles")return send(id===actor?[{id:actor,full_name:"Starter Fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(id!==actor)return send([]);
  if(name==="projects"&&req.method==="POST"){const p=await body();assert.equal(p.owner_id,actor);await asActor("insert into public.projects(slug,title,description,owner_id) values($1,$2,$3,$4)",[p.slug,p.title,p.description,p.owner_id]);inserts++;return send(null,201);}
  if(name==="projects"){const slug=url.searchParams.get("slug")?.slice(3),ids=url.searchParams.get("id");return send((await asActor("select * from public.projects")).filter(p=>(!slug||p.slug===slug)&&(!ids||new RegExp("\\b"+p.id+"\\b").test(ids))));}
  if(name==="project_members"){const project=url.searchParams.get("project_id")?.slice(3);return send((await asActor("select * from public.project_members")).filter(p=>!project||String(p.project_id)===project));}
  if(name==="books")return send([{id:book,work_id:work,slug:"job",title:"Job",osis_code:"Job",sort_order:1,works:{title:"Tanakh",language_code:"hbo",sort_order:1},chapters:[{number:2}]}]);
  if(name==="chapters")return send([{id:chapter,book_id:book,number:2}]);
  if(name==="verses")return send([{id:verse,chapter_id:chapter,osis_id:"Job.2.1",number:1}]);
  if(name==="project_progress")return send({commentaries:0,unresolvedReplies:0,articleCount:0,originalWordCount:0,books:[]});
  if(name==="my_username_status")return send({handle:"starter-fixture",has_claimed:true});
  if(name==="my_start_translations"||name==="my_import_sources")return send([]);
  if(/^(request_username_project_invite|create_email_project_invite|invite_member|create_single_use_invite)$/.test(name)){inviteWrites++;return send(null);}
  if(name==="guest_reader_import_available"){const p=await body();return send((await asActor("select public.guest_reader_import_available($1) data",[p.p_project]))[0].data);}
  if(name==="import_guest_reader_draft"){const p=await body();const data=(await asActor("select public.import_guest_reader_draft($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) data",[p.p_project,p.p_id,p.p_revision,p.p_kind,p.p_book,p.p_chapter,p.p_verse,p.p_end,p.p_title,p.p_body]))[0].data;if(lose){lose=false;return send({code:"XX000",message:"Lost answer"},500);}return send(data);}
  return send([]);
 }catch(e){console.error("fixture error",name,e.message);return send({code:e.code??"XX000",message:"Fixture error"},400);}
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4850),base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,DRASHX_GUEST_READER_DRAFTS_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<90&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280].filter(w=>!process.env.DRASHX_TEST_WIDTH||Number(process.env.DRASHX_TEST_WIDTH)===w)){
   const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   await c.addInitScript(()=>localStorage.setItem("drashx:screen-tips",'{"seenGuides":[],"hideAllGuides":true}'));
   const page=await c.newPage();page.setDefaultTimeout(25000);
   const shots=process.env.DRASHX_SHOTS,shot=async name=>{if(shots)await page.screenshot({path:`${shots}/guest-${name}-${width}.png`});},fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const kept=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("drashx:guest-reader-draft:v1:")).map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>a.updatedAt-b.updatedAt)),rows=sql=>asActor(sql);
   const faults=[];page.on("pageerror",e=>faults.push(e.message));requests=[];
   const phone=width<768,openVerse=async(p=page)=>{await p.locator('[id="Job.2.1-commentary-trigger"]').click();},tab=name=>page.getByRole("tab",{name,exact:true}).click();
   // Writing without an account.
   await page.goto(base+"/read/job/2");await openVerse();const text=page.getByRole("textbox",{name:"Commentary",exact:true}),saveIt=page.getByRole("button",{name:"Save commentary"});await text.waitFor();assert(await saveIt.isDisabled());
   await text.fill("First thought\nSecond line");await fits();await shot("write");
   // Another tab and back keeps the words in progress.
   await tab("Notes");const note=page.getByRole("textbox",{name:"Note",exact:true});await note.waitFor();assert.equal(await note.inputValue(),"");await tab("Commentary");assert.equal(await text.inputValue(),"First thought\nSecond line");
   await saveIt.click();const first=page.getByRole("dialog",{name:"Saved in this browser"});await first.waitFor();await sleep(150);await shot("saved");
   const signup=new URL(await first.getByRole("link",{name:"Create free account"}).getAttribute("href"),base);assert.equal(signup.pathname,"/register");const back=signup.searchParams.get("returnTo");assert(back.startsWith("/read/job/2?v=1")&&!signup.href.includes("thought"),"the address carries the verse and no text");
   await first.getByRole("button",{name:"Continue as guest"}).click();await first.waitFor({state:"detached"});assert.equal((await kept()).length,1,"closing never deletes");await page.getByText("1 draft in this browser.",{exact:false}).filter({visible:true}).waitFor();
   // Later saves do not ask again; the quiet line can be hidden.
   await tab("Notes");await note.fill("Private question");await page.keyboard.press("Control+Enter");await page.getByText("Saved in this browser.",{exact:true}).waitFor();assert.equal(await first.count(),0);await page.getByText("2 drafts in this browser.",{exact:false}).filter({visible:true}).waitFor();await fits();await shot("notes");
   await page.getByRole("button",{name:"Hide this message"}).click();await tab("Commentary");assert.equal(await page.getByText("2 drafts in this browser.",{exact:false}).filter({visible:true}).count(),0);
   // Edit, then a change from another tab arrives by itself.
   await tab("Commentary");await page.getByRole("button",{name:"Edit draft for Job 2:1"}).click();await text.fill("First thought, better");await saveIt.click();await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.includes("guest-reader-draft")&&JSON.parse(localStorage.getItem(k)).revision===2));
   await page.reload();if(phone||!(await page.getByRole("list",{name:"Your drafts on this verse"}).count()))await openVerse();await page.getByText("First thought, better",{exact:true}).waitFor();
   const other=await c.newPage();await other.goto(base+"/read/job/2");await openVerse(other);await other.getByRole("button",{name:"Add commentary",exact:true}).click();await other.getByRole("textbox",{name:"Commentary",exact:true}).fill("From another tab");await other.getByRole("button",{name:"Save commentary"}).click();await other.getByText("From another tab",{exact:true}).waitFor();await other.close();await page.getByText("From another tab",{exact:true}).waitFor();
   await page.getByRole("button",{name:"All drafts"}).click();const all=page.getByRole("dialog",{name:"Drafts in this browser"});assert.equal(await all.getByRole("listitem").count(),3);await shot("all");await all.getByRole("button",{name:"Close"}).click();
   const row=page.getByRole("list",{name:"Your drafts on this verse"}).getByRole("listitem").filter({hasText:"From another tab"});await row.getByRole("button",{name:"Delete draft for Job 2:1"}).click();await page.getByRole("button",{name:"Cancel",exact:true}).last().click();assert.equal((await kept()).length,3);await row.getByRole("button",{name:"Delete draft for Job 2:1"}).click();await page.getByRole("button",{name:"Delete draft",exact:true}).click();await row.waitFor({state:"detached"});assert.equal((await kept()).length,2);
   assert.deepEqual(requests.filter(([name])=>!/capability|available|status/.test(name)),[],"a guest writes nothing to the service: "+JSON.stringify(requests));
   // Signed in: the same verse offers a project, then the project asks once.
   await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);await page.goto(base+back);await page.getByText("You can then import 2 drafts from this browser.").waitFor();assert.equal(await page.getByText("First thought, better").count(),0,"words are not shown to an account by themselves");await shot("signed-in");
   await page.locator("a[href*=\"openCommentary=1\"]",{hasText:"Create project"}).filter({visible:true}).click();await page.getByLabel("Project name",{exact:true}).fill("Guest "+width);await page.getByRole("button",{name:"Create project",exact:true}).click();await page.waitForURL(u=>u.pathname===`/projects/guest-${width}/commentary/job/2`);
   const ask=page.getByRole("complementary",{name:"Drafts in this browser"});if(phone&&!(await page.getByRole("button",{name:"Back to reader"}).waitFor({timeout:4000}).then(()=>true,()=>false)))await openVerse();await ask.getByText(`Import 2 drafts from this browser into Guest ${width}?`).waitFor();assert(await ask.evaluate(n=>{const b=n.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;}),"the question is on the screen");await fits();await shot("ask");
   await ask.getByRole("button",{name:"Skip"}).click();await ask.waitFor({state:"detached"});assert.equal((await kept()).length,2);await page.goto(base+`/projects/guest-${width}/commentary/job/2?v=1`);await page.locator(`[id="Job.2.1-commentary-trigger"]`).waitFor();await sleep(900);assert.equal(await ask.count(),0,"Skip is remembered");
   if(phone&&await page.getByRole("button",{name:"Back to reader"}).isVisible())await page.getByRole("button",{name:"Back to reader"}).click();
   await openVerse();await tab("Notes");await page.getByRole("button",{name:"2 drafts in this browser"}).click();const review=page.getByRole("dialog",{name:"Import drafts"});await review.getByRole("region",{name:`Commentary to Guest ${width}`}).getByText("First thought, better").waitFor();await review.getByRole("region",{name:"Notes to your private notebook"}).getByText("Private question").waitFor();await fits();await shot("review");
   // One at a time, with a lost answer: the draft stays, and trying again adds nothing twice.
   await review.getByRole("region",{name:"Notes to your private notebook"}).getByRole("checkbox").uncheck();lose=true;await review.getByRole("button",{name:"Import 1 draft"}).click();await review.getByText("Not confirmed. It is still in this browser; try again.").waitFor();const held=await kept();assert.equal(held.length,2);assert(held.some(d=>d.claim));
   await review.getByRole("checkbox").last().check();await review.getByRole("button",{name:"Import 2 drafts"}).click();await review.waitFor({state:"detached"});await page.getByText("2 drafts imported.").waitFor();assert.deepEqual(await kept(),[]);
   const project=(await rows(`select id from public.projects where slug='guest-${width}'`))[0].id,commentary=await rows(`select body,kind from public.commentaries where project_id=${project}`);assert.deepEqual(commentary,[{body:"First thought, better",kind:"note"}],"the private note is not in the manuscript, and nothing is doubled");
   const notes=(await db.query("select (select b.title from private.research_notebooks b where b.id=n.notebook_id) notebook,reference,body from private.research_notebook_notes n where user_id=$1 and body='Private question'",[actor])).rows;assert.equal(notes.length,[320,390,768,1280].filter(w=>!process.env.DRASHX_TEST_WIDTH||Number(process.env.DRASHX_TEST_WIDTH)===w).indexOf(width)+1,JSON.stringify(notes));assert.equal(notes[0].notebook,"Guest reader drafts");
   assert.deepEqual(faults,[]);await c.close();console.log(width,"guest writing, first-save message, sign-in, one question, skip, lost answer and import PASS");
 }
}finally{await browser?.close();app.kill();fixture.closeAllConnections();fixture.close();await db.close();}
