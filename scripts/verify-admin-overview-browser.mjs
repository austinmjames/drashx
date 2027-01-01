// Real optimized Next route backed by a disposable PGlite schema and loopback API.
// Only synthetic IDs and aggregate test records. No hosted credentials/network.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE to isolated test dependency");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz");
const admin="81010000-0000-4000-8000-000000000001",member="81010000-0000-4000-8000-000000000002",pending="81010000-0000-4000-8000-000000000003";
const users=new Map([admin,member,pending].map((id,i)=>[id,{id,email:`demo-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
await db.query("insert into auth.users(id,email,created_at,email_confirmed_at) values($1,'admin@example.invalid',now()-interval '3 days',now()-interval '2 days'),($2,'viewer@example.invalid',now()-interval '1 day',now()-interval '1 day'),($3,'unconfirmed@example.invalid',now(),null)",[admin,member,pending]);
await db.query("insert into private.site_admins(user_id) values($1)",[admin]);
const adminHandle=(await db.query("select handle from private.usernames where user_id=$1",[admin])).rows[0].handle;
const project=(await db.query("insert into public.projects(slug,title,owner_id) values('admin-overview-fixture','PRIVATE-MANUSCRIPT-TITLE',$1) returning id",[admin])).rows[0].id;
await db.query("insert into public.projects(slug,title,owner_id,created_at) values('admin-overview-old-fixture','PRIVATE-OLDER-PROJECT',$1,now()-interval '60 days')",[admin]);
await db.query("insert into private.project_announcements(id,project_id,title,body) values('81010000-0000-4000-8000-000000000101',$1,'Private fixture','PRIVATE-POST-CONTENT')",[project]);
await db.query("insert into private.project_announcement_likes(announcement_id,user_id) values('81010000-0000-4000-8000-000000000101',$1)",[member]);
await db.query("insert into private.project_maps(project_id,title,document) values($1,'Private fixture','{\"points\":[],\"routes\":[]}')",[project]);
const day=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
const today=day(0),yesterday=day(-1),past=day(-6);
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
 const user=users.get(id),expires_at=Math.floor(Date.now()/1000)+3600;
 return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user});
}
function who(req){try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}}
let chain=Promise.resolve(),statsCalls=0,failStats=false,reportCalls=0,failReport=false;
function asActor(id,sql,params=[],write=false){
 const work=async()=>{await db.exec("begin;set local role authenticated");try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const r=await db.query(sql,params);await db.exec(write?"commit":"rollback");return r.rows[0]?.data??null;}catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legalFixture=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const api=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://127.0.0.1").pathname.split("/").at(-1),id=who(req);
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{const parts=[];for await(const chunk of req)parts.push(chunk);return parts.length?JSON.parse(Buffer.concat(parts)):{};};
 try{
  if(name==="user")return id?send(users.get(id)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(id?[{id,full_name:"Synthetic admin fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legalFixture);
  if(name==="legal_acceptances")return send(id?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="my_admin_access")return send(await asActor(id,"select public.my_admin_access() data"));
  if(name==="admin_site_overview_cohort"){statsCalls++;const p=await body();if(failStats)return send({message:"Fixture unavailable",code:"XX000"},500);return send(await asActor(id,"select public.admin_site_overview_cohort($1::date,$2::date,$3::boolean) data",[p.p_from,p.p_to,p.p_exclude_internal]));}
  if(name==="admin_feature_use"){const p=await body();return send(await asActor(id,"select public.admin_feature_use($1::integer) data",[p.p_weeks]));}
  if(name==="admin_internal_account_handles")return send(await asActor(id,"select public.admin_internal_account_handles() data"));
  if(name==="admin_set_internal_account"){const p=await body();return send(await asActor(id,"select public.admin_set_internal_account($1,$2) data",[p.p_handle,p.p_internal],true));}
  if(name==="admin_message_reports"){const p=await body();return send(await asActor(id,"select public.admin_message_reports($1::boolean,$2::bigint) data",[p.p_closed,p.p_before]));}
  if(name==="admin_set_report_closed"){reportCalls++;const p=await body();await sleep(900);if(failReport)return send({code:"XX000",message:"Injected fixture failure"},500);return send(await asActor(id,"select public.admin_set_report_closed($1,$2) data",[p.p_report,p.p_closed],true));}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4568",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280].filter(w=>!process.env.DRASHX_TEST_WIDTH||Number(process.env.DRASHX_TEST_WIDTH)===w)){
  const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(admin),url:base}]);
  if(width===768)await c.addInitScript(()=>localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"})));
  const page=await c.newPage();page.setDefaultTimeout(25000);
  const stat=label=>page.locator(`[data-stat="${label}"]`);
  await page.goto(base+"/admin");
  await stat("Registered users").waitFor();assert.equal(await stat("Registered users").innerText(),"3");assert.equal(await stat("Email confirmed").innerText(),"2");
  assert.equal(await stat("Total projects").innerText(),"2");await stat("Total projects").locator("..").getByText("1 created in range",{exact:true}).waitFor();
  await page.getByRole("img",{name:/Registrations and email confirmations/}).waitFor();
  await page.getByRole("heading",{name:"Most-used features"}).waitFor();
  await page.getByText("Manage internal/test accounts",{exact:true}).click();
  await page.getByLabel("Exact username",{exact:true}).fill("no-such-fixture-account");
  await page.getByRole("button",{name:"Mark internal",exact:true}).click();
  await page.getByRole("alert").filter({hasText:"Nobody has that exact username."}).waitFor();
  assert(await page.getByLabel("Exact username",{exact:true}).evaluate(el=>document.activeElement===el),"focus stays in the username field after an error");
  assert.equal((await db.query("select count(*)::int n from private.admin_internal_accounts")).rows[0].n,0);
  await page.getByLabel("Exact username",{exact:true}).fill(adminHandle);
  await page.getByRole("button",{name:"Mark internal",exact:true}).click();
  await page.getByRole("button",{name:`Include @${adminHandle} in reports`}).waitFor();
  assert(await page.getByLabel("Exact username",{exact:true}).evaluate(el=>document.activeElement===el),"focus stays in the username field after marking");
  await page.getByRole("link",{name:"Exclude internal/test",exact:true}).click();
  await page.waitForURL(u=>u.searchParams.get("cohort")==="external");
  await page.getByText(/Excludes 1 marked internal\/test account/).waitFor();
  assert.equal(await stat("Registered users").innerText(),"2");
  assert.equal(await stat("Email confirmed").innerText(),"1");
  assert.equal(await stat("Total projects").innerText(),"0");
  assert.equal(await stat("Likes").innerText(),"1");
  await page.getByText(/Visitor reports cannot reliably exclude internal accounts/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(process.env.DRASHX_ADMIN_SHOTS)await page.screenshot({path:`${process.env.DRASHX_ADMIN_SHOTS}/external-${width}.png`,fullPage:true});
  assert.equal(await page.getByText(/Saved maps and timelines lack creator attribution/).count(),1);
  await page.getByRole("link",{name:"7 days",exact:true}).click();
  await page.waitForURL(u=>u.searchParams.get("period")==="7"&&u.searchParams.get("cohort")==="external");
  await page.getByText("Custom date range",{exact:true}).click();
  await page.getByLabel("From",{exact:true}).fill(yesterday);await page.getByLabel("To",{exact:true}).fill(yesterday);
  await page.getByRole("button",{name:"Apply",exact:true}).click();
  await page.waitForURL(u=>u.searchParams.get("from")===yesterday&&u.searchParams.get("cohort")==="external");
  const management=page.getByText("Manage internal/test accounts",{exact:true});
  if(!await page.getByRole("button",{name:`Include @${adminHandle} in reports`}).isVisible())await management.click();
  await page.getByRole("button",{name:`Include @${adminHandle} in reports`}).click();
  await page.getByText(/Excludes 0 marked internal\/test account/).waitFor();
  assert.equal((await db.query("select count(*)::int n from private.admin_internal_accounts")).rows[0].n,0);
  await page.goto(base+"/admin");
  await stat("Registered users").waitFor();
  assert.equal(await stat("Registered users").innerText(),"3");
  assert.equal(await stat("Likes").innerText(),"1");
  assert.equal(await page.getByText(/PRIVATE-MANUSCRIPT-TITLE|PRIVATE-OLDER-PROJECT|PRIVATE-POST-CONTENT/).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(process.env.DRASHX_ADMIN_SHOTS)await page.screenshot({path:`${process.env.DRASHX_ADMIN_SHOTS}/overview-${width}.png`,fullPage:true});
  // #812: nothing about page openings shows until the switch is on; then whole weeks, and no number under ten.
  const opened=page.getByRole("region",{name:"Most opened areas"});assert.equal(await opened.count(),0);
  await db.exec("update private.feature_use_controls set enabled=true,key_sha256=sha256(convert_to(repeat('k',40),'UTF8'));delete from private.feature_use_daily;insert into private.feature_use_daily select date_trunc('week',now() at time zone 'UTC')::date+d,a,n from (values(-1,'reader',1200),(-3,'maps',340),(-4,'editor',9),(-20,'maps',60),(0,'browse',500)) v(d,a,n)");
  await page.reload();await opened.waitFor();
  assert.deepEqual(await opened.locator("li").evaluateAll(items=>items.map(i=>[i.dataset.featureUse,i.querySelector(".tabular-nums").textContent])),[["reader","1,200"],["maps","400"],["editor","Under 10 a week"]]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(process.env.DRASHX_ADMIN_SHOTS)await opened.screenshot({path:`${process.env.DRASHX_ADMIN_SHOTS}/opened-${width}.png`});
  await db.exec("update private.feature_use_controls set enabled=false");
  await page.getByRole("link",{name:"7 days",exact:true}).click();await page.waitForURL(u=>u.searchParams.get("period")==="7");await page.getByRole("link",{name:"7 days",exact:true}).waitFor();
  await page.getByText("View daily counts",{exact:true}).click();const daily=page.getByRole("table",{name:"Daily registrations and email confirmations (UTC)"});
  await daily.waitFor();assert.equal(await daily.locator("tbody tr").count(),7);
  assert((await page.getByRole("region",{name:"Daily counts"}).boundingBox()).height<=385,"daily counts scroll inside their own area");
  assert.equal(await daily.getByRole("rowheader",{name:past,exact:true}).count(),1);
  await page.getByText("Custom date range",{exact:true}).click();await page.getByLabel("From",{exact:true}).fill(yesterday);await page.getByLabel("To",{exact:true}).fill(yesterday);
  await page.getByRole("button",{name:"Apply",exact:true}).click();await page.waitForURL(u=>u.searchParams.get("from")===yesterday&&u.searchParams.get("to")===yesterday);
  await stat("Registered users").waitFor();assert.equal(await stat("Registered users").innerText(),"3");
  assert.equal(await stat("Total projects").innerText(),"2");await stat("Total projects").locator("..").getByText("0 created in range",{exact:true}).waitFor();
  assert.equal(await stat("Likes").innerText(),"0");
  await page.getByText("No recorded activity in this date range.",{exact:true}).waitFor();
  await page.goto(base+"/admin?from=2026-02-31&to="+today);
  await page.getByText(/Choose a valid date range of up to 366 days/).waitFor();
  await page.getByRole("link",{name:"Message reports",exact:true}).click();await page.getByText("No open reports.",{exact:true}).waitFor();
  await page.getByRole("link",{name:"Closed",exact:true}).click();await page.getByText("No closed reports.",{exact:true}).waitFor();
  // A real synthetic report and delayed admin mutation: compare the mounted
  // compact button before/pending, then inspect the DB and retry safely.
  const report=(await db.query("insert into private.message_reports(reporter_id,reported_id,reason,body) values($1,$2,'spam','Synthetic reported message') returning id",[member,pending])).rows[0].id;
  await page.goto(base+"/admin?tab=reports");await page.getByText("Synthetic reported message",{exact:true}).waitFor();
  await assert.rejects(asActor(member,"select public.admin_set_report_closed($1,true) data",[report],true),e=>e.code==="42501");
  assert.equal((await db.query("select closed_at from private.message_reports where id=$1",[report])).rows[0].closed_at,null);
  const reportAction=async(name,statusText,shouldFail=false)=>{
   const button=page.getByRole("button",{name,exact:true});await button.waitFor();
   const before=await button.boundingBox(),calls=reportCalls;
   if(shouldFail)failReport=true;
   await button.click();
   await button.locator("svg.lucide-loader-circle").waitFor({timeout:750});
   assert.equal(await button.getAttribute("aria-busy"),"true");
   assert.equal(await button.isDisabled(),true);
   await page.getByRole("status").filter({hasText:statusText}).waitFor();
   const during=await button.boundingBox();assert(before&&during&&Math.abs(before.width-during.width)<1&&Math.abs(before.height-during.height)<1,"pending feedback must not resize the pill");
   await button.evaluate(b=>b.click()); // a disabled native button cannot send a second action
   if(shouldFail){
    await page.getByRole("alert").filter({hasText:"That did not work. Refresh and try again."}).waitFor();
    await button.waitFor();assert.equal(await button.isEnabled(),true);assert.notEqual(await button.getAttribute("aria-busy"),"true");
    failReport=false;assert.equal(await button.locator("svg.lucide-loader-circle").count(),0);
   }else await button.waitFor({state:"detached"});
   assert.equal(reportCalls,calls+1,"one mutation per action");
  };
  await reportAction("Close report","Closing report…",true);
  assert.equal((await db.query("select closed_at from private.message_reports where id=$1",[report])).rows[0].closed_at,null);
  assert(await page.getByRole("button",{name:"Close report",exact:true}).evaluate(el=>document.activeElement===el),"focus stays on the button after a failure");
  await reportAction("Close report","Closing report…");
  assert(await page.getByRole("heading",{name:"Message reports",exact:true}).evaluate(el=>document.activeElement===el),"focus moves to the list heading");
  await page.getByText("No open reports.",{exact:true}).waitFor();
  assert.equal((await db.query("select closed_by from private.message_reports where id=$1",[report])).rows[0].closed_by,admin);
  await page.getByRole("link",{name:"Closed",exact:true}).click();
  await page.getByText("Synthetic reported message",{exact:true}).waitFor();
  await reportAction("Reopen report","Reopening report…");
  await page.getByText("No closed reports.",{exact:true}).waitFor();
  assert.equal((await db.query("select closed_at from private.message_reports where id=$1",[report])).rows[0].closed_at,null);
  await db.query("delete from private.message_reports where id=$1",[report]);
  await page.getByRole("link",{name:"Overview",exact:true}).click();await stat("Registered users").waitFor();
  if(width===1280){
   failStats=true;await page.reload();await page.getByText("Overview could not be loaded.",{exact:false}).waitFor();failStats=false;
   await page.getByRole("button",{name:"Try again",exact:true}).click();await stat("Registered users").waitFor();
  }
  const before=statsCalls;
  await c.addCookies([{name:"sb-127-auth-token",value:session(member),url:base}]);await page.goto(base+"/admin");
  await page.getByRole("heading",{name:"Page not found",exact:true}).waitFor();
  assert.equal(await stat("Registered users").count(),0);assert.equal(await stat("Total projects").count(),0);assert.equal(statsCalls,before);
  await page.goto(base+"/admin?tab=reports");await page.getByRole("heading",{name:"Page not found",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Close report",exact:true}).count(),0);
  await c.clearCookies();await page.goto(base+"/admin");await page.waitForURL(u=>u.pathname==="/login"&&u.searchParams.get("next")==="/admin");assert.equal(statsCalls,before);
  await c.close();console.log(width,"admin cohorts/flags, aggregates/chart, date filtering, report close/reopen busy + retry, stable size, single mutation, guest and non-admin denial PASS");
 }
}finally{await browser?.close();app.kill("SIGTERM");await new Promise(r=>api.close(r));await db.close();}
