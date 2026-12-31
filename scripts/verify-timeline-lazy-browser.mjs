// The timeline page is sent without texts and sources; they load when a card opens, and the server looks for words (AUS-323). Local Next build and the real catalog; no database.
// Usage: node scripts/verify-timeline-lazy-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {gzipSync} from "node:zlib";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4593),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/research/timeline")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 // The endpoint: one event, words, and what it refuses.
 const get=async query=>{const r=await fetch(`${base}/api/research/timeline?${query}`);return {status:r.status,cache:r.headers.get("cache-control"),body:await r.json()};};
 const sarah=await get("event=event:death-of-sarah");assert.equal(sarah.status,200);assert.match(sarah.cache,/^public/u);assert.match(sarah.body.detail,/Machpelah/u);assert.equal(sarah.body.refs[0].label,"Genesis 23:1");
 assert.equal((await get("event=event:death-of-sarah&names=jewish")).body.refs[0].label,"Bereishit 23:1");
 const searchReply=await get("q=machpelah");assert.match(searchReply.cache,/^private, no-store/u);const buried=searchReply.body.ids;assert(buried.includes("event:death-of-sarah"),"found by a word only its longer text has");
 assert((await get("q=ayer")).body.ids.includes("event:acacian-schism"),"found by its source");
 for(const [query,status] of [["",404],["event=event:none",404],["q="+"x".repeat(101),400],["event="+"x".repeat(161),400]])assert.equal((await get(query)).status,status,query);
 assert.deepEqual((await get("q=")).body.ids,[]);
 // The page itself: no longer texts, no sources.
 const html=await (await fetch(base+"/research/timeline")).text(),gzip=gzipSync(html).length;
 assert(!html.includes("Machpelah")&&!html.includes("CC BY-SA")&&!html.includes("sefaria.org"),"texts and sources are not in the page");
 const events=Number(/(\d+)(?:<!-- -->| )*events</u.exec(html)[1]);
 console.log(`Timeline page: ${Buffer.byteLength(html)} raw, ${gzip} gzip for ${events} events`);
 assert(events>1000&&gzip/events*2300<=235000,"room for 2,300 events, even if the whole page grew with them");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  const asked=[];let answer="ok",release=()=>{};
  await context.route("**/*",async r=>{
   const url=new URL(r.request().url());if(url.origin!==base)return r.abort();
   if(url.pathname!=="/api/research/timeline")return r.continue();
   asked.push(url.search);
   if(answer==="fail")return r.fulfill({status:503,contentType:"application/json",body:"{}"});
   if(answer==="wait")await new Promise(done=>{release=done;});
   return r.continue().catch(()=>{});
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(base+"/research/timeline");await sleep(700);
  const line=page.getByRole("region",{name:"Biblical timeline"}),search=line.getByRole("searchbox",{name:"Find an event or year"}),count=line.locator(":scope > p[role=status]");
  assert.deepEqual(asked,[],"nothing is asked for before a card opens");
  const enoch=line.locator("#event-birth-of-enoch"),title=enoch.getByRole("button",{name:"Birth of Enoch",exact:true}),summary=(await enoch.locator("[data-timeline-summary]").innerText()).trim();
  // A slow answer: the short line stays, the rest has its place held.
  answer="wait";await title.focus();await page.keyboard.press("Enter");await enoch.getByRole("status",{name:"Loading event"}).waitFor();assert.equal((await enoch.locator("#event-birth-of-enoch-description").innerText()).trim(),summary);
  await sleep(250);if(shots)await page.screenshot({path:`${shots}/lazy-loading-${width}.png`});
  answer="ok";release();await enoch.getByRole("button",{name:"Sources for Birth of Enoch"}).waitFor();assert.equal(await enoch.getByRole("status",{name:"Loading event"}).count(),0);assert(await title.evaluate(el=>el===document.activeElement),"focus stays on the card");
  // Opening it again asks nothing.
  const once=asked.length;await title.press("Enter");await title.press("Enter");await enoch.getByRole("button",{name:"Sources for Birth of Enoch"}).waitFor();assert.equal(asked.length,once);
  // A failure says so in the card, and Try again works.
  const other=line.locator("li[data-timeline-event]").nth(20),name=await other.locator("h2 button,h3 button").first().getAttribute("aria-label");
  answer="fail";await other.locator("[aria-expanded]").first().click();await other.getByText("The rest of this event could not be loaded.").waitFor();
  if(shots){await other.scrollIntoViewIfNeeded();await page.screenshot({path:`${shots}/lazy-failed-${width}.png`});}
  answer="ok";const again=other.getByRole("button",{name:"Try again"}),box=await again.boundingBox();assert(box.height>=44);await again.click();await other.getByRole("button",{name:`Sources for ${name}`}).waitFor();
  // Words are looked for on the server. The list stays until the answer is there; a failure keeps it too.
  const all=await count.innerText();answer="fail";await search.fill("Machpelah");await search.press("Enter");await line.getByText("The search could not be done.").waitFor();assert.equal(await count.innerText(),all);
  answer="ok";await line.getByRole("button",{name:"Try again"}).click();await count.getByText(`${buried.length} events`,{exact:true}).or(count.getByText("1 event",{exact:true})).waitFor();assert.equal(await line.getByText("The search could not be done.").count(),0);await line.locator("#event-death-of-sarah").waitFor();
  // Clearing the box while a search is on its way leaves the whole list.
  answer="wait";await search.fill("Damascus");await search.press("Enter");await line.and(page.locator("[aria-busy]")).waitFor();await search.fill("");answer="ok";release();await sleep(200);assert.equal(await count.innerText(),all);
  // Words and filters work together.
  await search.fill("theology");await search.press("Enter");await line.and(page.locator(":not([aria-busy])")).waitFor();const beliefs=await count.innerText();assert.notEqual(beliefs,all);
  await line.getByRole("button",{name:/^Filter timeline/}).click();const sheet=page.getByRole("dialog",{name:"Filter"});await sheet.getByRole("group",{name:"Religion"}).getByRole("button",{name:"Islamic",exact:true}).click();await page.keyboard.press("Escape");await sheet.waitFor({state:"detached"});assert(parseInt(await count.innerText(),10)<parseInt(beliefs,10));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // A shared link opens its event with the text.
  await page.goto(base+"/research/timeline#event-death-of-sarah");await line.locator("#event-death-of-sarah [data-timeline-long-description]").waitFor();if(shots)await page.screenshot({path:`${shots}/lazy-open-${width}.png`});
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"text and sources on opening, kept, retry, server search, filters, shared link PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}
