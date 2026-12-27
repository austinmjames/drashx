import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {join} from "node:path";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const dest=process.argv[2];assert(dest);
const api=createServer((req,res)=>{res.setHeader("Content-Type","application/json");res.end("[]");});
api.listen(4999,"127.0.0.1");await once(api,"listening");
const base="http://127.0.0.1:4764";
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4764"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4999",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,height] of [[320,780],[390,844],[768,1024],[1280,900]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<640,hasTouch:width<640,colorScheme:"light",reducedMotion:"reduce",deviceScaleFactor:1,serviceWorkers:"block"});
  const errs=[],requested=new Set();page.on("pageerror",e=>errs.push(e.message));page.on("request",r=>{const u=new URL(r.url()); if(u.pathname.includes("/pages/"))requested.add(u.pathname)});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/");
  await page.getByRole("heading",{name:"Study. Write. Collaborate. Print.",exact:true}).waitFor();
  await page.getByRole("link",{name:"Read without an account"}).waitFor();
  const book=page.getByRole("figure",{name:"Interactive Genesis Study Edition sample"});
  await book.scrollIntoViewIfNeeded();
  const next=book.getByRole("button",{name:"Next book preview"});
  const prev=book.getByRole("button",{name:"Previous book preview"});
  const assertPage=async(text)=>{await book.getByRole("status").filter({hasText:text}).waitFor();};
  await assertPage("Abraham · Genesis 12:1–17 · 3 of 5");
  assert(requested.size<=2,"Only the initial spread should load");
  if(width<640){
   await book.getByRole("button",{name:"hebrew",exact:true}).click();
   assert(await book.getByRole("img",{name:"Genesis Study Edition, Hebrew page of abraham · genesis 12:1–17"}).isVisible());
   await book.getByRole("button",{name:"english",exact:true}).click();
  }
  await next.click();await assertPage("Jacob · Genesis 32:24–32 · 4 of 5");
  await next.click();await assertPage("Back cover · 5 of 5");assert(await next.isDisabled());
  if(width===1280)await book.screenshot({path:join(dest,"back-cover.png")});
  await book.getByRole("button",{name:"Front cover",exact:true}).click();await assertPage("Front cover · 1 of 5");
  assert(await prev.isDisabled());
  assert(await book.getByText("Your Commentary",{exact:true}).isVisible());
  assert(await book.getByRole("img",{name:"DrashX",exact:true}).isVisible());
  if(width===1280)await book.screenshot({path:join(dest,"front-cover.png")});
  const reader=book.getByLabel("Book preview; use left or right arrow to turn");
  await reader.focus();await page.keyboard.press("ArrowRight");
  await assertPage("Creation · Genesis 1:1–4 · 2 of 5");
  await book.getByRole("button",{name:"Abraham · Genesis 12:1–17",exact:true}).click();await assertPage("Abraham · Genesis 12:1–17 · 3 of 5");
  const imgs=page.locator('img[src^="/marketing/dxt-genesis"]');
  for(const el of await imgs.all()) if(await el.isVisible()) await el.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('img[src^="/marketing/dxt-genesis"]')).filter(x=>x.getClientRects().length>0).every(x=>x.complete&&x.naturalWidth>0));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.equal(await book.getByRole("link",{name:"Open full 211-page PDF"}).getAttribute("href"),"/marketing/dxt-genesis/genesis-study-edition.pdf");
  await page.evaluate(()=>scrollTo(0,0));await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(dest,"home-"+width+".png"),fullPage:true});
  await book.scrollIntoViewIfNeeded();await book.screenshot({path:join(dest,"book-"+width+".png")});
  assert.deepEqual(errs,[]);await page.close();
  console.log(width,"hero, device frames, five-stop preview, cover, side switching, keyboard, bounds, lazy loading, PDF link, no overflow PASS");
 }
} finally {await browser?.close();app.kill();api.close();}
