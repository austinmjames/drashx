// Exercise real optimized SEO pages and their visible breadcrumb trails.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {traditionPathForBook,traditionView} from "../lib/tradition-browse.ts";
import {absoluteUrl,bookSeo,chapterSeo,traditionBookSeo} from "../lib/public-seo.ts";
const root="http://127.0.0.1:4568";
const api=createServer((req,res)=>{res.writeHead(200,{"Content-Type":"application/json"}).end("[]");});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4568"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
try {
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(root)).ok;}catch{await sleep(150);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await context.route("**/*",r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const verifyTrail=async expected=>{
    const nav=page.getByRole("navigation",{name:"Breadcrumb",exact:true}).filter({visible:true});await nav.waitFor();
    const visible=await nav.getByRole("listitem").allTextContents();assert.deepEqual(visible.map(s=>s.trim()),expected.map(x=>x.name));
    const structured=await page.locator('script[type="application/ld+json"]').allTextContents();
    const breadcrumbs=structured.map(JSON.parse).find(j=>j["@type"]==="BreadcrumbList");
    assert(breadcrumbs);assert.deepEqual(breadcrumbs.itemListElement.map(x=>({name:x.name,item:x.item})),expected.map(x=>({name:x.name,item:absoluteUrl(x.path)})));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  };
  for(const [faith,slug] of [["judaism","genesis"],["christianity","genesis"],["christianity","ruth"],["christianity","matthew"],["christianity","acts"],["christianity","revelation"]]){
    const path=traditionPathForBook(faith,slug), view=traditionView(path), seo=traditionBookSeo(view);
    assert(path&&seo);
    await page.goto(root+"/browse/"+path.join("/"));
    await page.getByRole("heading",{name:view.title,exact:true}).waitFor();
    await page.waitForFunction(title=>document.title===title,seo.title);
    assert.equal(await page.locator('meta[name="description"]').getAttribute("content"),seo.description);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),absoluteUrl(seo.canonical));
    await verifyTrail(seo.trail);
    const chapters=page.getByRole("list",{name:"Chapters",exact:true});
    assert.equal(await chapters.getByRole("link").count(),seo.book.chapters.length);
    assert.equal(await chapters.getByRole("link").first().getAttribute("href"),"/read/"+slug+"/"+seo.book.chapters[0]);
    const related=page.getByRole("list",{name:"Related books",exact:true});
    assert.equal(await related.getByRole("link").count(),seo.related.length);
    for(const link of seo.related)assert.equal(await related.getByRole("link",{name:link.name,exact:true}).getAttribute("href"),link.href);
    assert.equal(await page.getByText(seo.intro,{exact:true}).count(),1);
  }
  const jewish=traditionBookSeo(traditionView(traditionPathForBook("judaism","genesis")));
  await page.goto(root+jewish.trail.at(-1).path);
  await page.getByRole("list",{name:"Related books",exact:true}).getByRole("link",{name:"Shemot",exact:true}).click();
  await page.getByRole("heading",{name:"Shemot",exact:true}).waitFor();
  assert(new URL(page.url()).pathname.startsWith("/browse/judaism/"));
  await page.goto(root+jewish.canonical);
  await page.getByRole("heading",{name:"Genesis",exact:true}).waitFor();
  await page.waitForFunction(title=>document.title===title,bookSeo("genesis").title);
  const chapter=chapterSeo("genesis",1);await page.goto(root+chapter.path);await verifyTrail(chapter.crumbs);
  assert.deepEqual(errors,[]);await context.close();console.log(width+"px: six faith book routes, chapter links, canonical metadata, visible/JSON-LD breadcrumb parity and related navigation PASS");
 }
}finally{await browser?.close();next.kill();api.close();}
