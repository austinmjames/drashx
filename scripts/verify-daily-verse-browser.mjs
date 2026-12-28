// Actual optimized Next UI + isolated mock PostgREST account preference.
// No hosted API, actual profiles, external network or credentials.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import chromiumBinary from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const root="/browse/verse-of-the-day",date="2026-12-23";
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const ids=Array.from({length:5},(_,i)=>`17310000-0000-4000-8000-${String(i+1).padStart(12,"0")}`),[jewish,christian,unsupported,unset,noDraft]=ids;
const preferences=new Map([[jewish,"Judaism"],[christian,"Christianity"],[unsupported,"Islam"],[unset,""]]);
const user=id=>({id,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:user(id)});}
const api=createServer(async(req,res)=>{const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}const valid=ids.includes(id);const send=(data,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
 switch(name){
  case "user":return valid?send(user(id)):send({message:"Not signed in"},401);
  case "profiles":return send(valid?[{id,full_name:"QA profile",religion:"Jewish",details_prompted_at:"2026-01-01"}]:[]); // legacy explicitly must not count
  case "public_profile_drafts": return send(valid&&preferences.has(id)?[{user_id:id,religion:preferences.get(id),public_name:"QA profile",published:false,show_religion:false,bio:""}]:[]);
  case "legal_documents":return send(legal);
  case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})));
  default:return send([]);
 }
});
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??4625),port=process.env.DRASHX_TEST_PORT??"4624",base="http://127.0.0.1:"+port;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${apiPort}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
async function open(id,width,scheme){
 const context=await browser.newContext({viewport:{width,height:900},colorScheme:scheme,isMobile:width<768,hasTouch:width<768,serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(id)await context.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);return {context,page:await context.newPage()};
}
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
 for(const [width,scheme,id] of [[320,"light",jewish],[390,"dark",christian],[768,"light",unsupported],[1280,"dark",null],[390,"light",unset],[390,"light",noDraft]]){
  const {context,page}=await open(id,width,scheme);
  for(const path of ["/research/resources",root,root+"/"+date,root+"/2027-02-30"]){
   await page.goto(base+path);await page.getByRole("heading",{name:"Resources",exact:true}).waitFor();
   assert.equal(new URL(page.url()).pathname,"/research/resources");
   assert.equal(await page.getByRole("link",{name:/Verse of the day/}).count(),0);
   assert.equal(await page.locator("blockquote").count(),0);
   assert(await page.getByRole("link",{name:/Offline reading/}).isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await context.close();console.log(width,scheme,id?"signed in":"guest","Daily verse retired; legacy redirects, other resources intact PASS");
 }
 const sitemap=await(await fetch(base+"/sitemap-pages.xml")).text();assert(!sitemap.includes(root));
}finally{await browser?.close();app.kill();api.close();}
