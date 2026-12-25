// Local-only: New project with "Start from" (#670). Made-up account and data. Run after npm run build.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const actor="67000000-0000-4000-8000-000000000001",shots=process.env.SHOTS;
const user={id:actor,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const long="A Fairly Long Name For A Translation Of The New Testament, Second Edition";
const choices=[{edition:4,revision:2,name:"Numash New Testament",work:"New Testament",project:"Source project",verses:1200,shared:3,digest:"0123456789abcdef0123456789abcdef"},{edition:9,revision:1,name:long,work:"New Testament",project:"Another project",verses:1,shared:0,digest:"fedcba9876543210fedcba9876543210"}];
let offered=null,answer="slug";const calls=[],inserts=[];
const fixture=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost");let id;
 try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{let raw="";for await(const chunk of req)raw+=chunk;return JSON.parse(raw||"{}");};
 const name=path.pathname.split("/").at(-1);
 if(name==="projects"&&req.method==="POST"){inserts.push(await body());return send(null,201);}
 switch(name){
  case "user":return id===actor?send(user):send({message:"Not signed in"},401);
  case "legal_documents":return send(legal);
  case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
  case "profiles":return send([{id:actor,full_name:"Fixture Writer",details_prompted_at:"2026-01-01"}]);
  case "my_username_status":return send({handle:"fixture-writer",has_claimed:true});
  case "my_start_translations":return offered==="missing"?send({code:"PGRST202",message:"missing"},404):send(offered);
  case "my_import_sources":return send(null);
  case "create_project_from_translation":{const value=await body();calls.push(value);return send(answer==="slug"?value.p_slug:null);}
  default:return send([]);
 }
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT||0),"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4699),base="http://127.0.0.1:"+port;
let server,browser;
try {
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1"},stdio:"inherit"});
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/login")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,1280]){
  calls.length=0;inserts.length=0;answer="slug";
  const c=await browser.newContext({viewport:{width,height:800},deviceScaleFactor:shots?2:1,isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light"});
  await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await c.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const p=await c.newPage();p.setDefaultTimeout(20000);
  const main=p.getByRole("main"),name=main.getByLabel("Project name"),start=main.getByRole("combobox",{name:"Start from",exact:true}),create=main.getByRole("button",{name:"Create project",exact:true});
  // Off, Free, nothing to start from, or a database without the function: the form is unchanged.
  for(const none of [null,[],"missing"]){offered=none;await p.goto(base+"/projects/new");await name.waitFor();assert.equal(await start.count(),0);}
  offered=choices;await p.goto(base+"/projects/new");await start.waitFor();
  assert((await start.boundingBox()).height>=44);
  await start.click();await p.getByRole("option",{name:/^Numash New Testament/}).click();
  await main.getByText("Copies 1,200 verses. 3 verses others worked on are left out.",{exact:true}).waitFor();
  await name.fill("My new project");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow");
  await p.evaluate(()=>document.fonts.ready);if(shots)await p.screenshot({path:`${shots}/start-${width}.png`});
  // The translation was renamed meanwhile: nothing is created, and the page says so.
  answer="changed";await create.click();await main.getByText("That translation changed. Choose it again.").waitFor();assert.equal(inserts.length,0);
  answer="slug";await start.click();await p.getByRole("option",{name:new RegExp("^"+long)}).click();await main.getByText("Copies 1 verse.",{exact:true}).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"long name overflow");
  await name.fill("My new project");await create.click();await p.waitForURL(/\/projects\/my-new-project/);
  assert.deepEqual(calls.map(x=>[x.p_slug,x.p_title,x.p_edition,x.p_revision,x.p_digest]),[["my-new-project","My new project",4,2,choices[0].digest],["my-new-project","My new project",9,1,choices[1].digest]]);
  assert.equal(inserts.length,0,"an ordinary project was made as well");
  // The usual way still works.
  await p.goto(base+"/projects/new");await start.waitFor();await name.fill("Plain");await create.click();await p.waitForURL(/\/projects\/plain/);
  assert.equal(inserts.length,1);assert.equal(calls.length,2);
  await c.close();console.log(width+"px: start from a translation, changed translation, long name, ordinary project PASS");
 }
} finally {await browser?.close();server?.kill();fixture.close();}
