// Run after optimized build. Actual Next form/action with disposable PGlite owner membership;
// no hosted SQL, email, credentials or network beyond loopback.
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
let chain=Promise.resolve(),inserts=0,inviteWrites=0;
function asActor(sql,params=[]){const job=async()=>{await db.exec("begin;set local role authenticated");try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);const result=await db.query(sql,params);await db.exec("commit");return result.rows;}catch(e){await db.exec("rollback");throw e;}};const result=chain.then(job);chain=result.catch(()=>{});return result;}
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{const parts=[];for await(const p of req)parts.push(p);return JSON.parse(Buffer.concat(parts).toString()||"{}");};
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
  return send([]);
 }catch(e){console.error("fixture error",name,e.message);return send({code:e.code??"XX000",message:"Fixture error"},400);}
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4850),base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<90&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280].filter(w=>!process.env.DRASHX_TEST_WIDTH||Number(process.env.DRASHX_TEST_WIDTH)===w)){
   const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
   const page=await c.newPage();page.setDefaultTimeout(25000);
   await page.goto(base+"/projects/new");
   const title="Starter "+width;await page.getByLabel("Project name",{exact:true}).fill(title);
   await page.getByRole("button",{name:"Choose a chapter",exact:true}).click();
   const dialog=page.getByRole("dialog",{name:"Choose a starting chapter",exact:true});
   const search=dialog.getByRole("searchbox",{name:"Find a book or chapter"});
   await search.fill("Job 43");await dialog.getByText(/No matching chapter/).waitFor();
   await search.fill("Job");await dialog.getByRole("button",{name:"Job",exact:true}).click();await dialog.getByRole("button",{name:"Chapter 2",exact:true}).click();
   await page.getByRole("button",{name:"Job 2",exact:true}).waitFor();
   assert.equal(await page.getByLabel("Project name",{exact:true}).inputValue(),title);
   await page.getByRole("button",{name:"Job 2",exact:true}).click();await dialog.getByRole("searchbox").fill("Genesis 1");await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
   await page.getByRole("button",{name:"Job 2",exact:true}).waitFor();
   await page.getByRole("button",{name:"Clear starting chapter",exact:true}).click();await page.getByRole("button",{name:"Choose a chapter",exact:true}).click();
   await search.fill("Job 2");await dialog.getByRole("button",{name:"Job 2",exact:true}).click();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const previous=inserts;await page.getByRole("button",{name:"Create project",exact:true}).click();
   await page.waitForURL(u=>u.pathname===`/projects/starter-${width}/commentary/job/2`);
   await page.getByRole("button",{name:"Open commentary for Job 2:1",exact:true}).waitFor();
   const owner=(await asActor("select p.slug,m.role from public.projects p join public.project_members m on p.id=m.project_id where p.slug=$1",["starter-"+width]))[0];assert.equal(owner.role,"owner");assert.equal(inserts,previous+1);
   const guide=page.getByRole("link",{name:"Invite collaborators",exact:true});await guide.waitFor();assert.equal(await guide.getAttribute("href"),`/projects/starter-${width}?tab=people&openInvite=1#project-invites`);
   await page.getByRole("button",{name:"Open commentary for Job 2:1",exact:true}).click();
   await page.getByRole("button",{name:"Add commentary",exact:true}).first().click();
   await page.getByRole("region",{name:"Add commentary editor",exact:true}).waitFor();
   assert.equal(inviteWrites,0);
   // A new project has its own welcome; the first-visit tip waits for the next one (AUS-299).
   assert.equal(await page.locator("[data-tip]").count(),0);
   {const later=await c.newPage();later.setDefaultTimeout(15000);await later.goto(base+`/projects/starter-${width}/commentary/job/2`);await later.getByRole("button",{name:"Open commentary for Job 2:1",exact:true}).waitFor();await later.bringToFront();await later.locator('[data-tip="project"]').getByText("Select a verse number to write commentary.").waitFor();await later.waitForTimeout(300);if(process.env.DRASHX_SHOTS)await later.screenshot({path:`${process.env.DRASHX_SHOTS}/tip-project-${width}.png`});await later.close();}
   if(width>=768){// Looking something up keeps the unsaved note, and leaving from there still asks first (AUS-295).
    const composer=page.getByRole("region",{name:"Add commentary editor",exact:true}),note=composer.getByRole("textbox",{name:"Commentary",exact:true}),draft="Kept while I look something up.";
    await note.fill(draft);await page.getByRole("tab",{name:"Research",exact:true}).click();await composer.waitFor({state:"hidden"});
    const panel=page.getByRole("tabpanel",{name:"Research"}),row=panel.getByRole("region",{name:"Related passages"}).locator("details").first(),here=page.url();
    await row.locator("summary").click();await row.getByRole("link",{name:"Open passage"}).click();
    const ask=page.getByRole("dialog",{name:"Leave this editor?"});await ask.waitFor();await page.keyboard.press("Escape");await ask.waitFor({state:"hidden"});assert.equal(page.url(),here);
    await page.getByRole("tab",{name:"Commentary",exact:true}).click();await composer.waitFor();assert.equal((await note.textContent()).trim(),draft);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   if(process.env.DRASHX_SHOTS&&width>=768){await page.screenshot({path:process.env.DRASHX_SHOTS+`/writing-${width}.png`});}
   if(width===1280){
    await page.goto(base+"/projects/new");
    await page.getByLabel("Project name",{exact:true}).fill("Do not create");
    await page.getByLabel("Project name",{exact:true}).evaluate(input=>{const form=input.form;for(const [name,value] of [["book","job"],["chapter","999"]]){const el=document.createElement("input");el.type="hidden";el.name=name;el.value=value;form.append(el);}});
    await page.getByRole("button",{name:"Create project",exact:true}).click();try{await page.getByText("Choose an available starting chapter, or leave it blank.",{exact:false}).waitFor();}catch(e){console.error(page.url(),"inserts",inserts,"expected",previous+1,await page.locator("main:visible").allInnerTexts());throw e;}assert.equal(inserts,previous+1);
    await page.goto(base+"/projects/new?book=job&chapter=2&v=1");await page.getByText("Starting passage: Job 2:1",{exact:true}).waitFor();
    await page.getByLabel("Project name",{exact:true}).fill("Reader origin");await page.getByRole("button",{name:"Create project",exact:true}).click();await page.waitForURL(u=>u.pathname==="/projects/reader-origin/commentary/job/2"&&u.searchParams.get("v")==="1");assert.equal(inserts,previous+2);
    await page.goto(base+"/projects/new");await page.getByLabel("Project name",{exact:true}).fill("Choose later");await page.getByRole("button",{name:"Create project",exact:true}).click();await page.waitForURL(u=>u.pathname==="/projects/choose-later");assert.equal(inserts,previous+3);
   }
   await c.close();console.log(width,"exact chapter creation, actual owner membership and first commentary composer PASS");
 }
}finally{await browser?.close();app.kill("SIGTERM");fixture.closeAllConnections();await new Promise(r=>fixture.close(r));await db.close();}
