// Local-only browser fixture; no hosted credentials or network. Run after optimized build.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const owner="41500000-0000-4000-8000-000000000001",viewer="41500000-0000-4000-8000-000000000002",publicId="41500000-0000-4000-8000-000000000003";
const makeUser=id=>({id,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});}
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const project={id:10,slug:"slow-fixture",title:"Slow fixture",description:"Fixture project",owner_id:owner,created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-02T00:00:00Z"};
const initial={project_id:10,shape:"folder",fill:"gold",symbol:"letter",ink:"navy",letter:"ש",icon_config:null};
let badge={...initial},enabled=true,writes=0,approved=null;
const api=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost");let id;
 try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const signed=id===owner||id===viewer;
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{let raw="";for await(const c of req)raw+=c;return JSON.parse(raw||"{}");};
 switch(path.pathname.split("/").at(-1)){
 case "user":return signed?send(makeUser(id)):send({message:"Not signed in"},401);
 case "profiles":return send(signed?[{id,full_name:"Fixture Author",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
 case "my_username_status":return send(signed?{handle:"fixture-author",has_claimed:true}:null);
 case "project_members":return send(signed?[{project_id:10,user_id:id,role:id===owner?"owner":"viewer",access_level:id===owner?"admin":"read_only",permissions:[] }]:[]);
 case "projects":return send(signed&&(!path.searchParams.has("owner_id")||id===owner)?[project]:[]);
 case "books":await sleep(1100);return send([{id:1,work_id:1}]);
 case "chapters":await sleep(1100);return send([{id:1}]);
 case "verses":return send([{id:1,osis_id:"Gen.1.1",number:1,original_text:"בְּרֵאשִׁית",omitted_in_base:false,verse_translations:[]}]);
 case "project_verse_translations":await sleep(4500);return send(signed?[{verse_id:1,body:"Synthetic saved project translation",is_edited:true,updated_at:"2026-01-01"}]:[]);
 case "project_icon_builder_available":return send(signed&&enabled);
 case "project_badges":
  if(req.method==="POST"){if(id!==owner||!enabled)return send({message:"not allowed"},403);const incoming=await body();badge=Array.isArray(incoming)?incoming[0]:incoming;writes++;return send([{project_id:10}]);}
  if(req.method==="DELETE"){if(id!==owner)return send({message:"not allowed"},403);badge=null;writes++;return send([]);}
  return send(signed&&badge?[badge]:[]);
 case "read_published_project":return send(approved?{public_id:publicId,title:project.title,about:project.description,badge:approved,start_date:"2026-01-01",collaborator_count:1,progress:null,show_public_works:false}:null);
 case "my_project_publication":return send(null);
 case "project_progress":return send(null);
 default:return send([]);
 }
});
api.listen(0,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4701),base="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/login")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const [width,kind] of [[390,"public"],[390,"project"],[1280,"project"]]){
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  if(kind==="project")await ctx.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);
  await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await ctx.newPage();page.setDefaultTimeout(20000);
  const begin=Date.now(),url=base+(kind==="public"?"/read/genesis/1":"/projects/slow-fixture/commentary/genesis/1");
  await page.goto(url,{waitUntil:"commit"});
  const preview=page.locator("[data-native-reader-preview]");
  await preview.waitFor({state:"visible",timeout:12000});const ms=Date.now()-begin;
  assert(await preview.getByText("Genesis 1",{exact:true}).isVisible());
  assert(await preview.getByText(/In the beginning God created/).isVisible());
  assert.equal(await preview.getByRole("button").count(),0);
  assert.equal(await preview.getByText("Synthetic saved project translation",{exact:true}).count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await preview.waitFor({state:"hidden",timeout:22000});
  if(kind==="project")await page.getByText("Synthetic saved project translation",{exact:true}).waitFor({timeout:20000});
  console.log(width,kind,"native preview",ms+"ms","authoritative content replaced at",Date.now()-begin+"ms");
  await ctx.close();
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}api.closeAllConnections();api.close();}
