// A collaborator leaves a project under People; an owner has no such button (#278, AUS-240).
// Synthetic answers only; supabase/tests/leave_project.sql covers the database rules.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const owner="82780000-0000-4000-8000-000000000001",editor="82780000-0000-4000-8000-000000000002",shots=process.env.DRASHX_SHOTS;
const project={id:1,slug:"shared-notes",title:"Shared notes",description:"",owner_id:owner,created_at:"2026-12-13T12:00:00Z",updated_at:"2026-12-13T12:00:00Z"};
let members,fail,calls,down=false;
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),account=id=>({id,email:`${id===owner?"owner":"editor"}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}});
const session=id=>{const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:id,exp}),"fixture"].join("."),expires_at:exp,refresh_token:"fixture",user:account(id)});};
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const api=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);let id=null;try{id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));};
 const parts=[];for await(const chunk of req)parts.push(chunk);const mine=members.has(id);
 if(down&&name==="project_members")return res.destroy();
 if(name==="user")return id?send(account(id)):send({message:"Sign in required"},401);
 if(name==="profiles")return send(id?[{id,full_name:"Synthetic person",details_prompted_at:"2026-01-01"}]:[]);
 if(name==="legal_documents")return send([{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}]);
 if(name==="legal_acceptances")return send(id?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
 if(name==="projects")return send(mine?[project]:[]);
 if(name==="project_members")return send(mine?[...members].map(([user_id,role])=>({user_id,role,project_id:1,access_level:role,permissions:[]})).filter(row=>!url.searchParams.has("user_id")||url.searchParams.get("user_id")==="eq."+row.user_id):[]);
 if(name==="leave_project"){calls++;assert.deepEqual(JSON.parse(Buffer.concat(parts)),{p_project_id:1});if(fail==="refused")return send({code:"40001",message:"membership changed; try again"},409);if(!members.has(id))return send({code:"42501",message:"not a project member"},403);if(fail==="nothing")return res.destroy();assert.equal(members.get(id),"editor");members.delete(id);if(fail==="lost"||fail==="silent"){down=fail==="silent";return res.destroy();}return send({left:true});}
 return send([]);
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4568",base="http://127.0.0.1:"+port;members=new Map();
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of process.env.DRASHX_TEST_WIDTH?[Number(process.env.DRASHX_TEST_WIDTH)]:[320,390,768,1280]){
  members=new Map([[owner,"owner"],[editor,"editor"]]);fail="refused";calls=0;down=false;const faults=[];
  const open=async id=>{const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});await c.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);await c.addInitScript(()=>localStorage.setItem("drashx:screen-tips",'{"seenGuides":[],"hideAllGuides":true}'));const p=await c.newPage();p.setDefaultTimeout(15000);p.on("pageerror",e=>faults.push(e.message));await p.goto(base+"/projects/shared-notes?tab=people");await p.locator("#project-people li").first().waitFor();return p;};
  const boss=await open(owner);assert.equal(await boss.getByRole("button",{name:"Leave project"}).count(),0,"an owner cannot leave");await boss.context().close();
  const page=await open(editor),leave=page.getByRole("button",{name:"Leave project",exact:true});await leave.waitFor();assert((await leave.boundingBox()).height>=44);await leave.click();
  const dialog=page.getByRole("dialog",{name:"Leave Shared notes?"});await dialog.getByText("Your work stays in the project with your name.",{exact:false}).waitFor();assert.equal(await page.evaluate(()=>document.activeElement?.textContent),"Cancel","the safe choice has the focus");assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await page.screenshot({path:`${shots}/leave-${width}.png`});
  await page.keyboard.press("Escape");await dialog.waitFor({state:"detached"});assert.equal(calls,0);await page.waitForFunction(()=>document.activeElement?.textContent==="Leave project");
  await leave.click();await dialog.getByRole("button",{name:"Leave project"}).click();await dialog.getByText("You’re still in this project. Try again.").waitFor();assert(members.has(editor));
  fail=false;await dialog.getByRole("button",{name:"Leave project"}).click();await page.waitForURL(u=>u.pathname==="/projects");await page.getByText("You left the project.").waitFor();assert(!members.has(editor));assert.equal(calls,2);
  assert.equal(await page.getByRole("link",{name:/Shared notes/}).count(),0,"it leaves the list");await page.goto(base+"/projects/shared-notes");await page.getByRole("heading",{name:"Page not found"}).waitFor();
  await page.context().close();
  // The database saved it and the answer was lost. Nothing may claim the person is still a member.
  const again=async(mode)=>{members=new Map([[owner,"owner"],[editor,"editor"]]);fail=mode;calls=0;down=false;const p=await open(editor);
   await p.waitForFunction(()=>/dx-active-project-[^=]+=shared-notes/.test(document.cookie));
   await p.getByRole("button",{name:"Leave project",exact:true}).click();const d=p.getByRole("dialog");await d.getByRole("button",{name:"Leave project"}).click();
   const active=async()=>(await p.context().cookies()).some(c=>/^dx-(active-)?project-/.test(c.name)&&c.value.split("~")[0]==="shared-notes");return {p,d,active};};
  const unsure=async({p,d})=>{await d.getByText("We couldn’t confirm whether you left.").waitFor();assert.equal(await p.getByText("still in this project").count(),0);await d.getByRole("link",{name:"check your projects"}).waitFor();await d.getByRole("button",{name:"Close",exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));};
  const out=async({p,active},text)=>{await p.waitForURL(u=>u.pathname==="/projects");await p.getByText(text).waitFor();assert.equal(await p.locator("main,nav,header,aside").getByText("Shared notes").filter({visible:true}).count(),0,"gone from the list and the navigation");assert.equal(await active(),false,"no longer the active project");await p.context().close();};
  // 1. Lost between the database and the server: the membership check settles it.
  await out(await again("lost"),"You’re no longer in this project.");
  // 2. The check has no answer either: unsure, then a retry after the connection returns settles it.
  let run=await again("silent");await unsure(run);if(shots)await run.p.screenshot({path:`${shots}/leave-unsure-${width}.png`});down=false;fail=false;await run.d.getByRole("button",{name:"Leave project"}).click();await out(run,"You’re no longer in this project.");
  // 3. Closing and opening it again is the same.
  run=await again("silent");await unsure(run);down=false;fail=false;await run.d.getByRole("button",{name:"Close",exact:true}).click();await run.p.getByRole("button",{name:"Leave project",exact:true}).click();await run.d.getByRole("button",{name:"Leave project"}).click();await out(run,"You’re no longer in this project.");
  // 4. Or the link, which lists what is true.
  run=await again("silent");await unsure(run);down=false;await run.d.getByRole("link",{name:"check your projects"}).click();await run.p.waitForURL(u=>u.pathname==="/projects");assert.equal(await run.p.locator("main:visible").getByText("Shared notes").count(),0);await run.p.context().close();
  // 5. Lost between the server and the browser.
  members=new Map([[owner,"owner"],[editor,"editor"]]);fail=false;calls=0;const cut=await open(editor);let drop=true;
  await cut.route("**/projects/shared-notes*",async r=>{if(r.request().method()==="POST"&&drop){drop=false;await r.fetch();return r.abort("connectionreset");}return r.continue();});
  await cut.getByRole("button",{name:"Leave project",exact:true}).click();const box=cut.getByRole("dialog");await box.getByRole("button",{name:"Leave project"}).click();await unsure({p:cut,d:box});assert(!members.has(editor),"it was saved");await box.getByRole("button",{name:"Leave project"}).click();
  await cut.waitForURL(u=>u.pathname==="/projects");await cut.getByText("You’re no longer in this project.").waitFor();await cut.context().close();
  // 6. Never reached the database, and the member is still there: unsure, because it could still arrive.
  run=await again("nothing");await unsure(run);assert(members.has(editor));fail=false;await run.d.getByRole("button",{name:"Leave project"}).click();await out(run,"You left the project.");
  assert.deepEqual(faults,[]);console.log(width,"leave with confirmation, refusal, retry, lost answers, access gone, owner excluded PASS");
 }
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
