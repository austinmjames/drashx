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
import {readFileSync,mkdirSync} from "node:fs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz");
const id=n=>"27810000-0000-4000-8000-"+String(n).padStart(12,"0"),admin=id(1),member=id(2),others=[3,4,5,6].map(id);
const users=new Map([admin,member,...others].map((id,i)=>[id,{id,email:`feedback-browser-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
for(const [id,u] of users)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,u.email]);
await db.exec("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
await db.query("insert into private.site_admins(user_id) values($1)",[admin]);
await db.query("insert into private.admin_internal_accounts(user_id) values($1)",[admin]);
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const session=id=>{const expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:users.get(id)});};
const who=req=>{try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}};
let chain=Promise.resolve(),lose=false;const calls={};
function asActor(actor,sql,params=[],write=false){
 const work=async()=>{await db.exec("begin;set local role "+(actor?"authenticated":"anon"));try{
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor??""]);const q=await db.query(sql,params);
  await db.exec(write?"commit":"rollback");return q.rows[0]?.data??null;
 }catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const rpcs={my_feedback:["",[]],my_admin_access:["",[]],
 save_my_feedback:["$1,$2,$3,$4,$5,$6,$7",["p_revision","p_request","p_rating","p_comment","p_public","p_name","p_surface"],true],
 remove_my_feedback:["$1,$2,$3",["p_revision","p_request","p_delete"],true],
 read_public_feedback:["$1,$2",["p_offset","p_limit"]],
 admin_feedback:["$1::date,$2::date,$3,$4,$5,$6",["p_from","p_to","p_cohort","p_before","p_limit","p_surface"]],
 admin_moderate_feedback:["$1,$2,$3,$4,$5",["p_id","p_revision","p_status","p_reason","p_featured"],true]};
const api=createServer(async(req,res)=>{
 const actor=who(req),name=new URL(req.url,"http://127.0.0.1").pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(v));};
 try{
  const parts=[];for await(const chunk of req)parts.push(chunk);const p=parts.length?JSON.parse(Buffer.concat(parts)):{};
  if(name==="user")return actor?send(users.get(actor)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(actor?[{id:actor,full_name:"Synthetic feedback fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(actor?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="projects")return send(actor?[{id:7,slug:"fixture",title:"Fixture",created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-01T00:00:00Z"}]:[]);
  if(name==="project_members")return send(actor?[{role:"owner",user_id:actor,project_id:7,project_admin:true}]:[]);
  const rpc=rpcs[name];
  if(rpc){calls[name]=(calls[name]??0)+1;const data=await asActor(actor,`select public.${name}(${rpc[0]}) data`,rpc[1].map(key=>p[key]??null),rpc[2]);
   if(lose&&rpc[2]){lose=false;return send({code:"XX000",message:"Reply lost"},500);}
   return send(data);}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const port="4568",base="http://127.0.0.1:"+port,app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_FEEDBACK_ENABLED:"1",DRASHX_PUBLIC_REVIEWS_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const pausedPort="4569",pausedBase="http://127.0.0.1:"+pausedPort,pausedApp=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",pausedPort],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_FEEDBACK_ENABLED:"0",DRASHX_PUBLIC_REVIEWS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const shots=process.env.DRASHX_SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const axe=readFileSync("node_modules/axe-core/axe.min.js","utf8");
const mine=async()=>(await db.query("select * from private.user_feedback where user_id=$1",[member])).rows[0];
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/pricing")).ok;}catch{}await sleep(100);}assert(ready);
 let pausedReady=false;for(let i=0;i<80&&!pausedReady;i++){try{pausedReady=(await fetch(pausedBase+"/pricing")).ok;}catch{}await sleep(100);}assert(pausedReady);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH??await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
 const widths=process.argv.slice(2).map(Number);
 for(const width of widths.length?widths:[320,390,768,1280]){
  await db.exec("delete from private.user_feedback;update private.feedback_controls set enabled=false,public_enabled=false");
  const context=async actor=>{const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light",serviceWorkers:"block",reducedMotion:"reduce"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);const page=await c.newPage();page.setDefaultTimeout(15000);return page;};
  const [g,p,ad]=[await context(),await context(member),await context(admin)];
  const errors=[];for(const page of [g,p,ad])page.on("pageerror",error=>errors.push(String(error)));
  const main=page=>page.locator("main:visible");
  const check=async(page,name,area="main")=>{assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" fits");
   await page.evaluate(axe);const bad=await page.evaluate(area=>axe.run(area,{runOnly:["wcag2a","wcag2aa","wcag22aa"]}).then(r=>r.violations.map(v=>v.id+": "+v.nodes.map(n=>n.target.join(" ")).join(", "))),area);assert.deepEqual(bad,[],name);
   if(shots)await page.screenshot({path:`${shots}/feedback-${name}-${width}.png`});};
  const toast=(page,text)=>page.getByText(text,{exact:true}).first().waitFor();

  // Phones get the browser's own list.
  const pick=async(scope,label,option)=>{const control=scope.getByRole("combobox",{name:label}).filter({visible:true});await control.waitFor();if(await control.evaluate(n=>n.tagName==="SELECT"))await control.selectOption({label:option});else{await control.click();await ad.getByRole("option",{name:option,exact:true}).click();}};

  // Off in the database: no entry, no form and no reviews.
  await p.goto(base+"/settings?section=help");await main(p).getByRole("button",{name:"Reset screen tips"}).waitFor();await sleep(500);
  assert.equal(await main(p).getByRole("link",{name:"Send feedback"}).count(),0,"no entry while closed");
  assert.equal((await g.goto(base+"/reviews")).headers()["x-frame-options"]!==null,true);await g.getByRole("heading",{name:"Page not found"}).waitFor();
  await db.exec("update private.feedback_controls set enabled=true,public_enabled=true");
  await g.goto(base+"/settings/feedback");await g.waitForURL(u=>u.pathname==="/login");

  // Private by default. The public box starts empty.
  await p.reload();await main(p).getByRole("link",{name:"Send feedback",exact:true}).click();await p.waitForURL("**/settings/feedback");
  const send=main(p).getByRole("button",{name:"Send feedback"}),box=main(p).getByRole("checkbox");await send.waitFor();
  assert(await send.isDisabled(),"a rating is needed");assert(!await box.isChecked());assert.equal(await main(p).getByRole("textbox",{name:"Display name"}).count(),0);
  const star=async n=>{await main(p).getByRole("radio",{name:n===1?"1 star":n+" stars"}).check({force:true});};
  await star(2);await main(p).getByLabel("Comment (optional)").fill("Honest <b>low</b> rating");await check(p,"form");
  // The reply is lost after the save: pressing again must not save twice.
  lose=true;await send.click();await main(p).getByRole("alert").waitFor();assert.equal(await main(p).getByLabel("Comment (optional)").inputValue(),"Honest <b>low</b> rating");
  await send.click();await toast(p,"Thank you. Feedback sent.");await main(p).getByText("Private. Only DrashX can read it.").waitFor();
  let row=await mine();assert.equal(Number(row.revision),1,"one save");assert.equal(row.public_opt_in,false);assert.equal(row.display_name,null);assert.equal(row.surface,"other");

  // Sharing needs the box and a name that is not an address.
  await box.check();const save=main(p).getByRole("button",{name:"Save feedback"});assert(await save.isDisabled());
  await main(p).getByRole("textbox",{name:"Display name"}).fill("me@example.invalid");assert(await save.isDisabled(),"no address as a name");
  await main(p).getByRole("textbox",{name:"Display name"}).fill("רחל");await check(p,"share");await save.click();await main(p).getByText("Waiting to be reviewed. Nobody else can see it yet.").waitFor();
  assert(!await box.isChecked(),"asked again next time");

  // Four other shared reviews make five.
  for(const [i,other] of others.entries())await asActor(other,"select public.save_my_feedback(0,gen_random_uuid(),5,$1,true,$2,'reader') data",["Synthetic review "+i,"Reader "+i],true);
  await ad.goto(base+"/admin?tab=feedback");await main(ad).getByRole("link",{name:"Feedback",exact:true}).and(ad.locator('[aria-current=page]')).waitFor();
  const card=text=>main(ad).getByRole("listitem").filter({hasText:text});
  await card("רחל").waitFor();assert.equal(await main(ad).getByRole("listitem").count(),5);assert.equal(await main(ad).getByText(/example\.invalid/).count(),0,"no email");
  assert.equal(await card("רחל").locator("b").count(),0,"plain text");await check(ad,"admin");
  await p.goto(base+"/admin?tab=feedback");await p.getByRole("heading",{name:"Page not found"}).waitFor();
  for(let i=0;i<4;i++){await card("Synthetic review "+i).getByRole("button",{name:"Approve"}).click();await card("Synthetic review "+i).getByText("Public",{exact:true}).waitFor();}
  await g.goto(base+"/reviews");await g.getByRole("heading",{name:"Page not found"}).waitFor();
  await card("רחל").getByRole("button",{name:"Approve"}).click();await card("רחל").getByText("Public",{exact:true}).waitFor();
  await card("רחל").getByRole("button",{name:"Pin to homepage"}).click();await card("רחל").getByRole("button",{name:"Unpin"}).waitFor();

  await g.goto(base+"/reviews");await main(g).getByText("4.4 out of 5, from 5 reviews").waitFor();assert.match(await main(g).getByRole("listitem").first().innerText(),/Honest <b>low<\/b> rating/);
  assert.equal(await g.locator('meta[name=robots]').getAttribute("content"),"noindex, follow");await check(g,"reviews");
  await g.goto(base+"/");const home=g.getByRole("region",{name:"What readers say"});await home.scrollIntoViewIfNeeded();assert.equal(await home.getByRole("listitem").count(),4);await home.getByRole("link",{name:"See all reviews"}).waitFor();
  assert(!/AggregateRating|"Review"/.test(await g.content()),"no rating in structured data");await check(g,"home","[aria-labelledby=reviews-title]");

  // Hidden needs a reason; it can be reviewed again. Filters narrow the list.
  await pick(card("Synthetic review 0"),"Hide because","Off topic");await card("Synthetic review 0").getByText("Off topic",{exact:true}).filter({visible:true}).waitFor();
  await g.reload();await g.getByRole("heading",{name:"Common questions"}).waitFor();await sleep(500);assert.equal(await home.count(),0,"below five again");
  await card("Synthetic review 0").getByRole("button",{name:"Review again"}).click();await card("Synthetic review 0").getByText("To review").waitFor();
  await pick(main(ad),"About","Something else");await ad.waitForURL(u=>u.searchParams.get("surface")==="other");await main(ad).getByRole("listitem").nth(1).waitFor({state:"detached"});assert.equal(await main(ad).getByRole("listitem").count(),1);

  // Someone else changed the record: nothing is overwritten. Then stop sharing and erase, even while closed.
  await p.goto(base+"/settings/feedback");await main(p).getByText("Public, with the name you chose.").waitFor();
  await asActor(member,"select public.save_my_feedback($1,gen_random_uuid(),4,'Second tab',true,'רחל','reader') data",[(await mine()).revision],true);
  await star(1);await save.click();await main(p).getByRole("alert").filter({hasText:"has changed since"}).waitFor();assert.equal((await mine()).rating,4);
  await main(p).getByRole("button",{name:"Try again"}).click();await main(p).getByLabel("Comment (optional)").and(p.locator("textarea")).waitFor();await p.waitForFunction(()=>[...document.querySelectorAll("textarea")].some(x=>x.value==="Second tab"));
  await db.exec("update private.feedback_controls set enabled=false");await p.reload();
  await main(p).getByRole("button",{name:"Stop sharing"}).click();await main(p).getByText("Private. Only DrashX can read it.").waitFor();row=await mine();assert.equal(row.public_opt_in,false);assert.equal(row.display_name,null);
  await main(p).getByRole("button",{name:"Delete feedback"}).click();await p.getByRole("dialog").getByRole("button",{name:"Delete feedback"}).click();await toast(p,"Feedback deleted.");
  row=await mine();assert.equal(row.rating,null);assert.equal(row.comment,null);
  // The separate app-level off switch must not erase the owner's privacy path.
  // DB submission is deliberately on, proving the app alone denies edits and prompts.
  await db.exec("update private.feedback_controls set enabled=true,public_enabled=true");
  await asActor(member,"select public.save_my_feedback($1,gen_random_uuid(),3,'Paused app review',true,'Paused author','other') data",[row.revision],true);
  const pausedContext=async actor=>{const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,serviceWorkers:"block"});await c.route("**/*",r=>new URL(r.request().url()).origin===pausedBase?r.continue():r.abort());if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:pausedBase}]);const page=await c.newPage();page.setDefaultTimeout(15000);page.on("pageerror",error=>errors.push(String(error)));return page;};
  const offOwner=await pausedContext(member),offNew=await pausedContext(admin);
  await offNew.goto(pausedBase+"/settings/feedback");await offNew.getByRole("heading",{name:"Page not found"}).waitFor();
  await offNew.goto(pausedBase+"/settings?section=help");await main(offNew).getByRole("button",{name:"Reset screen tips"}).waitFor();await sleep(250);assert.equal(await main(offNew).getByRole("link",{name:"Send feedback"}).count(),0);
  await offOwner.goto(pausedBase+"/settings?section=help");await main(offOwner).getByRole("link",{name:"Your feedback",exact:true}).click();await offOwner.waitForURL("**/settings/feedback");
  await main(offOwner).getByText("Changes are closed for now.").waitFor();await main(offOwner).getByRole("region",{name:"Your submitted feedback"}).getByText("Paused app review",{exact:true}).waitFor();assert.equal(await main(offOwner).getByRole("button",{name:"Save feedback"}).count(),0);assert.equal(await main(offOwner).getByRole("textbox",{name:"Comment (optional)"}).count(),0);
  await main(offOwner).getByRole("button",{name:"Stop sharing"}).click();await main(offOwner).getByText("Private. Only DrashX can read it.").waitFor();assert.equal((await mine()).public_opt_in,false);
  await main(offOwner).getByRole("button",{name:"Delete feedback"}).click();await offOwner.getByRole("dialog").getByRole("button",{name:"Delete feedback"}).click();await toast(offOwner,"Feedback deleted.");
  assert.equal((await mine()).rating,null);assert.equal((await mine()).comment,null);await main(offOwner).getByText("Feedback is closed for now, or your email address is not confirmed yet.").waitFor();assert.equal(await main(offOwner).getByRole("button",{name:"Delete feedback"}).count(),0);await offOwner.goto(pausedBase+"/settings?section=help");await main(offOwner).getByRole("button",{name:"Reset screen tips"}).waitFor();await sleep(250);assert.equal(await main(offOwner).getByRole("link",{name:"Your feedback"}).count(),0);
  await Promise.all([offOwner,offNew].map(page=>page.context().close()));


  // The prompt: only after finished work, once in 45 days, never while writing.
  await db.exec("delete from private.user_feedback;update private.feedback_controls set enabled=true");
  await p.goto(base+"/projects/fixture/articles");await p.waitForLoadState("load");
  const ask=p.getByRole("complementary",{name:"Feedback"}),finish=()=>p.evaluate(()=>{window.dispatchEvent(new Event("drashx:work-finished"));});
  await sleep(4500);assert.equal(await ask.count(),0,"never on page load");
  const before=await p.evaluate(()=>document.activeElement?.tagName);await finish();await ask.waitFor();assert.equal(await p.evaluate(()=>document.activeElement?.tagName),before,"takes no focus");
  if(shots)await p.screenshot({path:`${shots}/feedback-prompt-${width}.png`});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await ask.getByRole("button",{name:"Not now"}).click();await finish();await sleep(4500);assert.equal(await ask.count(),0,"not twice");
  const key="drashx:feedback-prompt:"+member;
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({lastShownAt:Date.now()-46*864e5,neverAsk:false})),key);await finish();await ask.waitFor();await ask.getByRole("button",{name:"Don’t ask again"}).click();
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).neverAsk,key),true);
  await p.evaluate(k=>{localStorage.removeItem(k);const i=document.createElement("input");i.id="typing";document.body.append(i);i.focus();},key);await finish();await sleep(4500);assert.equal(await ask.count(),0,"not while typing");
  await p.evaluate(()=>document.querySelector("#typing").remove());await finish();await ask.getByRole("link",{name:"Send feedback"}).click();await p.waitForURL("**/settings/feedback?about=writing");
  assert.deepEqual(errors,[]);await Promise.all([g,p,ad].map(page=>page.context().close()));
  console.log(width,"off, private, one save after a lost reply, sharing, review, five-review rule, filters, stale edit, withdrawal, erasing and prompt PASS");
 }
}finally{await browser?.close();app.kill();pausedApp.kill();api.closeAllConnections();api.close();await db.close();}
