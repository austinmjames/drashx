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
import {dailyVerse,utcVerseDate} from "../lib/daily-verse.ts";
const root="/browse/verse-of-the-day",today=utcVerseDate(),date="2026-12-23";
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
async function open(id,width,scheme,shareMode="native"){
 const context=await browser.newContext({viewport:{width,height:900},colorScheme:scheme,isMobile:width<768,hasTouch:width<768,serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(id)await context.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);
 await context.addInitScript(mode=>{window.qaShared=[];window.qaCopied=[];Object.defineProperty(navigator,"share",{configurable:true,value:mode==="native"?async data=>window.qaShared.push(data):mode==="abort"?async()=>{throw new DOMException("Aborted","AbortError");}:undefined});Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(mode==="manual")throw new Error("Permission denied");window.qaCopied.push(text);}}});},shareMode);
 return {context,page:await context.newPage()};
}
const discovery=p=>p.getByRole("link",{name:/^Verse of the day/});
async function verifyPassage(page,expected){await page.getByRole("heading",{name:"Verse of the day",exact:true}).waitFor();await page.getByRole("heading",{name:expected.heading,exact:true}).waitFor();assert.equal((await page.locator("blockquote[lang=he],blockquote[lang=grc]").textContent()).trim(),expected.verse.original.trim());assert.equal((await page.locator("blockquote[lang=en]").textContent()).trim(),expected.verse.translation.trim());assert.equal(await page.locator("time").getAttribute("datetime"),expected.date);const chapter=page.getByRole("link",{name:"Read the full chapter"});assert.equal(await chapter.getAttribute("href"),`${expected.chapterPath}?v=${expected.number}#${encodeURIComponent(expected.verse.osisId)}`);assert((await chapter.boundingBox()).height>=44);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const robots=await page.locator('meta[name="robots"]').evaluateAll(elements=>elements.map(el=>el.getAttribute("content")));assert(robots.length&&robots.every(value=>/noindex/.test(value)));const og=page.locator('meta[property="og:image"]');if(await og.count())assert(!(await og.first().getAttribute("content")??"").includes(expected.image));}
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
 for(const [width,scheme,id,shareMode] of [[320,"light",jewish,"native"],[390,"dark",christian,"copy"],[768,"light",jewish,"manual"],[1280,"dark",christian,"abort"]]){
  const {context,page}=await open(id,width,scheme,shareMode);const selection=preferences.get(id),expected=dailyVerse(today,selection);assert(expected);
  await page.goto(base+"/research/resources");await discovery(page).waitFor();assert((await discovery(page).boundingBox()).height>=44);await discovery(page).press("Enter");await verifyPassage(page,expected);
  const share=page.getByRole("button",{name:"Share verse"}),canonical="https://www.drashx.com"+expected.path;await share.press("Enter");
  if(shareMode==="native"){await page.waitForFunction(()=>window.qaShared.length===1);assert.deepEqual(await page.evaluate(()=>window.qaShared),[{url:canonical}]);}
  else if(shareMode==="copy"){await page.getByText("Verse link copied.",{exact:true}).waitFor();assert.deepEqual(await page.evaluate(()=>window.qaCopied),[canonical]);}
  else if(shareMode==="manual"){const field=page.getByRole("textbox",{name:"Verse link"});await field.waitFor();assert.equal(await field.inputValue(),canonical);}
  else{assert.equal(await page.evaluate(()=>window.qaCopied.length),0);}
  await page.goto(base+root+"/"+date);await verifyPassage(page,dailyVerse(date,selection));
  if(width===1280){await page.emulateMedia({forcedColors:"active",reducedMotion:"reduce"});await share.focus();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  if(width===1280){await page.goto(base+root+"/2027-02-30");await page.getByText("Page not found",{exact:true}).waitFor();assert.equal(await page.locator("blockquote").count(),0);}
  await page.goto(base+"/research/resources");await discovery(page).waitFor();await page.goto(base+"/browse");await page.getByRole("heading",{name:"Books",exact:true}).waitFor();assert.equal(await discovery(page).count(),0);
  await context.close();console.log(width,scheme,selection,"private daily discovery/source/date and canonical sharing PASS");
 }
 for(const id of [null,unset,unsupported,noDraft]){const {context,page}=await open(id,390,"light");for(const path of ["/browse","/browse?tradition=all","/browse/judaism","/research/resources"]){await page.goto(base+path);await page.getByRole("main").waitFor();await sleep(400);assert.equal(await discovery(page).count(),0,path);}
  for(const path of [root,root+"/"+date]){await page.goto(base+path);await page.getByText("Page not found",{exact:true}).waitFor();assert.equal(await page.locator("blockquote").count(),0);const robots=await page.locator('meta[name="robots"]').evaluateAll(elements=>elements.map(el=>el.getAttribute("content")));assert(robots.length&&robots.every(value=>/noindex/.test(value)));}
  await context.close();console.log(id??"signed-out","no supported preference, no links or direct contents PASS");}
 // Change the same explicitly stored account preference without changing
 // identity, project, public-profile setting or legacy account religion.
 const {context,page}=await open(jewish,390,"dark");await page.goto(base+root+"/"+date);await verifyPassage(page,dailyVerse(date,"Judaism"));preferences.set(jewish,"Christianity");await page.reload();await verifyPassage(page,dailyVerse(date,"Christianity"));preferences.set(jewish,"");await page.reload();await page.getByText("Page not found",{exact:true}).waitFor();assert.equal(await page.locator("blockquote").count(),0);await page.goto(base+"/research/resources");await page.getByRole("main").waitFor();await sleep(400);assert.equal(await discovery(page).count(),0);await context.close();
 const sitemap=await(await fetch(base+"/sitemap-pages.xml")).text();assert(!sitemap.includes(root));console.log("Preference changes, signed-out/unset/unsupported fail closed and sitemap exclusion PASS");
}finally{await browser?.close();app.kill();api.close();}
