// Local real-browser presentation checks; legal publication fixture is exact reviewed text.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const policy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
assert.equal(createHash("sha256").update(documentBody(policy)).digest("hex"),notice.sha256);
const api=createServer((req,res)=>{
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
 if(name==="user")return res.writeHead(401,{"content-type":"application/json"}).end('{"message":"Not signed in"}');
 const data=name==="legal_documents"?[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(policy),requires_acceptance:true}]:[];
 res.writeHead(200,{"content-type":"application/json"}).end(JSON.stringify(data));
});
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4567"), port=process.env.DRASHX_TEST_PORT??"4573",base="http://127.0.0.1:"+port;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
const cases=[
 ["/help/user-guide","User Guide"],["/help/keyboard-shortcuts","Keyboard shortcuts"],["/changelog","What’s new in DrashX"],
 ["/legal/privacy","Privacy Policy"],["/legal/terms","Terms of Service"],["/legal/acceptable-use","Acceptable Use"],["/legal/attributions","Attributions"]
];
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,colorScheme] of [[320,"dark"],[390,"light"],[768,"light"],[1280,"dark"],[1280,"light"]]){
  const c=await browser.newContext({viewport:{width,height:840},colorScheme,hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(12000);
  for(const [path,title] of cases){
   const res=await p.goto(base+path,{waitUntil:"domcontentloaded"});
   assert.equal(res.status(),200);const heading=p.getByRole("heading",{name:title,exact:true});await heading.waitFor();
   const box=await heading.boundingBox();assert(box&&box.y<145,title+" compact title near start of page");
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(path.startsWith("/legal/")){
    const doc=path.endsWith("privacy")?policy:documentBySlug(path.split("/").at(-1));
    await p.getByText("Version "+doc.version,{exact:true}).waitFor();
    const main=await p.getByRole("main").innerText();
    const norm=x=>x.replace(/\s+/g," ").trim();
    for(const section of doc.sections){assert(norm(main).includes(norm(section.heading)),section.heading);}
    for(const section of doc.sections)for(const paragraph of section.paragraphs)assert(norm(main).includes(norm(paragraph)),section.heading+" wording preserved");
    const nav=p.getByRole("navigation",{name:"Other legal documents"});
    const links=await nav.getByRole("link").all();assert.equal(links.length,3);
    for(const link of links){assert((await link.boundingBox()).height>=44);assert.notEqual(await link.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(223, 232, 250)");}
   }else if(path==="/changelog"){
    const rss=p.getByRole("link",{name:"Subscribe via RSS",exact:true});
    assert.equal(await rss.getAttribute("href"),"/changelog/rss.xml");assert((await rss.boundingBox()).height>=44);
    assert(await p.getByRole("list",{name:"Releases"}).count());
    const feed=await fetch(base+"/changelog/rss.xml");assert.equal(feed.status,200);assert((await feed.text()).includes("<rss"));
   }else if(path==="/help/user-guide"){
    const back=p.getByRole("link",{name:"Back to DrashX",exact:true});assert.equal(await back.getAttribute("href"),"/");assert((await back.boundingBox()).height>=44);
    await back.focus();assert(await back.evaluate(el=>document.activeElement===el));
    const guide=await p.getByRole("main").innerText();
    for(const text of ["active project’s preferred religion","Resources","Reader options","Create project","People","Notifications (the bell)","The Project tab","Current project only","The Social tab","Needs attention","Unread only","Open Filter to narrow the list by person, project or type","Choose Security","Build preview","Your username is your profile’s address","Compare translations","Encyclopedia","Offline reading","two or three panes","Move up and Move down","Send the copied email-bound link yourself","current book and chapter (or surah) stay at the top","Quran reference translation is read-only","Book of Mormon translation editing is not yet available","Manage credits"])assert(guide.includes(text),text+" guidance missing");
    for(const text of ["Import guide and CSV templates","create a single-use link","invite an exact username","make reviewed project details public","first custom username is free","search field shows the chapter at the top of the reader","Reader options from the top bar"])assert(!guide.includes(text),text+" is not guaranteed across the release candidates");
   }
   await p.evaluate(()=>document.documentElement.dir="rtl");assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,title+" RTL");
   await p.evaluate(()=>document.documentElement.removeAttribute("dir"));
   console.log(width,colorScheme,title,"PASS");
  }
  await p.goto(base+"/legal/privacy");const terms=p.getByRole("navigation",{name:"Other legal documents"}).getByRole("link",{name:"Terms of Service",exact:true});await terms.focus();await p.keyboard.press("Enter");await p.getByRole("heading",{name:"Terms of Service",exact:true}).waitFor();
  await c.close();
 }
}finally{await browser?.close();app.kill();api.close();}
