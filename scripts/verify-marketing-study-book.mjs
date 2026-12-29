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
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT)||4999;
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const base="http://127.0.0.1:4764";
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4764"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,height] of [[320,780],[390,844],[768,1024],[1280,900]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<640,hasTouch:width<640,colorScheme:"light",reducedMotion:"reduce",deviceScaleFactor:1,serviceWorkers:"block"});
  const errs=[],requested=new Set();page.on("pageerror",e=>errs.push(e.message));page.on("request",r=>{const u=new URL(r.url()); if(u.pathname.includes("/pages/"))requested.add(u.pathname)});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/");
  await page.getByRole("heading",{name:"Turn the notes in your margins into a book.",exact:true}).waitFor();
  await page.getByRole("link",{name:"Read without an account"}).waitFor();
  for(const retired of ["Study on your phone.","Illustrative collaborators, actual DrashX controls.","Make space for deeper study."])assert.equal(await page.getByText(retired,{exact:true}).count(),0,`Retired image caption: ${retired}`);
  for(const device of [/Actual DrashX mobile reader/,/Actual DrashX desktop editor/,/A reader studying a printed book/])assert.equal(await page.getByRole("img",{name:device}).count(),1,"Device and hero imagery retained with alternative text");
  const book=page.getByRole("figure",{name:"Interactive Job Study Edition sample"});
  if(width<1024)await page.getByText("See the original sample note",{exact:true}).click();assert.equal(await page.locator("p:visible").filter({hasText:"From a verse-linked note · Job 25:1"}).count(),1);
  await book.scrollIntoViewIfNeeded();
  const next=book.getByRole("button",{name:"Next book preview"});
  const prev=book.getByRole("button",{name:"Previous book preview"});
  const assertPage=async(text)=>{await book.getByRole("status").filter({hasText:text}).waitFor();};
  await assertPage("Commentary · Job 25:1–26:1 · 3 of 5");
  assert(requested.size<=2,"Only the initial spread should load");
  if(width<640){
   await book.getByRole("button",{name:"Hebrew",exact:true}).click();
   assert(await book.getByRole("img",{name:"Job Study Edition, Hebrew page of commentary · job 25:1–26:1"}).isVisible());
   await book.getByRole("button",{name:"English",exact:true}).click();
  }
  await next.click();await assertPage("Appendix · Map and timeline · 4 of 5");
  if(width<640){await book.getByRole("button",{name:"Timeline",exact:true}).click();assert(await book.getByRole("img",{name:"Job Study Edition, Timeline page of appendix · map and timeline"}).isVisible()); await book.getByRole("button",{name:"Map",exact:true}).click();}
  await next.click();await assertPage("Back cover · 5 of 5");assert(await next.isDisabled());
  if(width===1280)await book.screenshot({path:join(dest,"back-cover.png")});
  await book.getByRole("button",{name:"Front cover",exact:true}).click();await assertPage("Front cover · 1 of 5");
  assert(await prev.isDisabled());
  assert(await book.getByText("Your Commentary",{exact:true}).isVisible());
  assert(await book.getByRole("img",{name:"DrashX",exact:true}).isVisible());
  if(width===1280)await book.screenshot({path:join(dest,"front-cover.png")});
  const reader=book.getByLabel("Book preview; use left or right arrow to turn");
  await reader.focus();await page.keyboard.press("ArrowRight");
  await assertPage("Opening · Job 1:1–6 · 2 of 5");
  await book.getByRole("button",{name:"Commentary · Job 25:1–26:1",exact:true}).click();await assertPage("Commentary · Job 25:1–26:1 · 3 of 5");
  const imgs=page.locator('img[src^="/marketing/"]');
  for(const el of await imgs.all()) if(await el.isVisible()) await el.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('img[src^="/marketing/"]')).filter(x=>x.getClientRects().length>0).every(x=>x.complete&&x.naturalWidth>0));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.equal(await book.getByRole("link",{name:/\bPDF\b|Download sample/i}).count(),0,"interactive sampler exposes no PDF download");
  assert.equal(await book.getByRole("link",{name:"Open Scriptures Hebrew Bible"}).count(),1,"Source attribution retained");
  const faq=page.getByRole("region",{name:"Common questions"}),details=faq.locator("details");
  const structured=(await page.locator('script[type="application/ld+json"]').allTextContents()).map(text=>JSON.parse(text)).find(x=>x["@type"]==="FAQPage");
  assert.equal(structured.mainEntity.length,6);
  assert.deepEqual(await details.locator("summary").allTextContents(),["What can I do with DrashX?","What religions are supported?","What does free give me?","Can I write a book with other people?","Can I make my own translation?","Can I turn my notes into a printed book?"]);
  for(const [i,entry] of structured.mainEntity.entries()){
   assert.equal((await details.nth(i).locator("summary").innerText()).trim(),entry.name);
   assert.equal((await details.nth(i).locator("p").textContent()).trim(),entry.acceptedAnswer.text);
  }
  assert.match(structured.mainEntity[1].acceptedAnswer.text,/Judaism.*Christianity.*Latter-day Saints.*Islam.*Hebrew Bible.*New Testament.*Book of Mormon.*Quran/);
  assert.match(structured.mainEntity[2].acceptedAnswer.text,/without an account.*free account.*collaborators.*PDF.*no billing today.*Pro is coming later/);
  await details.nth(2).locator("summary").focus();await page.keyboard.press("Enter");assert(await details.nth(2).evaluate(el=>el.open));
  await page.keyboard.press("Enter");assert(!(await details.nth(2).evaluate(el=>el.open)));

  assert.equal(await page.locator('a[href="/marketing/dxt-genesis/genesis-study-edition.pdf"]').count(),0);
  assert.equal((await page.request.get(base+"/marketing/dxt-genesis/genesis-study-edition.pdf")).status(),404,"retired direct sample PDF path must not be served");
  await page.evaluate(()=>scrollTo(0,0));await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(dest,"home-"+width+".png"),fullPage:true});
  await book.scrollIntoViewIfNeeded();await book.screenshot({path:join(dest,"book-"+width+".png")});
  assert.deepEqual(errs,[]);await page.close();
  console.log(width,"hero, device frames, five-stop preview, cover, side switching, keyboard, bounds, lazy loading, no downloadable sample, no overflow PASS");
 }
} finally {await browser?.close();app.kill();api.close();}
