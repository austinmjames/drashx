// First-visit tips on the reader, map and timeline, and their reset in Settings (AUS-299).
// Local Next build as a guest; no database. Usage: node scripts/verify-screen-tips-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4592),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/read/genesis/1")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await context.addInitScript(()=>{window.shift=0;new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.shift+=entry.value;}).observe({type:"layout-shift",buffered:true});});
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const tip=page.locator("[data-tip]:visible"),seen=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("drashx:screen-tips")??"null")),fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),open=async path=>{await page.goto(base+path);await page.locator("main [data-tip]").first().waitFor({state:"attached"});await sleep(250);};
  await open("/read/genesis/1");await tip.getByText("Select a verse to open commentary").waitFor();assert(await fits());assert((await tip.locator("a,button").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
  const shift=await page.evaluate(()=>window.shift);assert(shift<.1,`layout shift ${shift}`);if(shots)await page.screenshot({path:`${shots}/tip-reader-${width}.png`});
  // It blocks nothing: a verse opens with the tip still there.
  await page.locator('[id="Gen.1.1-commentary-trigger"]').click();await page.getByRole(width<768?"dialog":"complementary",{name:width<768?"Commentary":"Commentary panel",exact:true}).waitFor();if(width<768)await page.getByRole("button",{name:"Back to reader"}).click();assert.equal(await tip.count(),1);
  await tip.getByRole("button",{name:"Dismiss tip"}).focus();await page.keyboard.press("Enter");await tip.waitFor({state:"detached"}).catch(()=>{});assert.equal(await tip.count(),0);assert(await page.evaluate(()=>document.activeElement!==document.body),"focus moves on");assert.deepEqual((await seen()).seenGuides,["reader"]);
  await open("/read/genesis/1");assert.equal(await tip.count(),0);
  // Another screen has its own; once shown, it does not come back on the next visit.
  await open("/research/maps");await tip.getByText("Drag to move the map").waitFor();assert(await fits());if(shots)await page.screenshot({path:`${shots}/tip-map-${width}.png`});
  await open("/research/maps");assert.equal(await tip.count(),0);
  await open("/research/timeline");await tip.getByText("Search for an event").waitFor();assert(await fits());if(shots)await page.screenshot({path:`${shots}/tip-timeline-${width}.png`});
  await page.goto(base+"/settings?section=help");const reset=page.getByRole("button",{name:"Reset screen tips"});await reset.click();await page.getByText("Tips will show again on each screen.").waitFor();if(shots)await page.screenshot({path:`${shots}/tip-settings-${width}.png`});
  await open("/research/timeline");await tip.getByRole("button",{name:"Hide all tips"}).click();assert.equal(await tip.count(),0);assert((await seen()).hideAllGuides);
  for(const path of ["/read/genesis/1","/research/maps"]){await open(path);assert.equal(await tip.count(),0);}
  // A link into the middle of a chapter does not use up the tip.
  await page.evaluate(()=>localStorage.removeItem("drashx:screen-tips"));await page.goto(base+"/read/genesis/1?v=25&resume=0");await sleep(800);if(await page.evaluate(()=>scrollY)>400){assert.equal(await seen(),null);await page.evaluate(()=>scrollTo(0,0));await tip.first().waitFor();await sleep(200);assert.deepEqual((await seen()).seenGuides,["reader"]);}else throw Error("the linked verse did not scroll");
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"tips once per screen, dismiss, hide all, reset PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}
