import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";

import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const owner="18217220-0000-4000-8000-000000000001",map="18217220-0000-4000-8000-000000000003",projectPublicId="18217220-0000-4000-8000-000000000010";
const pubMap="18217220-0000-4000-8000-000000000011",pubTimeline="18217220-0000-4000-8000-000000000012";
const version="32b5ec6c3baf0ed3390b967090dc3c9ea84f70c38c6073036827aa1402a0ce9d";
const snapshot={title:"Fictional public map",sourceRevision:1,catalogVersion:version,points:[{label:"Alpha",icon:"pin",kind:"custom",latitude:31,longitude:35,certainty:"approximate"},{label:"Beta",icon:"city",kind:"custom",latitude:32,longitude:36,certainty:"user-entered"},{label:"Imported candidate",icon:"city",kind:"catalog",catalogId:"place:e8580642996e05d0e06de50b",modernId:"m66c5b8"}],routes:[{label:"Fictional journey",style:"dash",waypoints:[0,1]}]};
const eventSnapshot={title:"Fictional public timeline",sourceRevision:1,catalogVersion:version,events:[{title:"Fictional event",group:"Group A",opinion:"Opinion B",startYear:-500,endYear:-490,hebrewYear:null,approximate:true,catalogId:"timeline:qarqar"}]};
const user={id:owner,email:"research-test@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const session=()=>{const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:owner,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});};
let visible=true,revision=1,browser,next;
const port=Number(process.env.DRASHX_TEST_PORT||4969),base="http://127.0.0.1:"+port;
const fixture=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);let raw="";for await(const part of req)raw+=part;let input={};if(raw)try{input=JSON.parse(raw);}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const signed=req.headers.authorization?.split(".").length===3;
 switch(name){
 case "read_published_research":return send(input.p_public_id===pubMap&&visible?{publicId:pubMap,kind:"map",snapshot,projectPublicId}:input.p_public_id===pubTimeline?{publicId:pubTimeline,kind:"timeline",snapshot:eventSnapshot,projectPublicId}:null);
 case "user":return signed?send(user):send({message:"No user"},401);
 case "profiles":return send(signed?[{id:owner,full_name:"Test user",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
 case "projects":return send(signed?[{id:10,slug:"research-fixture",title:"Hidden project",owner_id:owner}]:[]);
 case "project_members":return send(signed?[{project_id:10,user_id:owner,role:"owner"}]:[]);
 case "my_research_publication":return send(signed?{enabled:true,revision,publicId:visible?pubMap:null,preview:snapshot,published:visible?snapshot:null}:null);
 case "set_research_publication":if(!signed||input.p_revision!==revision||input.p_id!==map)return send(false);if(input.p_publish&&!input.p_reviewed)return send(false);visible=input.p_publish;revision++;return send(true);
 default:return send([]);
 }
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT||4968),"127.0.0.1");await once(fixture,"listening");
try{
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED:"1",DRASHX_PROJECT_MAPS_ENABLED:"1",DRASHX_PROJECT_TIMELINES_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+(process.env.DRASHX_FIXTURE_API_PORT||4968),NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base},stdio:"inherit"});
 for(let i=0;i<120;i++){try{if((await fetch(base+"/login")).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||"/tmp/chromium",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 const path="/published-research/"+pubMap;
 for(const width of [320,390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:844},colorScheme:width===390?"dark":"light",hasTouch:width<768});const page=await c.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));const response=await page.goto(base+path);assert.match(response.headers()["cache-control"],/no-store/);assert.match(response.headers()["x-robots-tag"],/noindex/);
  await page.getByRole("heading",{name:snapshot.title}).waitFor();assert(await page.getByRole("img",{name:/numbered locations/i}).count()>0);assert(await page.getByText("Fictional journey (dash)").isVisible());assert(await page.getByText(/Old City of Jerusalem · Possible identification/).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto(base+"/published-research/"+pubTimeline);await page.getByRole("heading",{name:eventSnapshot.title}).waitFor();assert(await page.getByText(/490 BCE/).isVisible());assert(await page.getByText(/proleptic estimate/).isVisible());assert(await page.getByRole("link",{name:"Source reference"}).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(errors.length,0,errors.join("; "));
  await c.close();console.log("PASS public map and timeline width",width);
 }
 // Link previews and the Share button (AUS-363).
 for(const [kind,id,title] of [["map",pubMap,snapshot.title],["timeline",pubTimeline,eventSnapshot.title]]){
  const clean="/published-research/"+id,html=await (await fetch(base+clean,{headers:{"user-agent":"Twitterbot/1.0"}})).text();
  const tag=name=>html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]??"";
  assert.match(tag("og:image"),new RegExp(clean+"/card\\.png$"));assert.match(tag("twitter:image"),new RegExp(clean+"/card\\.png$"));
  assert.equal(tag("twitter:card"),"summary_large_image");assert.equal(tag("og:image:width"),"1200");assert.equal(tag("og:title"),title+" · DrashX");
  assert(html.match(/<link rel="canonical" href="([^"]*)"/)?.[1].endsWith(clean));assert.match(tag("robots"),/noindex/);
  const card=await fetch(base+clean+"/card.png"),bytes=Buffer.from(await card.arrayBuffer());
  assert.equal(card.status,200);assert.match(card.headers.get("cache-control"),/no-store/);assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
  const share=await (await fetch(base+"/api"+clean+"/share")).json();assert.equal(share.kind,kind);assert.equal(share.title,title);assert(!JSON.stringify(share).includes("Hidden project"));
 }
 for(const url of ["/published-research/"+projectPublicId+"/card.png","/api/published-research/"+projectPublicId+"/share","/published-research/not-an-id/card.png"])assert.equal((await fetch(base+url)).status,404,url);
 for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},hasTouch:width<768,permissions:["clipboard-read","clipboard-write"]}),page=await c.newPage();
  await page.goto(base+path);const button=page.getByRole("button",{name:"Share map"});await button.click();
  const dialog=page.getByRole("dialog",{name:"Share public map"});await dialog.getByLabel("Share text").waitFor();
  assert.match(await dialog.getByLabel("Share text").inputValue(),/^Fictional public map\n\n\d+ places/);
  await dialog.getByRole("button",{name:"Copy image + link"}).click();await dialog.getByText(/Image and clean link copied/).waitFor();
  const types=await page.evaluate(async()=>(await navigator.clipboard.read())[0].types);assert(types.includes("image/png")&&types.includes("text/html"));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/share-${width}.png`});
  await dialog.getByRole("button",{name:"Close share options"}).click();await dialog.waitFor({state:"hidden"});
  assert(await button.evaluate(node=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(node===document.activeElement))))),"focus returns to Share");
  await c.close();
 }
 console.log("PASS link previews, share cards and share dialog");
 const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);const page=await c.newPage();
 await page.goto(base+"/projects/research-fixture/research-publication/map/"+map);await page.getByRole("heading",{name:"Publish map",exact:true}).waitFor();await page.getByRole("button",{name:"Remove public access"}).click();await page.getByText("Public access removed.").waitFor();
 for(const url of [path+"/card.png","/api"+path+"/share"])assert.equal((await fetch(base+url)).status,404,"withdrawn "+url);
 const hidden=await (await fetch(base+path)).text();assert(!hidden.includes("/card.png"));assert(!hidden.includes(snapshot.title));assert(hidden.includes("This research is private or unavailable."));
 await page.getByRole("button",{name:"Publish reviewed snapshot"}).click();await page.getByText("Public snapshot saved.").waitFor();assert((await (await fetch(base+path)).text()).includes(snapshot.title));console.log("PASS explicit owner publication, withdrawal, and no stale public response");
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
