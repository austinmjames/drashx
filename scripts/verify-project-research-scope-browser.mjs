// AUS-301: actual project reader precedence on mobile and desktop, with disposable PGlite membership and synthetic preferences.
// No hosted database, account, or service. Verify public fetches omit cookies and the private reader referrer.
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
const source=JSON.parse(await readFile("data/texts/tanakh/isaiah.json","utf8")).verses.find(v=>v.osisId==="Isa.40.3");
const work=(await db.query("select id from public.works where slug='tanakh'")).rows[0].id;
const book=(await db.query("select id from public.books where work_id=$1 and slug='isaiah'",[work])).rows[0].id;
const chapter=(await db.query("insert into public.chapters(book_id,number) values($1,40) on conflict(book_id,number) do update set number=excluded.number returning id",[book])).rows[0].id;
const verse=(await db.query("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,3,'Isa.40.3',$2) on conflict(osis_id) do update set original_text=excluded.original_text returning id",[chapter,source.original])).rows[0].id;
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
let chain=Promise.resolve(),projectTradition="judaism",personalReligion="Christianity";
function asActor(sql,params=[]){const job=async()=>{await db.exec("begin;set local role authenticated");try{await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[actor,JSON.stringify({sub:actor,role:"authenticated"})]);const result=await db.query(sql,params);await db.exec("commit");return result.rows;}catch(e){await db.exec("rollback");throw e;}};const result=chain.then(job);chain=result.catch(()=>{});return result;}
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 try{
  if(name==="user")return id===actor?send(user):send({message:"Not signed in"},401);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(id===actor?requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})):[]);
  if(name==="profiles")return send(id===actor?[{id:actor,full_name:"Starter Fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(id!==actor)return send([]);
  if(name==="projects"){const slug=url.searchParams.get("slug")?.slice(3),ids=url.searchParams.get("id");return send((await asActor("select * from public.projects")).filter(p=>(!slug||p.slug===slug)&&(!ids||new RegExp("\\b"+p.id+"\\b").test(ids))));}
  if(name==="project_members"){const project=url.searchParams.get("project_id")?.slice(3);return send((await asActor("select * from public.project_members")).filter(p=>!project||String(p.project_id)===project));}
  if(name==="public_profile_drafts")return send([{religion:personalReligion,denomination:null}]);
  if(name==="project_browse_traditions")return send(projectTradition?(await asActor("select slug from public.projects")).map(p=>({tradition:projectTradition,projects:{slug:p.slug}})):[]);
  if(name==="books")return send([{id:book,work_id:work,slug:"isaiah",title:"Isaiah",osis_code:"Isa",sort_order:1,works:{title:"Tanakh",language_code:"hbo",sort_order:1},chapters:[{number:40}]}]);
  if(name==="chapters")return send([{id:chapter,book_id:book,number:40}]);
  if(name==="verses")return send([{id:verse,chapter_id:chapter,osis_id:"Isa.40.3",number:3}]);
  if(name==="project_progress")return send({commentaries:0,unresolvedReplies:0,articleCount:0,originalWordCount:0,books:[]});
  if(name==="my_username_status")return send({handle:"starter-fixture",has_claimed:true});
  if(name==="my_start_translations"||name==="my_import_sources")return send([]);
  return send([]);
 }catch(e){console.error("fixture error",name,e.message);return send({code:e.code??"XX000",message:"Fixture error"},400);}
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4858),base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,DRASHX_GUEST_READER_DRAFTS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<90&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await asActor("insert into public.projects(slug,title,description,owner_id) values('research-scope-fixture','Research scope fixture','',$1)",[actor]);
 for(const width of [390,1280]) for(const [tradition,personal,scope,hasNt] of [["judaism","Christianity","tanakh",false],["christianity","Islam","bible",true],[null,"Islam","quran",false],[null,"",null,false]]) {
  projectTradition=tradition;personalReligion=personal;const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,serviceWorkers:"block"});await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addInitScript(()=>localStorage.setItem("drashx:screen-tips",'{"seenGuides":[],"hideAllGuides":true}'));const page=await c.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));page.on("request",r=>{if(new URL(r.url()).pathname==="/api/research/verse")console.log("requested",r.url())});
  try {await page.goto(base+`/projects/research-scope-fixture/commentary/isaiah/40`);const trigger=page.locator('[id="Isa.40.3-commentary-trigger"]');await trigger.waitFor();await trigger.click();const tab=page.getByRole("tab",{name:"Research",exact:true});await tab.waitFor();const asked=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/research/verse",{timeout:15000});const [answer]=await Promise.all([asked,tab.click()]);assert.equal(new URL(answer.url()).searchParams.get("collection"),scope);assert.equal(answer.status(),200);const headers=await answer.request().allHeaders();assert.equal(headers.cookie,undefined,"no auth cookies on public related passage request");assert.equal(headers.referer,undefined,"no private project referrer");const data=await answer.json();assert.equal(data.passages.some(p=>["matthew","mark","luke","john"].includes(p.slug)),hasNt);assert.equal(data.passages.length>0,scope!=="quran");await page.getByRole("button",{name:"Filter research"}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(faults,[]);console.log(width,"project precedence",scope,"PASS");}
  catch(e){console.log("failure",width,scope,String(e),page.url(),(await page.locator("body").innerText()).slice(-1000));throw e;}finally{await c.close();}
 }
}finally{await browser?.close();if(app.exitCode===null){app.kill();await once(app,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();await db.close();}
