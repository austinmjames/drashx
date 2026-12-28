// Related passages collection filtering (#796), protected synthetic account and public routes.
// Optimized build against a disposable loopback fixture; no hosted accounts or database.
// Build: npm run build (no hosted credentials); fixture environment is passed to local Next server.
// Run: node --import tsx scripts/verify-related-collection-browser.mjs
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
let religion="",denomination="",hasProject=false,projectTradition=null;
const fixture=createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let owner=false;try{owner=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub===id;}catch{}
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 if(name==="user")return owner?send(user):send({message:"Not signed in"},401);
 if(name==="legal_documents")return send([privacy]);
 if(!owner)return send([]);
 if(name==="legal_acceptances")return send(accepted.filter(row=>["slug","version"].every(key=>!url.searchParams.has(key)||url.searchParams.get(key)==="eq."+row[key])));
 if(name==="profiles")return send([{id,full_name:"Fixture Writer",collaboration_name:"Fixture Writer",collaboration_revision:0,updated_at:"2026-01-01T00:00:00Z",details_prompted_at:"2026-01-01T00:00:00Z"}]);
 if(name==="public_profile_drafts")return send([{...emptyDraft,religion,denomination,show_religion:false}]);
 if(name==="project_members")return send(hasProject?[{project_id:10,user_id:id,role:"owner"}]:[]);
 if(name==="projects")return send(hasProject?[project]:[]);
 if(name==="project_browse_traditions")return send(hasProject?[{tradition:projectTradition,projects:{slug:project.slug}}]:[]);
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4582,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT)||4581,base="http://127.0.0.1:"+port;let server,browser;
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/research/resources")).ok;}catch{await sleep(100);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]});

 const open=async(signedIn,width=390,query="Isaiah 40:3")=>{
  const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block",colorScheme:width===320||width===768?"dark":"light"});
  if(signedIn)await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/research/passages?q="+encodeURIComponent(query));
  const filter=page.getByRole("button",{name:/^Filter related passages/});
  await filter.waitFor().catch(async e=>{console.log(page.url(),(await page.locator("body").innerText()).slice(0,600));throw e;});
  return {context,page,filter,errors};
 };
 const dialog=page=>page.getByRole("dialog",{name:"Filter"});
 const choose=async(page,filter,name)=>{
  await filter.click();const d=dialog(page);await d.waitFor();await d.getByRole("combobox",{name:"Collection"}).click();
  await page.getByRole("option",{name,exact:true}).click();await d.waitFor({state:"hidden"});
  await filter.waitFor();await page.waitForFunction(label=>document.querySelector('button[aria-label^="Filter related passages"]')?.getAttribute("aria-label")===label,"Filter related passages, "+name);
 };
 const targetLinks=page=>page.locator("main section[aria-labelledby]").locator("a[href^='/read/']");
 for(const width of [320,390,768,1280]){
  const {context,page,filter,errors}=await open(false,width);
  assert.equal(await filter.getAttribute("aria-label"),"Filter related passages, All collections");
  const hit=await filter.boundingBox();assert(hit.width>=44&&hit.height>=44);
  const search=page.getByRole("searchbox",{name:"Verse"});
  const quote=page.getByRole("heading",{name:"Quoted or echoed in the New Testament"});
  await quote.waitFor();
  await choose(page,filter,"Tanakh / Hebrew Bible");
  await quote.waitFor({state:"hidden"});
  await page.getByRole("list",{name:"Your passage"}).waitFor();
  assert((await targetLinks(page).count())>0);
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
  await choose(page,filter,"New Testament");
  await quote.waitFor();assert(await page.getByRole("list",{name:"Your passage"}).isVisible());
  const href=await targetLinks(page).first().getAttribute("href");assert(href.startsWith("/read/"));
  await search.fill("Genesis 1:1-20");await search.press("Enter");
  await page.waitForURL(url=>url.searchParams.get("q")==="Genesis 1:1-20"&&url.searchParams.get("collection")==="nt");
  await page.getByRole("list",{name:"Cross-references"}).waitFor();
  assert.equal(await page.getByRole("list",{name:"Cross-references"}).getByRole("link").count(),24);
  await choose(page,filter,"Quran");await page.getByText("Related links for Quran have not been added yet.",{exact:false}).waitFor();
  await page.getByRole("link",{name:"Show all collections"}).click();await page.waitForURL(url=>url.searchParams.get("collection")==="all");
  await page.getByRole("list",{name:"Cross-references"}).waitFor();
  await filter.focus();await filter.press("Enter");await dialog(page).waitFor();await page.keyboard.press("Escape");await dialog(page).waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")?.startsWith("Filter related passages"));
  await page.evaluate(()=>document.documentElement.dir="rtl");await filter.click();await dialog(page).waitFor();assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
  await page.keyboard.press("Escape");await dialog(page).waitFor({state:"hidden"});
  assert.deepEqual(errors,[]);await context.close();console.log(width+"px collection filter/search/coverage/focus/RTL PASS");
 }
 for(const [label,set,expected] of [
  ["project overrides personal",()=>{hasProject=true;projectTradition="judaism";religion="Christianity";},"Tanakh / Hebrew Bible"],
  ["project with no preference uses personal",()=>{projectTradition=null;},"Bible (Tanakh and New Testament)"],
  ["Christian project overrides Jewish personal",()=>{projectTradition="christianity";religion="Judaism";},"Bible (Tanakh and New Testament)"],
  ["no project: Muslim personal",()=>{hasProject=false;religion="Islam";},"Quran"],
  ["no project: LDS personal",()=>{religion="Christianity";denomination="Latter-day Saint";},"Latter-day Saint scriptures"],
  ["no personal preference",()=>{religion="";denomination="";},"All collections"]
 ]){set();const {context,page,filter}=await open(true);assert.equal(await filter.getAttribute("aria-label"),"Filter related passages, "+expected,label);if(expected==="Quran")await page.getByText("Related links for Quran have not been added yet.",{exact:false}).waitFor();await context.close();console.log(label+" PASS");}
 // Explicit All must survive the active Jewish project's default through the next search.
 hasProject=true;projectTradition="judaism";religion="Christianity";
 {const {context,page,filter}=await open(true);await choose(page,filter,"All collections");await page.getByRole("heading",{name:"Quoted or echoed in the New Testament"}).waitFor();
  await page.getByRole("searchbox",{name:"Verse"}).fill("Genesis 1:1");await page.getByRole("searchbox",{name:"Verse"}).press("Enter");
  await page.waitForURL(url=>url.searchParams.get("q")==="Genesis 1:1"&&url.searchParams.get("collection")==="all");assert.equal(await filter.getAttribute("aria-label"),"Filter related passages, All collections");await context.close();console.log("explicit All persists over project defaults PASS");}
}finally{await browser?.close();if(server?.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.close();}
