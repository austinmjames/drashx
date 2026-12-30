// The reader's side panel: Commentary and Research for the selected verse, and its width (AUS-295).
// Local Next build and the real catalog; no database. Usage: node scripts/verify-verse-research-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4591),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/read/2-kings/17")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 assert.equal((await fetch(base+"/api/research/verse?book=genesis&chapter=99&verse=1")).status,404);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const phone=width<768,context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:phone,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  let fail=false;await context.route("**/*",r=>{const url=new URL(r.request().url());return url.origin!==base||fail&&url.pathname==="/api/research/verse"?r.abort():r.continue();});
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(base+"/read/2-kings/17");const verse=n=>page.locator(`[id="2Kgs.17.${n}-commentary-trigger"]`),address=()=>new URL(page.url()).pathname;
  const panel=name=>page.getByRole(phone?"dialog":"complementary",{name:phone?name:`${name} panel`,exact:true}),tab=name=>page.getByRole("tab",{name,exact:true});
  await verse(6).click();await panel("Commentary").waitFor();assert.equal(await tab("Commentary").getAttribute("aria-selected"),"true");
  const place=()=>verse(6).evaluate(el=>Math.round(el.getBoundingClientRect().top)),before=await place();
  await tab("Research").click();const research=panel("Research");await research.waitFor();await research.getByRole("heading",{name:/Kings 17:6$/}).waitFor();
  assert(Math.abs(await place()-before)<=1,"the text stays where it was");
  const row=research.locator("details",{hasText:"Fall of Samaria"}).first();await row.locator("summary").click();await row.getByText(/capital of the northern kingdom/).waitFor();
  assert((await research.locator("summary,[role=tab]").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await research.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(shots)await page.screenshot({path:`${shots}/research-${width}-${colorScheme}.png`});
  // Keys move between the tabs.
  await tab("Research").focus();await page.keyboard.press("ArrowLeft");assert.equal(await tab("Commentary").getAttribute("aria-selected"),"true");assert(await tab("Commentary").evaluate(el=>el===document.activeElement));await page.keyboard.press("End");await research.waitFor();
  // Another verse, without a new page; the tab stays.
  if(phone){await page.getByRole("button",{name:"Back to reader"}).click();await research.waitFor({state:"detached"}).catch(()=>{});}
  await verse(5).click();await research.getByRole("heading",{name:/Kings 17:5$/}).waitFor();assert.equal(address(),"/read/2-kings/17");
  if(phone)await page.getByRole("button",{name:"Back to reader"}).click();
  // A failed lookup says so and can be tried again.
  fail=true;await verse(4).click();await research.getByText("Research could not be loaded.").waitFor();fail=false;await research.getByRole("button",{name:/again/i}).click();await research.locator("summary").first().waitFor();
  const divider=page.getByRole("separator",{name:"Resize panel"});
  if(phone){assert.equal(await divider.count(),0);await page.getByRole("button",{name:"Back to reader"}).click();}
  else{
   const wide=()=>research.evaluate(el=>el.getBoundingClientRect().width),first=await wide();
   await divider.focus();await page.keyboard.press("ArrowLeft");await page.keyboard.press("ArrowLeft");assert.equal(await divider.getAttribute("aria-valuenow"),"42");assert(await wide()>first+15);
   const box=await divider.boundingBox();await page.mouse.move(box.x+box.width/2,400);await page.mouse.down();await page.mouse.move(box.x-60,400,{steps:4});await page.mouse.up();const dragged=await wide(),share=await divider.getAttribute("aria-valuenow");assert(Number(share)>42);
   const again=await divider.boundingBox();await page.mouse.move(again.x+again.width/2,400);await page.mouse.down();await page.mouse.move(5,400,{steps:4});await page.mouse.up();assert.equal(await divider.getAttribute("aria-valuenow"),"60","neither side can vanish");await divider.focus();
   for(let n=60;n>Number(share);n-=2)await page.keyboard.press("ArrowRight");
   assert(Math.abs(await wide()-dragged)<30);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  // The tab and the width are kept.
  const width0=phone?0:await research.evaluate(el=>el.getBoundingClientRect().width);
  await page.reload();await verse(6).click();await research.waitFor();if(!phone){assert(Math.abs(await research.evaluate(el=>el.getBoundingClientRect().width)-width0)<=1);await divider.dblclick();assert.equal(await divider.getAttribute("aria-valuenow"),"38");}
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"tabs, verse change, retry, width, reload PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}
