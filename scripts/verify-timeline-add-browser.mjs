// A research event can be added to any project timeline the reader may edit, or to a new one (#724, #695).
// Optimized build against a disposable loopback fixture; no hosted accounts or database.
// Build: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4582 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture npm run build
// Run: node --import tsx scripts/verify-timeline-add-browser.mjs
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {emptyDraft} from "../lib/public-profile.ts";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const id="10000000-0000-4000-8000-000000000001",user={id,email:"timeline-fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),soon=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:soon}),"fixture"].join("."),refresh_token:"fixture",expires_at:soon,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const privacy={slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true};
const accepted=[{slug:"privacy",version:notice.version},{slug:"terms",version:"2026-12-14.2"},{slug:"acceptable-use",version:"2026-12-14.2"}],project={id:10,slug:"fixture-project",title:"Fixture project",owner_id:id};
const projects=[project,{id:11,slug:"second-project",title:"Second project",owner_id:id},{id:12,slug:"read-only",title:"Read only",owner_id:"x"}],timelines=new Map(),writes=[];
let loseReply=false,gate=true;
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let owner=false;try{owner=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub===id;}catch{}
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 if(name==="user")return owner?send(user):send({message:"Not signed in"},401);
 if(name==="legal_documents")return send([privacy]);
 if(!owner)return send([]);
 if(name==="legal_acceptances")return send(accepted.filter(row=>["slug","version"].every(key=>!url.searchParams.has(key)||url.searchParams.get(key)==="eq."+row[key])));
 if(name==="profiles")return send([{id,full_name:"Fixture Writer",collaboration_name:"Fixture Writer",collaboration_revision:0,updated_at:"2026-01-01T00:00:00Z",details_prompted_at:"2026-01-01T00:00:00Z"}]);
 if(name==="public_profile_drafts")return send([{...emptyDraft,show_religion:false}]);
 if(name==="project_members")return send(projects.map(p=>({project_id:p.id,user_id:id,role:p.id===12?"viewer":"owner"})));
 if(name==="projects"){const slug=url.searchParams.get("slug")?.slice(3),ids=url.searchParams.get("id");return send(projects.filter(p=>(!slug||p.slug===slug)&&(!ids||new RegExp(`\\b${p.id}\\b`).test(ids))));}
 if(name==="project_timelines_available")return send(gate);
 if(name==="my_project_timelines"||name==="add_project_timeline_event"){
  let raw="";for await(const part of req)raw+=part;const v=JSON.parse(raw),items=timelines.get(v.p_project)??[],editable=v.p_project!==12;
  if(name==="my_project_timelines")return send(gate?{editable,items}:null);
  // The same answers as the database, which is tested in supabase/tests/project_timelines.sql.
  if(!editable||!gate)return send({code:"42501"},403);
  const old=items.find(t=>v.p_id?t.id===v.p_id:t.title===v.p_title),holds=old?.events.some(e=>e.catalogId===v.p_event.catalogId),answer=holds?"present":v.p_id?old?"added":"gone":old?"name-taken":"added";
  if(answer==="added"){writes.push(v);timelines.set(v.p_project,[{id:old?.id??crypto.randomUUID(),title:old?.title??v.p_title,events:[...old?.events??[],v.p_event],revision:(old?.revision??0)+1},...items.filter(t=>t!==old)]);}
  if(loseReply){loseReply=false;return send({message:"lost"},400);}return send(answer);
 }
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4582,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT)||4581,base="http://127.0.0.1:"+port;let server,browser;
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_PROJECT_TIMELINES_ENABLED:"1"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/research/resources")).ok;}catch{await sleep(100);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const open=async(width,signedIn=true)=>{const context=await browser.newContext({viewport:{width,height:850},colorScheme:width===320||width===768?"dark":"light",serviceWorkers:"block"});if(signedIn)await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await context.newPage();page.setDefaultTimeout(15000);await page.goto(base+"/research/maps-timelines?view=timeline");
  const card=name=>page.getByRole("listitem").filter({has:page.getByRole("heading",{name})}),dialog=page.getByRole("dialog",{name:"Add to project"});
  const start=async name=>{const search=page.getByRole("searchbox",{name:"Find an event or year"});await search.fill(name);await search.press("Enter");const b=card(name).getByRole("button",{name:/ to project$/});await b.focus();await page.keyboard.press("Enter");await dialog.waitFor();},pick=async(label,option)=>{await dialog.getByRole("combobox",{name:label}).click();await page.getByRole("option",{name:option,exact:true}).click();};
  await page.getByRole("searchbox",{name:"Find an event or year"}).waitFor();return {context,page,card,dialog,start,pick,save:dialog.getByRole("button",{name:"Add event",exact:true})};};
 for(const width of [320,390,768,1280]){
  timelines.clear();writes.length=0;const {context,page,card,dialog,start,pick,save}=await open(width),shot=name=>process.env.DRASHX_MAP_SHOTS&&page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/${name}-${width}.png`}),fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // A new timeline in the project in use, which is chosen already.
  await start("Battle of Badr");await dialog.getByLabel("Timeline name").waitFor();await fits();assert(await save.isDisabled());
  await page.keyboard.press("Escape");await dialog.waitFor({state:"detached"});await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Add Battle of Badr to project");
  await start("Battle of Badr");await dialog.getByLabel("Timeline name").fill("Early years");await shot("add-new");
  // The answer is lost after the timeline was saved. Trying again must not add it twice.
  loseReply=true;await save.click();await dialog.getByText("The event was not added. Try again.").waitFor();await save.click();await dialog.waitFor({state:"detached"});
  await card("Battle of Badr").getByText("Added to Fixture project").waitFor();assert.equal(await card("Battle of Badr").getByRole("link",{name:"Open timelines"}).getAttribute("href"),"/projects/fixture-project/timelines");await shot("added");await fits();
  assert.equal(timelines.get(10).length,1);assert.equal(writes.length,1);const {id:_,...copy}=timelines.get(10)[0].events[0];assert.deepEqual(copy,{title:"Battle of Badr",group:"",opinion:"Islamic",startYear:624,endYear:624,hebrewYear:null,approximate:copy.approximate,note:"",catalogId:copy.catalogId});assert.match(copy.catalogId,/^event:/);
  // A second event goes to the same timeline.
  await start("Death of Sarah");await dialog.getByRole("combobox",{name:"Timeline"}).waitFor();await save.click();await dialog.waitFor({state:"detached"});
  let kept=timelines.get(10)[0];assert.equal(timelines.get(10).length,1);assert.equal(kept.events.length,2);assert.equal(kept.revision,2);assert.match(kept.events[1].opinion,/^Jewish · traditional date$/);assert(kept.events[1].hebrewYear>0);
  await start("Battle of Badr");await dialog.getByText("Already in this timeline.").waitFor();assert(await save.isDisabled());
  await pick("Timeline","New timeline");await dialog.getByLabel("Timeline name").fill("Early years");await save.click();await dialog.waitFor({state:"detached"});assert.equal(timelines.get(10).length,1,"the same name with the event in it is the same timeline");
  // A name in use, and a timeline someone else removed meanwhile.
  await start("Battle of Uhud");await pick("Timeline","New timeline");await dialog.getByLabel("Timeline name").fill("Early years");await save.click();await dialog.getByText("A timeline with this name exists. Choose it from the list.").waitFor();
  await pick("Timeline","Early years");const aside=timelines.get(10);timelines.set(10,[]);await save.click();await dialog.getByText("That timeline was removed. Choose another.").waitFor();timelines.set(10,aside);await page.keyboard.press("Escape");await dialog.waitFor({state:"detached"});
  // Another project, without leaving the one in use. A project that may only be read is not offered.
  const cookies=JSON.stringify((await context.cookies()).filter(c=>c.name.startsWith("dx-project-")));
  await start("Council in heaven");await dialog.getByRole("combobox",{name:"Project"}).click();assert.deepEqual(await page.getByRole("option").allInnerTexts(),["Fixture project","Second project"]);await page.getByRole("option",{name:"Second project"}).click();
  await dialog.getByLabel("Timeline name").fill("Beginnings");await shot("add-other");await save.click();await dialog.waitFor({state:"detached"});await card("Council in heaven").getByText("Added to Second project").waitFor();
  assert.equal(timelines.get(11)[0].events[0].opinion,"Latter-day Saint theology");assert.equal(timelines.get(11)[0].events[0].startYear,null);assert.equal(JSON.stringify((await context.cookies()).filter(c=>c.name.startsWith("dx-project-"))),cookies);
  // The project's own page shows the copy with its source.
  await page.goto(base+"/projects/fixture-project/timelines");await page.getByRole("heading",{name:"Battle of Badr"}).waitFor();await page.getByText(/From research: Battle of Badr/).waitFor();await page.getByText("Islamic",{exact:true}).waitFor();await shot("project");await fits();
  await context.close();console.log(`${width}px add to a timeline PASS`);
 }
 {const {context,dialog,start,page}=await open(390,false);await start("Battle of Badr");await dialog.getByRole("link",{name:"Sign in"}).waitFor();assert.equal(await dialog.getByRole("button",{name:"Add event"}).count(),0);await context.close();console.log("visitors are asked to sign in PASS");}
 {gate=false;const {context,dialog,start}=await open(390);await start("Battle of Badr");await dialog.getByText("Projects could not be loaded. Try again later.").waitFor();await context.close();gate=true;console.log("switched off PASS");}
}finally{await browser?.close();if(server?.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.close();}
