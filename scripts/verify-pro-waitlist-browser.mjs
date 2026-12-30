// Exact optimized app backed by isolated full-migration PGlite. No hosted login,
// email or payment provider, no real user data. All fixture state disappears.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz");
const admin="28510000-0000-4000-8000-000000000001",member="28510000-0000-4000-8000-000000000002";
const users=new Map([admin,member].map((id,i)=>[id,{id,email:`waitlist-browser-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
for(const [id,u] of users)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,u.email]);
await db.exec("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
await db.query("insert into private.site_admins(user_id) values($1)",[admin]);
await db.query("insert into private.admin_internal_accounts(user_id) values($1)",[admin]);
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const session=id=>{const expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:users.get(id)});};
const who=req=>{try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}};
let chain=Promise.resolve(),writes=0,failWrite=false,statusReads=0;
function asActor(id,sql,params=[],write=false){
 const work=async()=>{await db.exec("begin;set local role "+(id?"authenticated":"anon"));try{
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const q=await db.query(sql,params);
  await db.exec(write?"commit":"rollback");return q.rows[0]?.data??null;
 }catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const api=createServer(async(req,res)=>{
 const id=who(req),name=new URL(req.url,"http://127.0.0.1").pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(v));};
 const body=async()=>{const parts=[];for await(const chunk of req)parts.push(chunk);return parts.length?JSON.parse(Buffer.concat(parts)):{};};
 try{
  if(name==="user")return id?send(users.get(id)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(id?[{id,full_name:"Synthetic waitlist fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(id?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="my_admin_access")return send(await asActor(id,"select public.my_admin_access() data"));
  if(name==="my_pro_waitlist"){const status=await asActor(id,"select public.my_pro_waitlist() data");statusReads++;return send(status);}
  if(name==="admin_pro_waitlist_summary")return send(await asActor(id,"select public.admin_pro_waitlist_summary() data"));
  if(name==="set_my_pro_waitlist"){writes++;const p=await body();if(failWrite)return send({code:"XX000",message:"fixture-only error"},500);return send(await asActor(id,"select public.set_my_pro_waitlist($1,$2) data",[p.p_join,p.p_interest],true));}
  if(name==="admin_site_overview_cohort"){const p=await body();return send(await asActor(id,"select public.admin_site_overview_cohort($1::date,$2::date,$3::boolean) data",[p.p_from,p.p_to,p.p_exclude_internal]));}
  if(name==="admin_internal_account_handles")return send(await asActor(id,"select public.admin_internal_account_handles() data"));
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const port="4568",base="http://127.0.0.1:"+port,app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
const num=async()=>Number((await db.query("select count(*) n from private.pro_waitlist")).rows[0].n);
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/pricing")).ok;}catch{}await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
 for(const width of [320,390,768,1280]){
  const options={viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"};
  const context=async id=>{const c=await browser.newContext(options);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(id)await c.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);return c;};
  const guest=await context(),g=await guest.newPage(),c=await context(member),p=await c.newPage(),a=await context(admin),ad=await a.newPage();
  for(const pg of [g,p,ad])pg.setDefaultTimeout(25000);
  assert.equal(await num(),0);
  const openOff=async pg=>{const before=statusReads;await pg.goto(base+"/pricing");await pg.getByRole("heading",{name:"Pricing",exact:true}).waitFor();for(let i=0;statusReads===before&&i<80;i++)await sleep(100);assert(statusReads>before,"actual status read");await sleep(400);};
  await openOff(g);
  assert.equal(await g.getByRole("link",{name:"Join the Pro Waitlist",exact:true}).count(),0,"off guest");
  await openOff(p);
  assert.equal(await p.getByRole("button",{name:"Join the Pro Waitlist",exact:true}).count(),0,"off member");
  await db.exec("update private.pro_waitlist_controls set enabled=true");
  await g.reload();const guestJoin=g.getByRole("link",{name:"Join the Pro Waitlist",exact:true});await guestJoin.waitFor();
  assert.equal(new URL(await guestJoin.getAttribute("href"),base).searchParams.get("next"),"/pricing#pro-waitlist");
  assert.equal(await g.locator('#pro-waitlist input[type="email"]').count(),0,"no guest email capture");
  await guestJoin.click();await g.waitForURL(u=>u.pathname==="/login");assert.equal(new URL(g.url()).searchParams.get("next"),"/pricing#pro-waitlist");assert.equal(await num(),0);
  await p.reload();const submit=p.getByRole("button",{name:"Join the Pro Waitlist",exact:true});await submit.waitFor();assert.equal(await num(),0,"visiting not enrollment");
  await p.getByLabel("What interests you? (optional)",{exact:true}).selectOption("print");
  if(width===320){failWrite=true;await submit.click();await p.getByRole("alert").filter({hasText:"That did not work"}).waitFor();assert.equal(await num(),0);failWrite=false;}
  const before=writes;await submit.click();await p.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor();
  assert.equal(writes,before+1);assert.equal(await num(),1);assert.equal((await db.query("select interest from private.pro_waitlist where user_id=$1",[member])).rows[0].interest,"print");
  await p.reload();await p.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor();assert.equal(await num(),1);
  await ad.goto(base+"/pricing");await ad.getByRole("button",{name:"Join the Pro Waitlist",exact:true}).click();await ad.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor();
  assert.equal(await num(),2);
  await ad.goto(base+"/admin");await ad.locator('[data-stat="Pro waitlist external"]').waitFor();assert.equal(await ad.locator('[data-stat="Pro waitlist external"]').innerText(),"1");
  await ad.getByText(/2 total · 1 marked internal\/test excluded/).waitFor();assert.equal(await ad.locator('[aria-labelledby="pro-waitlist-heading"]').getByText("Print-ready book export",{exact:true}).count(),1);
  assert.equal(await ad.locator('[aria-labelledby="pro-waitlist-heading"]').getByText("Not specified",{exact:true}).count(),0);assert.equal(await ad.getByText(/waitlist-browser-\d@example.invalid/).count(),0);
  await p.goto(base+"/admin");await p.getByRole("heading",{name:"Page not found",exact:true}).waitFor();assert.equal(await p.locator('[data-stat="Pro waitlist external"]').count(),0,"non-admin cannot see summary");
  await db.exec("update private.pro_waitlist_controls set enabled=false");
  await p.goto(base+"/pricing");await p.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor();await p.getByRole("button",{name:"Leave waitlist",exact:true}).click();await p.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor({state:"hidden"});assert.equal(await num(),1);
  await ad.goto(base+"/pricing");await ad.getByRole("button",{name:"Leave waitlist",exact:true}).click();await ad.getByText("You’re on the Pro waitlist.",{exact:true}).waitFor({state:"hidden"});assert.equal(await num(),0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await Promise.all([guest.close(),c.close(),a.close()]);console.log(width,"disabled/no enrolment, guest sign-in return, exact preference, retry/one write, admin external cohort, nonadmin denial, off withdrawal PASS");
 }
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();await db.close();}
