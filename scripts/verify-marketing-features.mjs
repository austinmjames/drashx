import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {join} from "node:path";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";

const destination=process.argv[2];assert(destination,"screenshot output directory");
const api=createServer((req,res)=>{res.setHeader("Content-Type","application/json");res.end("[]");});
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT)||4999;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const origin="http://127.0.0.1:4766";
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4766"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try {
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(origin+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const paths=new Set();
 for(const [width,height,theme] of [[320,780,"light"],[390,844,"dark"],[768,1024,"light"],[1280,900,"light"]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<640,hasTouch:width<640,colorScheme:theme,reducedMotion:"reduce",deviceScaleFactor:1,serviceWorkers:"block"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.goto(origin);
  const pill=page.getByRole("link",{name:"View all features",exact:true});
  await pill.waitFor();const box=await pill.boundingBox();assert(box&&box.height>=44,"features pill hit area");
  await pill.click();await page.waitForURL(origin+"/features");
  const main=page.getByRole("main");
  await main.getByRole("heading",{name:"Everything you need to go from study to finished book.",exact:true}).waitFor();
  const start=main.getByRole("link",{name:"Start a project",exact:true});await start.nth(1).waitFor();assert.equal(await start.count(),2);assert.equal(await start.first().getAttribute("href"),"/register?next=%2Fprojects%2Fnew");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://www.drashx.com/features");
  assert.equal(await page.locator('meta[property="og:title"]').getAttribute("content"),"All features | DrashX");
  assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute("content"),"summary_large_image");
  assert.equal(await page.locator('[data-project-rail]:visible,[data-global-navigation]:visible').count(),0,"Marketing page must not display workspace sidebar");
  for(const [id,name] of [["study","Study & research"],["write","Write & translate"],["collaborate","Collaborate & share"],["print","Print & publish"]]){
   const category=page.getByRole("navigation",{name:"Feature categories"}).getByRole("link",{name,exact:true});
   await category.click();assert.equal(new URL(page.url()).hash,"#"+id);
   assert(await main.getByRole("region",{name,exact:true}).getByRole("heading",{name,exact:true}).isVisible());
  }
  assert.equal(await main.getByRole("heading",{level:3}).count(),34,"full feature inventory, including example headings");
  for(const text of ["Customizable maps","Interactive timelines","Verse-linked commentary","Strong’s concordance","Book-ready PDF export","Name & reuse translations","Project updates"])
    assert.equal(await main.getByRole("heading",{name:text,exact:true}).count(),1);
  for(const img of await main.locator("img").all()){
    await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());assert(await img.evaluate(i=>i.naturalWidth>0&&i.alt.trim().length>0));
  }
  assert.equal(await main.locator('img[src="/marketing/features/maps.png"]').count(),1);
  assert.equal(await main.locator('img[src="/marketing/features/timeline.png"]').count(),1);
  assert.equal(await main.locator('a[href$=".pdf"]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  for(const href of await main.locator('a[href^="/"]').evaluateAll(links=>links.map(a=>a.getAttribute("href"))))paths.add(href);
  await page.evaluate(()=>{history.replaceState(null,"","/features");scrollTo(0,0);});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(destination,"features-"+width+".png"),fullPage:true});
  assert.deepEqual(errors,[]);
  await page.close();console.log(width,theme,"features pill, category links, real previews, all features, SEO and bounds PASS");
 }
 for(const path of paths){
   const response=await fetch(origin+path,{redirect:"follow",signal:AbortSignal.timeout(20000)});
   assert(response.ok,`Bad feature link ${path}: ${response.status}`);
 }
 const sitemap=await(await fetch(origin+"/sitemap-pages.xml")).text();assert(sitemap.includes("https://www.drashx.com/features</loc>"));
 console.log(paths.size,"feature links and sitemap PASS");
} finally {await browser?.close();app.kill();api.close();}
